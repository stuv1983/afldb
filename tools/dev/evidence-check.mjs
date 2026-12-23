#!/usr/bin/env node
/**
 * Sensitive-evidence check (AFLDB-ISSUE-362). THE REPOSITORY IS PUBLIC.
 *
 * Rejects new committed material that carries:
 *   auth-digest          a digest-shaped hex value (md5/sha1/sha256/sha512, full or truncated "abcd1234…")
 *                        on a line that names an authentication, beta-access, admin-invite, session or
 *                        credential table/column (auth_*, beta_*, admin_invites, password_hash, ...);
 *   auth-derived-digest  a digest of a FILE whose name is such a table (e.g. auth_users.tsv), which is a
 *                        digest of the sensitive content one step removed;
 *   email                an e-mail address outside the reserved test domains and the explicit allowlist;
 *   dsn-credential       a URL/DSN with an embedded password, or a PGPASSWORD assignment;
 *   private-key          a PEM private-key block;
 *   token                a recognisable API/personal-access token or JWT;
 *   password-hash        bcrypt, argon2, scrypt (this application's format), crypt(3) or pbkdf2 hash;
 *   totp-secret          an otpauth:// URI carrying a secret, or a base32 value next to totp_secret;
 *   cookie-value         a session-bearing cookie (afldb_admin, afldb_beta, nl_sid) with a value;
 *   private-address      an RFC 1918 IPv4 address outside the allowlist;
 *   host-only-file       a file named *.host-only[.ext], which a kit wrote for the host only.
 *
 * It NEVER prints a matched value: every finding is reported as path:line:rule only.
 *
 * Existing findings on `main` are pinned in tools/dev/evidence-check-baseline.json by path, rule and a
 * fingerprint of the line with every sensitive-shaped value masked (so the baseline carries no digest of
 * any sensitive value). A pinned line passes; any other finding fails. Adding a baseline entry, or an
 * allowlist entry in tools/dev/evidence-check-allowlist.json, needs the owner's approval recorded in the
 * commit and in AFLDB-ISSUE-362 (see docs/development/evidence-check.md).
 *
 * Modes (exit 0 clean, 1 findings, 2 refused/usage):
 *   --staged                  added lines of the staged diff (default; the pre-commit hook)
 *   --range A..B              added lines of every non-merge commit in A..B, one commit at a time, plus the
 *                             commit messages; a value added and later removed inside the range still fails
 *   --all                     every tracked text file in the working tree, against the baseline
 *   --files P...              whole files, against the baseline
 *   --message-file P          a commit message file (the commit-msg hook)
 *   --repo DIR                operate on another checkout (policy files still come from this tool's checkout
 *                             unless --policy-from-repo is given)
 *   --format text|tsv|json    output format (text default)
 *   --write-baseline          with --all: rewrite the baseline (needs --approval "<owner approval reference>")
 *   --show-baselined          also list baselined findings
 */
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
export const BASELINE_FILE = 'tools/dev/evidence-check-baseline.json';
export const ALLOWLIST_FILE = 'tools/dev/evidence-check-allowlist.json';
export const MAX_FILE_BYTES = 8 * 1024 * 1024;

// ---------------------------------------------------------------------------------------------
// Detectors
// ---------------------------------------------------------------------------------------------

/** Tables and columns whose content is authentication, beta-access, admin or credential material. */
const STRONG_IDENT = /(?<![A-Za-z0-9_])(?:(?:auth|beta)_[a-z][a-z0-9_]*|admin_invites|password_hash|pending_password_hash|totp_secret|pending_totp_secret|token_hash|code_hash|session_token|api_key|private_key)(?![A-Za-z0-9_])/gi;
/**
 * Tables whose rows are authentication, beta-access, admin-invite or session material. Evidence kits use this
 * to record them as COUNTS only and keep any digest host-only (tools/v2/visual-db-fingerprint.mjs,
 * tools/v2/rollback-fingerprint.ts).
 */
export const SENSITIVE_TABLES = Object.freeze(['admin_invites', 'auth_audit_log', 'auth_sessions', 'auth_users',
  'beta_access_codes', 'beta_allowed_emails', 'beta_join_requests', 'beta_login_tokens']);
/** True for SENSITIVE_TABLES and any other auth_* / beta_* table, schema-qualified or not. */
export function isSensitiveTable(name) {
  const bare = String(name).replace(/^"?public"?\./i, '').replace(/"/g, '').toLowerCase();
  return SENSITIVE_TABLES.includes(bare) || /^(?:auth|beta)_[a-z0-9_]+$/.test(bare);
}
/** A file that a kit wrote for the host only (digests kept off the repository). Never committed. */
export const HOST_ONLY_FILE = /(?:^|[\\/])[^\\/]*\.host-only(?:\.[A-Za-z0-9]+)*$/;

/** A digest-shaped hex run: md5 (32), sha256 (64), sha512 (128); sha1 (40) only on a line naming sha1. */
const HEX_DIGEST = /(?<![A-Za-z0-9])(?:[0-9a-f]{128}|[0-9A-F]{128}|[0-9a-f]{64}|[0-9A-F]{64}|[0-9a-f]{32}|[0-9A-F]{32})(?![A-Za-z0-9])/g;
const HEX_SHA1 = /(?<![A-Za-z0-9])(?:[0-9a-f]{40}|[0-9A-F]{40})(?![A-Za-z0-9])/g;
/** A truncated digest as evidence writes it: "1a2b3c4d…" or "1a2b3c4d...9f8e". */
const HEX_TRUNCATED = /(?<![A-Za-z0-9])[0-9a-fA-F]{6,}(?:…|\.\.\.)(?:[0-9a-fA-F]{2,})?/g;
/** A short labelled digest: "md5=1a2b3c4d5e6f" / "sha256: 1a2b...". */
/** A 64-bit decimal fingerprint (sum of hashtextextended and the like): 15+ digits. No count is that long. */
const DEC_FINGERPRINT = /(?<![0-9A-Za-z.])-?\d{15,}(?![0-9A-Za-z.])/g;
const HEX_LABELLED = /(?:md5|sha-?(?:1|224|256|384|512)|digest|fingerprint|checksum|hash)\s*[:=]?\s*["'`]?([0-9a-fA-F]{12,})(?![A-Za-z0-9])/gi;

const PATH_EXT = /\.(?:sql|ts|tsx|mts|cts|js|mjs|cjs|md|txt|json|jsonl|ndjson|sh|bash|ps1|psm1|py|log|png|jpe?g|gif|svg|webp|csv|tsv|out|err|html?|ya?ml|toml|dump|gz|tgz|xz|bz2|tar|zip|sha256|sha1|md5|patch|diff|env|conf|cfg|ledger|xml|spec|pdf|bin|ini|service|timer|caddy|lock|bak|sums|list|tmp|psql|pgsql|bundle)$/i;
const TOKEN_BOUNDARY = /[\s|,;=()[\]{}<>"'`]/;

function tokenAround(line, start, end) {
  let a = start;
  let b = end;
  while (a > 0 && !TOKEN_BOUNDARY.test(line[a - 1])) a -= 1;
  while (b < line.length && !TOKEN_BOUNDARY.test(line[b])) b += 1;
  return line.slice(a, b);
}

/** 'path' for a file path or migration name, 'derived' for a file named after a sensitive table, else 'ident'. */
function identifierRole(line, match) {
  const token = tokenAround(line, match.index, match.index + match[0].length).replace(/[:.]+$/, '');
  const isPath = /[\\/]/.test(token) || PATH_EXT.test(token) || /^\d{3}_/.test(token);
  if (!isPath) return 'ident';
  const base = token.split(/[\\/]/).pop() ?? token;
  if (/^\d{3}_/.test(base)) return 'path';
  if (/^(?:(?:auth|beta)_[a-z][a-z0-9_]*|admin_invites|admins?|fpauth[a-z0-9_-]*)(?:[-_.][^/\\]*)?$/i.test(base)
      && PATH_EXT.test(base)) return 'derived';
  return 'path';
}

/** Start offsets of every digest-shaped value on the line. */
function digestOffsets(line) {
  const offsets = [];
  HEX_DIGEST.lastIndex = 0;
  for (const m of line.matchAll(HEX_DIGEST)) offsets.push(m.index);
  HEX_SHA1.lastIndex = 0;
  if (/sha-?1/i.test(line)) for (const m of line.matchAll(HEX_SHA1)) offsets.push(m.index);
  HEX_TRUNCATED.lastIndex = 0;
  for (const m of line.matchAll(HEX_TRUNCATED)) offsets.push(m.index);
  DEC_FINGERPRINT.lastIndex = 0;
  for (const m of line.matchAll(DEC_FINGERPRINT)) offsets.push(m.index);
  HEX_LABELLED.lastIndex = 0;
  for (const m of line.matchAll(HEX_LABELLED)) {
    // A 12+ hex run that is all digits is a number, not a digest.
    if (/[a-f]/i.test(m[1])) offsets.push(m.index + m[0].lastIndexOf(m[1]));
  }
  return offsets;
}

/**
 * A digest is attributed to an identifier when it follows it closely (a record such as
 * `auth_users|6|<digest>`, `public.auth_users rows=0 md5=<digest>`, a JSON member or a table row)
 * without a sentence break, or immediately precedes it (`<digest>  auth_users.tsv`). Prose that only
 * mentions a table near an unrelated digest (a plan pin, a system identifier) is not attributed.
 */
export const DIGEST_WINDOW_AFTER = 96;
export const DIGEST_WINDOW_BEFORE = 8;
function attributed(line, identStart, identEnd, offsets) {
  for (const at of offsets) {
    if (at >= identEnd && at - identEnd <= DIGEST_WINDOW_AFTER) {
      const between = line.slice(identEnd, at);
      if (!/[.;!?]\s|\s[—–]\s/.test(between)) return true;
    } else if (at < identStart && identStart - at <= DIGEST_WINDOW_BEFORE + 128) {
      // The digest token itself may be up to 128 long; measure from its end.
      const end = at + (/^[0-9a-fA-F]+/.exec(line.slice(at))?.[0].length ?? 0);
      if (identStart - end >= 0 && identStart - end <= DIGEST_WINDOW_BEFORE) return true;
    }
  }
  return false;
}

const EMAIL = /(?<![A-Za-z0-9._%+-])[A-Za-z0-9._%+-]+@((?:[A-Za-z0-9-]+\.)+([A-Za-z]{2,}))(?![A-Za-z0-9-])/g;
/** File, unit and package suffixes that follow '@' without being a mail domain. */
const NOT_A_TLD = new Set(['service', 'socket', 'timer', 'target', 'mount', 'path', 'slice', 'scope', 'device',
  'swap', 'json', 'jsonl', 'js', 'mjs', 'cjs', 'ts', 'tsx', 'mts', 'md', 'txt', 'log', 'sql', 'sh', 'py', 'csv',
  'tsv', 'yml', 'yaml', 'html', 'png', 'jpg', 'svg', 'dump', 'gz', 'tar', 'zip', 'lock', 'conf', 'd', 'out', 'err',
  'tmp', 'bak', 'mp4', 'webp', 'pdf']);
/** RFC 2606 / RFC 6761 reserved names: never a real mailbox. */
function reservedDomain(domain) {
  const d = domain.toLowerCase();
  return /(?:^|\.)(?:test|invalid|localhost|example)$/.test(d) || /(?:^|\.)example\.(?:com|net|org)$/.test(d);
}

const DSN = /\b[a-z][a-z0-9+.-]{1,20}:\/\/[^\s:/@'"`<>]+:([^\s@/'"`<>]+)@/gi;
const PG_PASSWORD_ASSIGNMENT = /\bPGPASSWORD\s*=\s*["']?([^\s"'$`;]+)/g;
const PLACEHOLDER = /^(?:<[^>]*>|\$\{?[A-Za-z_][A-Za-z0-9_]*\}?|%[A-Za-z_]+%|\{[^}]*\}|\*+|x+|X+|\.\.\.|…|REDACTED|redacted|PASSWORD|password|pass|pw|secret|changeme|\[[^\]]*\])$/;

/** A value that is an expression in code ("+q(u.password)+", ${pw}), not a literal secret. */
const CODE_VALUE = /[()${}+]/;
const PRIVATE_KEY = /-----BEGIN (?:[A-Z0-9]+ )*PRIVATE KEY-----/;
const TOKENS = [
  /\bgh[pousr]_[A-Za-z0-9]{36,}\b/,
  /\bgithub_pat_[A-Za-z0-9_]{22,}\b/,
  /\bAKIA[0-9A-Z]{16}\b/,
  /\bxox[abprs]-[A-Za-z0-9-]{10,}/,
  /\bsk-(?:ant-)?[A-Za-z0-9_-]{24,}\b/,
  /\bx(?:keysib|smtpsib)-[A-Za-z0-9-]{20,}/,
  /\beyJ[A-Za-z0-9_-]{8,}\.eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/,
];
const PASSWORD_HASHES = [
  /\$2[abxy]?\$\d{2}\$[./A-Za-z0-9]{53}/,
  /\$argon2(?:id|i|d)\$v=\d+\$m=\d+/,
  /\bscrypt\$\d+\$\d+\$\d+\$[A-Za-z0-9_-]{8,}\$[A-Za-z0-9_-]{16,}/,
  /\$(?:1|5|6|y)\$[./A-Za-z0-9]{1,16}\$[./A-Za-z0-9]{20,}/,
  /\bpbkdf2_sha(?:1|256|512)\$\d+\$[A-Za-z0-9+/=]{4,}\$/,
];
const TOTP = [/otpauth:\/\/\S*[?&]secret=[A-Z2-7]{16,}/i, /\btotp_secret\b\W{0,6}[A-Z2-7]{16,}\b/];
const COOKIE = /\b(?:afldb_admin|afldb_beta|nl_sid)=(?![$<{])[^;\s'"`]{16,}/;
const PRIVATE_V4 = /(?<![0-9.])(10(?:\.\d{1,3}){3}|192\.168(?:\.\d{1,3}){2}|172\.(?:1[6-9]|2\d|3[01])(?:\.\d{1,3}){2})(?![0-9]|\.\d)/g;

/**
 * Rule ids found on one line (deduplicated). `policy.allowEmails` / `policy.allowEmailDomains` /
 * `policy.allowAddresses` are sets of lower-case strings.
 */
export function scanLine(line, policy = EMPTY_POLICY) {
  const rules = new Set();

  STRONG_IDENT.lastIndex = 0;
  const idents = [...line.matchAll(STRONG_IDENT)];
  if (idents.length) {
    const offsets = digestOffsets(line);
    if (offsets.length) {
      for (const m of idents) {
        const role = identifierRole(line, m);
        if (role === 'path') continue;
        // A derived file name is attributed from the start of its whole path token.
        let start = m.index;
        if (role === 'derived') while (start > 0 && !TOKEN_BOUNDARY.test(line[start - 1])) start -= 1;
        if (attributed(line, start, m.index + m[0].length, offsets)) {
          rules.add(role === 'ident' ? 'auth-digest' : 'auth-derived-digest');
        }
      }
    }
  }

  EMAIL.lastIndex = 0;
  for (const m of line.matchAll(EMAIL)) {
    const address = m[0].toLowerCase();
    const domain = m[1].toLowerCase();
    if (NOT_A_TLD.has(m[2].toLowerCase())) continue;
    if (reservedDomain(domain)) continue;
    if (policy.allowEmails.has(address) || policy.allowEmailDomains.has(domain)) continue;
    rules.add('email');
  }

  DSN.lastIndex = 0;
  for (const m of line.matchAll(DSN)) if (!PLACEHOLDER.test(m[1]) && !CODE_VALUE.test(m[1])) rules.add('dsn-credential');
  PG_PASSWORD_ASSIGNMENT.lastIndex = 0;
  for (const m of line.matchAll(PG_PASSWORD_ASSIGNMENT)) if (!PLACEHOLDER.test(m[1]) && !CODE_VALUE.test(m[1])) rules.add('dsn-credential');

  if (PRIVATE_KEY.test(line)) rules.add('private-key');
  if (TOKENS.some((re) => re.test(line))) rules.add('token');
  if (PASSWORD_HASHES.some((re) => re.test(line))) rules.add('password-hash');
  if (TOTP.some((re) => re.test(line))) rules.add('totp-secret');
  if (COOKIE.test(line)) rules.add('cookie-value');

  PRIVATE_V4.lastIndex = 0;
  for (const m of line.matchAll(PRIVATE_V4)) {
    const octets = m[1].split('.').map(Number);
    if (octets.some((o) => o > 255)) continue;
    if (!policy.allowAddresses.has(m[1])) rules.add('private-address');
  }
  return [...rules].sort();
}

/**
 * The line with every sensitive-shaped value replaced, then sha256 (first 16 hex). It identifies a line
 * for the baseline without being a function of any digest, address, credential or e-mail on it.
 */
export function lineFingerprint(rule, line) {
  const masked = line
    .replace(/\r$/, '')
    .replace(/[A-Za-z0-9._%+-]+@(?:[A-Za-z0-9-]+\.)+[A-Za-z]{2,}/g, '<E>')
    .replace(/:\/\/[^\s/@]+@/g, '://<C>@')
    .replace(/[0-9a-fA-F]{6,}(?:…|\.\.\.)(?:[0-9a-fA-F]{2,})?/g, '<H>')
    .replace(/[0-9a-fA-F]{12,}/g, '<H>')
    .replace(/[A-Za-z0-9+/_$.=-]{20,}/g, '<B>')
    .replace(/\d{1,3}(?:\.\d{1,3}){3}/g, '<IP>')
    .replace(/\s+/g, ' ')
    .trim();
  return createHash('sha256').update(`${rule}\u0000${masked}`).digest('hex').slice(0, 16);
}

export const EMPTY_POLICY = Object.freeze({
  allowEmails: new Set(), allowEmailDomains: new Set(), allowAddresses: new Set(),
});

const splitCells = (line) => line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|');
const TABLE_SEPARATOR = /^\s*\|?\s*:?-{3,}:?\s*(?:\|\s*:?-{3,}:?\s*)*\|?\s*$/;

/**
 * Context rule for Markdown tables: a digest in a cell whose COLUMN HEADER names a sensitive table
 * (`| Run | auth_users before -> after |` ... `| g1 | 4 -> 4 (md5 1a2b3c4d...) |`) is attributed to
 * it even though the row itself never names the table. Returns a Set of 0-based line indexes.
 */
export function tableContextFindings(lines) {
  const hits = new Set();
  let sensitiveColumns = null;
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    if (!/^\s*\|/.test(line)) { sensitiveColumns = null; continue; }
    if (TABLE_SEPARATOR.test(line) && i > 0 && /^\s*\|/.test(lines[i - 1])) {
      sensitiveColumns = new Set();
      splitCells(lines[i - 1]).forEach((cell, c) => {
        STRONG_IDENT.lastIndex = 0;
        for (const m of cell.matchAll(STRONG_IDENT)) {
          if (identifierRole(cell, m) !== 'path') { sensitiveColumns.add(c); break; }
        }
      });
      continue;
    }
    if (!sensitiveColumns?.size) continue;
    const cells = splitCells(line);
    for (const c of sensitiveColumns) {
      if (cells[c] !== undefined && digestOffsets(cells[c]).length) { hits.add(i); break; }
    }
  }
  return hits;
}

/** Findings in a block of text, with line context (Markdown table headers). Lines are numbered from 1. */
export function scanText(path, text, policy = EMPTY_POLICY) {
  const findings = [];
  const lines = text.split('\n');
  const tableHits = tableContextFindings(lines);
  lines.forEach((line, i) => {
    const rules = new Set(scanLine(line, policy));
    if (tableHits.has(i)) rules.add('auth-digest');
    for (const rule of [...rules].sort()) {
      findings.push({ path, line: i + 1, rule, fp: lineFingerprint(rule, line) });
    }
  });
  return findings;
}

// ---------------------------------------------------------------------------------------------
// Policy: allowlist and baseline
// ---------------------------------------------------------------------------------------------

export function parseAllowlist(text) {
  const raw = JSON.parse(text);
  const need = (key) => {
    const value = raw[key] ?? [];
    if (!Array.isArray(value) || value.some((e) => typeof e?.value !== 'string' || typeof e?.reason !== 'string' || !e.reason.trim())) {
      throw new Error(`allowlist ${key} must be an array of { value, reason } with a non-empty reason`);
    }
    return new Set(value.map((e) => e.value.toLowerCase()));
  };
  return { allowEmails: need('emails'), allowEmailDomains: need('emailDomains'), allowAddresses: need('privateAddresses') };
}

/** Baseline: { version, approval, entries: [{ path, rule, fp, count }] } -> Map key -> count. */
export function parseBaseline(text) {
  const raw = JSON.parse(text);
  if (raw?.version !== 1 || !Array.isArray(raw.entries)) throw new Error('baseline must be { version: 1, entries: [...] }');
  const map = new Map();
  for (const e of raw.entries) {
    if (typeof e.path !== 'string' || typeof e.rule !== 'string' || !/^[0-9a-f]{16}$/.test(e.fp)
        || !Number.isInteger(e.count) || e.count < 1) {
      throw new Error('baseline entry must be { path, rule, fp (16 hex), count >= 1 }');
    }
    const key = baselineKey(e.path, e.rule, e.fp);
    map.set(key, (map.get(key) ?? 0) + e.count);
  }
  return map;
}

export const baselineKey = (path, rule, fp) => `${path}\u0000${rule}\u0000${fp}`;

/** Split findings into new and baselined. `renames` maps a new path to the path the baseline knows. */
export function applyBaseline(findings, baseline, renames = new Map()) {
  const remaining = new Map(baseline);
  const fresh = [];
  const pinned = [];
  for (const f of findings) {
    const key = baselineKey(renames.get(f.path) ?? f.path, f.rule, f.fp);
    const left = remaining.get(key) ?? 0;
    if (left > 0) { remaining.set(key, left - 1); pinned.push(f); } else fresh.push(f);
  }
  return { fresh, pinned };
}

export function serialiseBaseline(findings, approval) {
  const counts = new Map();
  for (const f of findings) {
    const key = baselineKey(f.path, f.rule, f.fp);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const entries = [...counts.entries()].map(([key, count]) => {
    const [path, rule, fp] = key.split('\u0000');
    return { path, rule, fp, count };
  }).sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : a.rule < b.rule ? -1 : a.rule > b.rule ? 1 : a.fp < b.fp ? -1 : 1));
  const byRule = {};
  for (const e of entries) byRule[e.rule] = (byRule[e.rule] ?? 0) + e.count;
  return `${JSON.stringify({
    version: 1,
    approval,
    note: 'AFLDB-ISSUE-362. Existing findings only, by path + rule + masked-line fingerprint; no value is recorded. New entries need owner approval (docs/development/evidence-check.md).',
    totals: { findings: findings.length, files: new Set(entries.map((e) => e.path)).size, byRule },
    entries,
  }, null, 1)}\n`;
}

// ---------------------------------------------------------------------------------------------
// Git plumbing
// ---------------------------------------------------------------------------------------------

function git(root, args, { allowFail = false } = {}) {
  const result = spawnSync('git', ['-c', 'core.quotepath=false', ...args], {
    cwd: root, encoding: 'utf8', windowsHide: true, maxBuffer: 1024 * 1024 * 1024,
  });
  if (result.status !== 0 && !allowFail) {
    throw new Error((result.stderr || result.error?.message || `git ${args[0]} failed`).trim());
  }
  return result.stdout ?? '';
}

/**
 * Parse `git diff/log -p -U0` output into added lines per file: [{ path, oldPath, line, text, commit }].
 * Binary and deleted files carry no added lines.
 */
export function parseUnifiedDiff(text) {
  const added = [];
  let commit;
  let path;
  let oldPath;
  let inHeader = false;
  let next = 0;
  for (const raw of text.split('\n')) {
    if (raw.startsWith('\u0000COMMIT ')) { commit = raw.slice(8).trim(); path = undefined; inHeader = false; continue; }
    if (raw.startsWith('diff --git ')) { path = undefined; oldPath = undefined; inHeader = true; continue; }
    const hunk = /^@@ -\d+(?:,\d+)? \+(\d+)(?:,\d+)? @@/.exec(raw);
    if (hunk) { next = Number(hunk[1]); inHeader = false; continue; }
    // File headers only between "diff --git" and the first hunk: an added line "++ x" or a removed
    // line "-- x" inside a hunk must not be read as a header.
    if (inHeader) {
      if (raw.startsWith('rename from ')) oldPath = raw.slice(12);
      else if (raw.startsWith('copy from ')) oldPath = raw.slice(10);
      else if (raw.startsWith('--- ')) {
        const p = raw.slice(4);
        if (!oldPath && p !== '/dev/null') oldPath = p.replace(/^a\//, '');
      } else if (raw.startsWith('+++ ')) {
        const p = raw.slice(4);
        path = p === '/dev/null' ? undefined : p.replace(/^b\//, '');
      }
      continue;
    }
    if (path && raw.startsWith('+')) {
      added.push({ path, oldPath: oldPath && oldPath !== path ? oldPath : undefined, line: next, text: raw.slice(1), commit });
      next += 1;
    }
  }
  return added;
}

/** Read many blobs in one `git cat-file --batch`; `specs` are "<rev>:<path>" (":<path>" = the index). */
export function readBlobs(root, specs) {
  const out = new Map();
  if (!specs.length) return out;
  const result = spawnSync('git', ['cat-file', '--batch'], {
    cwd: root, input: `${specs.join('\n')}\n`, windowsHide: true, maxBuffer: 2 * 1024 * 1024 * 1024,
  });
  if (result.status !== 0) throw new Error(`git cat-file failed: ${String(result.stderr).trim()}`);
  const buf = result.stdout;
  let pos = 0;
  for (const spec of specs) {
    const nl = buf.indexOf(10, pos);
    const header = buf.subarray(pos, nl).toString('utf8');
    pos = nl + 1;
    const m = /^[0-9a-f]+ (\w+) (\d+)$/.exec(header);
    if (!m) { out.set(spec, null); continue; } // "<spec> missing"
    const size = Number(m[2]);
    const body = buf.subarray(pos, pos + size);
    pos += size + 1;
    out.set(spec, m[1] === 'blob' && size <= MAX_FILE_BYTES && !body.subarray(0, 8192).includes(0) ? body.toString('utf8') : null);
  }
  return out;
}

/**
 * Findings on added lines only, but judged with the whole post-image as context (a table header
 * above an added row). `blobRev(commit)` names the revision holding the post-image ('' = index).
 */
function scanAdded(root, addedLines, policy, blobRev) {
  const findings = [];
  const renames = new Map();
  const groups = new Map();
  for (const a of addedLines) {
    if (a.oldPath) renames.set(a.path, a.oldPath);
    const spec = `${blobRev(a.commit)}:${a.path}`;
    if (!groups.has(spec)) groups.set(spec, { path: a.path, commit: a.commit, lines: new Map() });
    groups.get(spec).lines.set(a.line, a.text);
  }
  const blobs = readBlobs(root, [...groups.keys()]);
  for (const [spec, g] of groups) {
    if (HOST_ONLY_FILE.test(g.path)) {
      findings.push({ path: g.path, line: 0, rule: 'host-only-file', fp: lineFingerprint('host-only-file', g.path), ...(g.commit ? { commit: g.commit } : {}) });
    }
    const text = blobs.get(spec);
    let candidates;
    if (typeof text === 'string') {
      candidates = scanText(g.path, text, policy).filter((f) => g.lines.has(f.line));
    } else {
      // No readable post-image (binary, oversized or unavailable): judge the added lines alone.
      candidates = [];
      for (const [line, t] of g.lines) for (const rule of scanLine(t, policy)) candidates.push({ path: g.path, line, rule, fp: lineFingerprint(rule, t) });
    }
    for (const f of candidates) findings.push(g.commit ? { ...f, commit: g.commit } : f);
  }
  return { findings, renames };
}

function isTextFile(abs) {
  try {
    const st = statSync(abs);
    if (!st.isFile() || st.size > MAX_FILE_BYTES) return false;
    const head = readFileSync(abs).subarray(0, 8192);
    return !head.includes(0);
  } catch { return false; }
}

const SELF_EXEMPT = new Set([BASELINE_FILE]);
/** Commits per `git log -p` call in --range mode. */
const RANGE_BATCH = 50;

function scanFiles(root, paths, policy) {
  const findings = [];
  for (const path of paths) {
    if (SELF_EXEMPT.has(path)) continue;
    if (HOST_ONLY_FILE.test(path)) findings.push({ path, line: 0, rule: 'host-only-file', fp: lineFingerprint('host-only-file', path) });
    const abs = resolve(root, path);
    if (!isTextFile(abs)) continue;
    findings.push(...scanText(path, readFileSync(abs, 'utf8'), policy));
  }
  return findings;
}

function scanMessages(root, range, policy) {
  const out = git(root, ['log', '--no-merges', '--format=%x00MSG %H%n%B', range]);
  const findings = [];
  let commit;
  let n = 0;
  for (const line of out.split('\n')) {
    if (line.startsWith('\u0000MSG ')) { commit = line.slice(5).trim(); n = 0; continue; }
    n += 1;
    for (const rule of scanLine(line, policy)) {
      findings.push({ path: `<commit-message ${commit}>`, line: n, rule, fp: lineFingerprint(rule, line), commit });
    }
  }
  return findings;
}

// ---------------------------------------------------------------------------------------------
// CLI
// ---------------------------------------------------------------------------------------------

function parseArgs(argv) {
  const o = { mode: 'staged', files: [], format: 'text', showBaselined: false, writeBaseline: false };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    const value = () => { const v = argv[i + 1]; if (v === undefined) throw new Error(`${a} needs a value`); i += 1; return v; };
    switch (a) {
      case '--staged': o.mode = 'staged'; break;
      case '--all': o.mode = 'all'; break;
      case '--range': o.mode = 'range'; o.range = value(); break;
      case '--files': o.mode = 'files'; while (argv[i + 1] && !argv[i + 1].startsWith('--')) o.files.push(argv[++i]); break;
      case '--message-file': o.mode = 'message'; o.messageFile = value(); break;
      case '--repo': o.repo = value(); break;
      case '--policy-from-repo': o.policyFromRepo = true; break;
      case '--format': o.format = value(); break;
      case '--show-baselined': o.showBaselined = true; break;
      case '--write-baseline': o.writeBaseline = true; break;
      case '--approval': o.approval = value(); break;
      case '--help': case '-h': o.help = true; break;
      default: throw new Error(`unknown argument: ${a}`);
    }
  }
  if (!['text', 'tsv', 'json'].includes(o.format)) throw new Error('--format must be text, tsv or json');
  if (o.writeBaseline && (o.mode !== 'all' || !o.approval?.trim())) {
    throw new Error('--write-baseline needs --all and --approval "<owner approval reference>"');
  }
  if (o.mode === 'range' && (!/^[^\s-][^\s]*$/.test(o.range) || /\.\.\.\.|^\.\./.test(o.range))) {
    throw new Error('--range must be A..B (or a single revision: every ancestor of it)');
  }
  return o;
}

export function loadPolicy(policyRoot) {
  const allowPath = resolve(policyRoot, ALLOWLIST_FILE);
  const basePath = resolve(policyRoot, BASELINE_FILE);
  if (!existsSync(allowPath)) throw new Error(`allowlist missing: ${ALLOWLIST_FILE}`);
  if (!existsSync(basePath)) throw new Error(`baseline missing: ${BASELINE_FILE}`);
  return { policy: parseAllowlist(readFileSync(allowPath, 'utf8')), baseline: parseBaseline(readFileSync(basePath, 'utf8')) };
}

const USAGE = `Usage: node tools/dev/evidence-check.mjs [--staged | --range A..B | --all | --files P... | --message-file P]
       [--repo DIR [--policy-from-repo]] [--format text|tsv|json] [--show-baselined]
       [--all --write-baseline --approval "<owner approval reference>"]
npm run evidence:check            (staged changes)
npm run evidence:check -- --range origin/main..HEAD
Never prints a matched value. Exit 0 clean, 1 new finding(s), 2 refused.`;

/** Returns { exitCode, fresh, pinned, scanned } and prints a report. */
export function runEvidenceCheck(argv, { cwd = process.cwd(), log = console.log } = {}) {
  let o;
  try { o = parseArgs(argv); } catch (error) { log(`Evidence check: REFUSED - ${error.message}\n${USAGE}`); return { exitCode: 2 }; }
  if (o.help) { log(USAGE); return { exitCode: 0 }; }
  let root;
  let loaded;
  try {
    root = git(o.repo ? resolve(cwd, o.repo) : cwd, ['rev-parse', '--show-toplevel']).trim();
    loaded = loadPolicy(o.policyFromRepo ? root : resolve(HERE, '..', '..'));
  } catch (error) {
    log(`Evidence check: REFUSED - ${error.message}`);
    return { exitCode: 2 };
  }
  const { policy, baseline } = loaded;
  let findings = [];
  let renames = new Map();
  let scanned = '';
  try {
    if (o.mode === 'staged') {
      const r = scanAdded(root, parseUnifiedDiff(git(root, ['diff', '--cached', '-U0', '--no-color', '--no-ext-diff', '-M'])), policy, () => '');
      ({ findings, renames } = r);
      scanned = 'staged changes';
    } else if (o.mode === 'range') {
      // One batch of commits at a time, so a long history never builds one huge patch string.
      const shas = git(root, ['rev-list', '--no-merges', '--reverse', o.range]).split('\n').map((x) => x.trim()).filter(Boolean);
      const scanBatch = (batch) => {
        const patch = git(root, ['log', '-p', '-U0', '--no-color', '--no-ext-diff', '-M', '--no-walk=unsorted', '--format=%x00COMMIT %H', ...batch]);
        const r = scanAdded(root, parseUnifiedDiff(patch), policy, (commit) => commit);
        findings.push(...r.findings);
        for (const [to, from] of r.renames) renames.set(to, from);
      };
      for (let i = 0; i < shas.length; i += RANGE_BATCH) {
        const batch = shas.slice(i, i + RANGE_BATCH);
        try { scanBatch(batch); } catch (error) {
          if (batch.length === 1 || !/string longer|ENOBUFS|maxBuffer/i.test(String(error?.message))) throw error;
          for (const sha of batch) scanBatch([sha]);
        }
      }
      findings.push(...scanMessages(root, o.range, policy));
      scanned = `${shas.length} commit(s) in ${o.range} (added lines and messages)`;
    } else if (o.mode === 'all') {
      const paths = git(root, ['ls-files', '-z']).split('\u0000').filter(Boolean);
      findings = scanFiles(root, paths, policy);
      scanned = `${paths.length} tracked file(s)`;
    } else if (o.mode === 'files') {
      findings = scanFiles(root, o.files.map((p) => p.replace(/\\/g, '/')), policy);
      scanned = `${o.files.length} file(s)`;
    } else if (o.mode === 'message') {
      findings = scanText('<commit-message>', readFileSync(resolve(cwd, o.messageFile), 'utf8'), policy);
      scanned = 'commit message';
    }
  } catch (error) {
    log(`Evidence check: REFUSED - ${error.message}`);
    return { exitCode: 2 };
  }

  if (o.writeBaseline) {
    writeFileSync(resolve(root, BASELINE_FILE), serialiseBaseline(findings, o.approval));
    log(`Evidence check: baseline written (${findings.length} finding(s)) to ${BASELINE_FILE}`);
    return { exitCode: 0, fresh: [], pinned: findings, scanned };
  }

  const { fresh, pinned } = applyBaseline(findings, baseline, renames);
  const rows = (list) => list.map((f) => ({ path: f.path, line: f.line, rule: f.rule, ...(f.commit ? { commit: f.commit } : {}) }));
  if (o.format === 'json') {
    log(JSON.stringify({ scanned, fresh: rows(fresh), baselined: o.showBaselined ? rows(pinned) : pinned.length }, null, 1));
  } else if (o.format === 'tsv') {
    for (const f of fresh) log(`NEW\t${f.path}\t${f.line}\t${f.rule}${f.commit ? `\t${f.commit}` : ''}`);
    if (o.showBaselined) for (const f of pinned) log(`BASELINED\t${f.path}\t${f.line}\t${f.rule}`);
  } else {
    log(`AFLDB evidence check (ISSUE-362): ${scanned}`);
    for (const f of fresh) log(`FAIL ${f.path}:${f.line}: ${f.rule}${f.commit ? ` (commit ${f.commit.slice(0, 12)})` : ''}`);
    if (o.showBaselined) for (const f of pinned) log(`BASELINED ${f.path}:${f.line}: ${f.rule}`);
    log(fresh.length
      ? `Evidence check: FAIL - ${fresh.length} new finding(s), ${pinned.length} baselined. Remove the value (record a count or a host-only EQUAL/DIFFER instead); see docs/development/evidence-check.md.`
      : `Evidence check: PASS - 0 new findings, ${pinned.length} baselined.`);
  }
  return { exitCode: fresh.length ? 1 : 0, fresh, pinned, scanned };
}

/** @typedef {{ status: 'PASS' | 'FAIL', label: string, details: string[] }} EvidenceGateFinding */
/** @typedef {(argv: string[], options?: { cwd?: string, log?: (line: string) => void }) => { exitCode: number }} EvidenceRunner */

/**
 * The gate as merge:ready and preflight (implementation, merge) run it: the branch's commits since
 * `base` (added lines and messages, one commit at a time), plus the staged diff when `staged` is set.
 * Returns report findings { status: 'PASS' | 'FAIL', label, details }; a refusal is a FAIL, never a pass.
 *
 * @param {string} root
 * @param {{ base?: string, staged?: boolean, run?: EvidenceRunner }} [options]
 * @returns {EvidenceGateFinding[]}
 */
export function evidenceGateFindings(root, { base = 'refs/heads/main', staged = false, run = runEvidenceCheck } = {}) {
  const findings = [];
  const passes = [['--range', `${base}..HEAD`], ...(staged ? [['--staged']] : [])];
  for (const args of passes) {
    const lines = [];
    let outcome;
    try {
      outcome = run([...args, '--format', 'text'], { cwd: root, log: (line) => lines.push(String(line)) });
    } catch (error) {
      outcome = { exitCode: 2 };
      lines.push(error instanceof Error ? error.message : String(error));
    }
    const label = `sensitive-evidence check (ISSUE-362): ${args[0] === '--staged' ? 'staged changes' : `${base}..HEAD`}`;
    if (outcome.exitCode === 0) findings.push({ status: 'PASS', label, details: lines.filter((l) => l.startsWith('Evidence check:')) });
    else {
      findings.push({ status: 'FAIL', label, details: [
        ...lines.filter((l) => l.startsWith('FAIL ') || l.startsWith('Evidence check:')),
        'Remove the value (a count, or a host-only EQUAL/DIFFER); never add it to the baseline without owner approval.',
      ] });
    }
  }
  return findings;
}

export const EVIDENCE_GATE_MODES = Object.freeze(['implementation', 'merge']);
/**
 * preflight's step: implementation and merge modes only; implementation also checks the staged diff.
 *
 * @param {string} mode
 * @param {string} root
 * @param {EvidenceRunner} [run]
 * @returns {EvidenceGateFinding[]}
 */
export function evidenceGateStep(mode, root, run) {
  if (!EVIDENCE_GATE_MODES.includes(mode)) return [];
  return evidenceGateFindings(root, { staged: mode === 'implementation', run });
}

if (process.argv[1] && resolve(process.argv[1]).toLowerCase() === resolve(fileURLToPath(import.meta.url)).toLowerCase()) {
  process.exitCode = runEvidenceCheck(process.argv.slice(2)).exitCode;
}
