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
import { existsSync, readFileSync, realpathSync, statSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';

const HERE = dirname(fileURLToPath(import.meta.url));
export const BASELINE_FILE = 'tools/dev/evidence-check-baseline.json';
export const ALLOWLIST_FILE = 'tools/dev/evidence-check-allowlist.json';
/** Text files up to this size are scanned whole; larger ones are reported as not scanned (never silently). */
export const MAX_FILE_BYTES = 64 * 1024 * 1024;
/** Upper bound on a decompressed .gz/.tgz payload that is scanned. */
export const MAX_INFLATED_BYTES = 256 * 1024 * 1024;
/** Files whose change is a change of the check's own policy: reported, and needing an approval trailer. */
export const POLICY_FILES = Object.freeze(['tools/dev/evidence-check-baseline.json', 'tools/dev/evidence-check-allowlist.json', 'tools/dev/evidence-check.mjs']);
export const POLICY_APPROVAL_TRAILER = 'Evidence-Policy-Approval';

// ---------------------------------------------------------------------------------------------
// Detectors
// ---------------------------------------------------------------------------------------------

/** Tables and columns whose content is authentication, beta-access, admin or credential material. */
const STRONG_IDENT = /(?<![A-Za-z0-9_])(?:(?:auth|beta)_[a-z][a-z0-9_]*|admin_invites|password_hash|pending_password_hash|totp_secret|pending_totp_secret|token_hash|code_hash|session_token|api_key|private_key|authUsers|authSessions|authAuditLog|betaAccessCodes|betaAllowedEmails|betaJoinRequests|betaLoginTokens|adminInvites|passwordHash|pendingPasswordHash|totpSecret|pendingTotpSecret|tokenHash|codeHash|sessionToken)(?![A-Za-z0-9_])/gi;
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

/**
 * A digest-shaped hex run: md5 (32), sha224 (56), sha256 (64), sha384 (96), sha512 (128); sha1 (40) only on a
 * line naming sha1, in a record field of its own, or in the multi-line context below (a bare 40-hex in prose is
 * usually a commit id).
 */
const HEX_DIGEST = /(?<![A-Za-z0-9])(?:[0-9a-f]{128}|[0-9A-F]{128}|[0-9a-f]{96}|[0-9A-F]{96}|[0-9a-f]{64}|[0-9A-F]{64}|[0-9a-f]{56}|[0-9A-F]{56}|[0-9a-f]{32}|[0-9A-F]{32})(?![A-Za-z0-9])/g;
/** The same lengths behind a 0x or \\x (bytea) prefix. */
const HEX_PREFIXED = /(?:0x|\\x)(?:[0-9a-fA-F]{128}|[0-9a-fA-F]{96}|[0-9a-fA-F]{64}|[0-9a-fA-F]{56}|[0-9a-fA-F]{40}|[0-9a-fA-F]{32})(?![0-9a-fA-F])/g;
/** A padded base64 md5 (24), sha256 (44) or sha512 (88). */
const BASE64_DIGEST = /(?<![A-Za-z0-9+/=])(?:[A-Za-z0-9+/]{86}==|[A-Za-z0-9+/]{43}=|[A-Za-z0-9+/]{22}==)(?![A-Za-z0-9+/=])/g;
const isBase64Digest = (v) => /[a-z]/.test(v) && /[A-Z]/.test(v) && /[0-9+/]/.test(v);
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
  // `db/auth_users|n|<digest>`: a slash-qualified NAME (no extension) followed by a field is the table itself.
  if (base.toLowerCase() === match[0].toLowerCase()) return 'ident';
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
  HEX_PREFIXED.lastIndex = 0;
  for (const m of line.matchAll(HEX_PREFIXED)) offsets.push(m.index);
  BASE64_DIGEST.lastIndex = 0;
  for (const m of line.matchAll(BASE64_DIGEST)) if (isBase64Digest(m[0])) offsets.push(m.index);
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

/** STRONG_IDENT as a whole-token test. */
const IDENT_WHOLE = new RegExp(`^${STRONG_IDENT.source.replace(/^\(\?<!\[A-Za-z0-9_\]\)/, '').replace(/\(\?!\[A-Za-z0-9_\]\)$/, '')}$`, 'i');
/** True when a record field names a sensitive table or column (`auth_users`, `public.auth_users`, `db/auth_users`). */
function isIdentField(field, { firstWord = false } = {}) {
  const text = firstWord ? (field.trim().split(/\s+/)[0] ?? '') : field;
  const bare = text.trim().replace(/^[`"'([]+|[`"',;:)\]]+$/g, '').replace(/^.*[\\/]/, '')
    .replace(/^"?[A-Za-z_][A-Za-z0-9_]*"?\./, '').replace(/"/g, '');
  return IDENT_WHOLE.test(bare);
}
/** True when a record field is wholly a digest-shaped value (any supported form, 40-hex included). */
function isBareDigest(field) {
  const v = field.trim().replace(/^[`"']+|[`"',;]+$/g, '').replace(/^(?:md5|sha-?\d{1,3}|digest|hash|fingerprint|checksum)\s*[:=]\s*/i, '');
  if (/^(?:0x|\\x)?(?:[0-9a-f]{32}|[0-9a-f]{40}|[0-9a-f]{56}|[0-9a-f]{64}|[0-9a-f]{96}|[0-9a-f]{128})$/i.test(v)) return true;
  if (/^[0-9a-fA-F]{6,}(?:…|\.\.\.)(?:[0-9a-fA-F]{2,})?$/.test(v)) return true;
  if (/^-?\d{15,}$/.test(v)) return true;
  return /^(?:[A-Za-z0-9+/]{86}==|[A-Za-z0-9+/]{43}=|[A-Za-z0-9+/]{22}==)$/.test(v) && isBase64Digest(v);
}
/**
 * A delimited record (`|` or tab) with one field naming a sensitive table and another wholly a digest is
 * attributed whatever the distance between them (`<digest>\t4\tauth_users`, `db/auth_users|6|<digest>`).
 */
function structuredAttributed(line) {
  const sep = /[|\t]/.test(line) ? /[|\t]/ : (line.match(/,/g) ?? []).length >= 2 ? /,/ : null;
  if (!sep) return whitespaceRecord(line);
  const fields = line.split(sep);
  return fields.some((f) => isIdentField(f, { firstWord: true })) && fields.some(isBareDigest);
}
/**
 * A short space-separated record (`auth_users 6 <digest>`, `<digest> auth_users`, at most 6 fields): one field
 * names a sensitive table, one is wholly a digest (40-hex included), and every other field is a number, a label
 * word, `rows=N` or punctuation. A prose line naming a commit (`auth_users fix in <sha>`) has other words and is
 * not a record.
 */
function whitespaceRecord(line) {
  const fields = line.trim().split(/\s+/).filter((f) => !/^[-:=|,;]+$/.test(f));
  if (fields.length < 2 || fields.length > 6) return false;
  let ident = false;
  let digest = false;
  for (const f of fields) {
    if (isIdentField(f)) ident = true;
    else if (isBareDigest(f)) digest = true;
    else if (!/^(?:[-+]?\d+(?:\.\d+)?|rows?=\d+|count=\d+|\(\d+\)|[#:=]+)$/i.test(f) && !LABEL_WORDS.has(f.replace(/[:=,]$/, '').toLowerCase())) return false;
  }
  return ident && digest;
}

/** Words that may sit next to a digest without naming another subject (labels, counts, psql/JSON keys). */
const LABEL_WORDS = new Set(['md5', 'sha', 'digest', 'digests', 'hash', 'hashes', 'fingerprint', 'fingerprints', 'checksum',
  'sum', 'md5sum', 'value', 'values', 'result', 'rows', 'row', 'count', 'before', 'after', 'column', 'record', 'hex', 'null',
  'true', 'false', 'content', 'contents', 'data', 'full', 'norm', 'all', 'total', 'new', 'old', 'pre', 'post', 'combined']);
/** A line whose only subject is a digest: a psql value row, `md5 | <digest>`, `"digest": "<digest>"`, a bare digest. */
function bareDigestLine(line) {
  HEX_SHA1.lastIndex = 0;
  if (!digestOffsets(line).length && !HEX_SHA1.test(line)) return false;
  const rest = line.replace(HEX_DIGEST, ' ').replace(HEX_SHA1, ' ').replace(HEX_PREFIXED, ' ').replace(BASE64_DIGEST, ' ')
    .replace(HEX_TRUNCATED, ' ').replace(DEC_FINGERPRINT, ' ').replace(/[0-9a-fA-F]{12,}/g, ' ');
  return (rest.match(/[A-Za-z]{3,}/g) ?? []).every((w) => LABEL_WORDS.has(w.toLowerCase()));
}
/** A line that moves to another subject: `FROM players`, a non-sensitive JSON key opening a block, a heading, a record. */
function closesContext(line) {
  const from = /\b(?:FROM|JOIN|UPDATE|INTO|TABLE)\s+("?[A-Za-z_][\w."]*)/i.exec(line);
  if (from && !isIdentField(from[1])) return true;
  const key = /^\s*"([^"]+)"\s*:\s*[{[]/.exec(line);
  if (key && !isIdentField(key[1])) return true;
  if (/^\s*(?:#{1,6}|={2,})\s/.test(line)) return true;
  // A Markdown table row with no digest and no sensitive name (a new table's header, a row of another table).
  if (/^\s*\|/.test(line) && !/^\s*\|[\s:|-]*$/.test(line) && !digestOffsets(line).length) {
    STRONG_IDENT.lastIndex = 0;
    if (!STRONG_IDENT.test(line)) return true;
  }
  // A record of another subject: `players | 9 | <digest>`, or `staging.source_records 0 <digest>`.
  const first = /^\s*([A-Za-z_][\w.]*)\s*[|\t]/.exec(line) ?? /^\s*([A-Za-z_]\w*[_.][\w.]*)\s+\S/.exec(line);
  return Boolean(first && !isIdentField(first[1]) && !LABEL_WORDS.has(first[1].toLowerCase()));
}
/** Lines after a sensitive identifier that the digest of it may sit on (psql aligned/expanded output, pretty JSON). */
export const CONTEXT_LINES = 6;
/**
 * Multi-line context rule: after a line naming a sensitive table (a query echo, a heading, a JSON key), a bare
 * digest on one of the next CONTEXT_LINES lines is attributed to it, until two consecutive blank lines or a line
 * that moves to another subject. Returns a Set of 0-based line indexes.
 */
export function contextFindings(lines) {
  const hits = new Set();
  let left = 0;
  let blanks = 0;
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    // One blank line (a comment, a blank, then the output) keeps the context; a second one closes it.
    if (!line.trim()) { blanks += 1; if (blanks >= 2) left = 0; continue; }
    blanks = 0;
    STRONG_IDENT.lastIndex = 0;
    const opens = [...line.matchAll(STRONG_IDENT)].some((m) => identifierRole(line, m) === 'ident');
    if (opens) { left = CONTEXT_LINES; continue; }
    if (left <= 0) continue;
    if (closesContext(line)) { left = 0; continue; }
    if (bareDigestLine(line)) hits.add(i);
    left -= 1;
  }
  return hits;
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
/**
 * The schematic DSN of documentation, `scheme://user:password@host`: every part is the generic name of the
 * part. Only that exact notation (user|username, password|pass, host|hostname) is exempt; a bare-word
 * password with a real user or host is still a credential.
 */
const SCHEMATIC_DSN = /^[a-z][a-z0-9+.-]*:\/\/(?:user|username):(?:password|pass)@(?:host|hostname)(?![A-Za-z0-9.-])/i;
const PG_PASSWORD_ASSIGNMENT = /\bPGPASSWORD\s*=\s*["']?([^\s"'$`;]+)/g;
/**
 * Placeholders (RP round 2, R2-2): a CLOSED list, not a heuristic.
 *
 * - EXACT_PLACEHOLDERS: the published placeholder strings this repository actually uses (`.env.example` and
 *   its copies). Nothing else of that family (YOUR_..., SET_..., changeme, change-me) is exempt: a real
 *   password can be any of those.
 * - Template syntax that is not a value: an angle slot `<password>`, a printf slot `%s`/`%d`/`%q`, a
 *   template expression `${...}` (shell `${PW}`, JS `${encodeURIComponent(pw)}`), an UPPER_CASE variable `$NAME`, and the masks `***`, `...`, `…`.
 *   A lower- or mixed-case `$word` is exempt only inside double quotes in an assignment (`X="$pw"`, a
 *   shell variable); anywhere else it may be a literal that starts with `$`.
 * `{x}`, `[x]` and `%NAME%` are not exempt.
 */
export const EXACT_PLACEHOLDERS = Object.freeze(['CHANGE_ME', 'CHANGE_ME_TO_32_RANDOM_CHARACTERS', 'CHANGE_ME_TO_48_RANDOM_CHARACTERS', 'REDACTED']);
const EXACT_PLACEHOLDER_SET = new Set(EXACT_PLACEHOLDERS);
const TEMPLATE_SLOT = /^(?:<[A-Za-z][A-Za-z0-9 _.-]*>|%[sdq]|\$\{[^}]+\}|\$[A-Z_][A-Z0-9_]*|\*{3,}|\.\.\.|…)$/;
const PLACEHOLDER = { test: (v) => EXACT_PLACEHOLDER_SET.has(v) || TEMPLATE_SLOT.test(v) };
const SHELL_VARIABLE = /^\$[A-Za-z_][A-Za-z0-9_]*$/;

/**
 * A value that is WHOLLY a code expression, not a literal: a shell command substitution "$(...)", or a JS
 * concatenation such as "+q(u.password)+" (a kit deriving the password from a DSN at run time). A literal that
 * merely contains "+", "$" or brackets (most generated passwords) is still a credential.
 */
const CODE_VALUE = /^(?:\$\(|\+\s*[A-Za-z_$][\w.$]*\()/;
/**
 * Other credential literals: libpq conninfo / query-string `password=` (no spaces, as in a DSN), SQL
 * `ALTER|CREATE ROLE ... PASSWORD '...'`, and env-file style `*_PASSWORD=` / `*_SECRET=` / `*_TOKEN=` / `*API_KEY=`.
 */
const CONNINFO_PASSWORD = /(?<![A-Za-z0-9_.])password=(?!=)'?([^\s'"&;,)]+)/gi;
const SQL_ROLE_PASSWORD = /\b(?:ALTER|CREATE)\s+(?:ROLE|USER)\b[^;]*?\bPASSWORD\s+'([^']+)'/gi;
const ENV_SECRET = /(?<![A-Za-z0-9_])(?!PGPASSWORD\b)[A-Z][A-Z0-9_]*(?:PASSWORD|SECRET|_TOKEN|API_KEY)=(?!=)["']?([^\s"'`;,]+)/g;
/** A value that reads a variable or calls a function (process.env.X, getKey()), not a literal. */
const CODE_REFERENCE = /^(?:process\.env\b|import\.meta\b|os\.environ\b|[A-Za-z_$][\w.$]*\()/;
const literalSecret = (v) => Boolean(v) && !PLACEHOLDER.test(v) && !CODE_VALUE.test(v);
/** True when the captured value sits directly inside double quotes (`X="$pw"`). */
const doubleQuoted = (line, start, value) => line[start - 1] === '"' && line[start + value.length] === '"';
/**
 * The assignment shapes are also matched in shell and test code, where the right-hand side is often a regex, a
 * template or a quoted expression: only a value that starts like a literal and holds no template, regex or escape
 * syntax is reported. (A DSN password is judged by literalSecret alone: generated passwords hold any character.)
 */
const literalAssignment = (v) => literalSecret(v) && !CODE_REFERENCE.test(v)
  && /^[A-Za-z0-9!#%*+\-.:=?@^_~]/.test(v) && !/\$\{|\\|`|\(\?|\[\^|\|/.test(v);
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
    if (!rules.has('auth-digest') && structuredAttributed(line)) rules.add('auth-digest');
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
  for (const m of line.matchAll(DSN)) {
    if (literalSecret(m[1]) && !SCHEMATIC_DSN.test(line.slice(m.index))) rules.add('dsn-credential');
  }
  PG_PASSWORD_ASSIGNMENT.lastIndex = 0;
  for (const m of line.matchAll(PG_PASSWORD_ASSIGNMENT)) if (literalSecret(m[1])) rules.add('dsn-credential');
  for (const re of [CONNINFO_PASSWORD, SQL_ROLE_PASSWORD, ENV_SECRET]) {
    re.lastIndex = 0;
    for (const m of line.matchAll(re)) {
      const start = m.index + m[0].length - m[1].length;
      if (SHELL_VARIABLE.test(m[1]) && doubleQuoted(line, start, m[1])) continue;
      if (literalAssignment(m[1])) rules.add('credential-literal');
    }
  }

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
    // Credential literals of any length (a short one would survive the long-run masks below).
    .replace(/(PGPASSWORD\s*[=:]\s*["']?)[^\s"';]+/gi, '$1<C>')
    .replace(/\b(afldb_admin|afldb_beta|nl_sid)=[^;\s'"`]+/g, '$1=<C>')
    .replace(/((?:^|[^A-Za-z0-9_.])password=)[^\s'"&;,)]+/gi, '$1<C>')
    .replace(/([A-Z][A-Z0-9_]*(?:PASSWORD|SECRET|_TOKEN|API_KEY)=["']?)[^\s"'`;,]+/g, '$1<C>')
    .replace(/(\bPASSWORD\s+')[^']+'/gi, "$1<C>'")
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
  const contextHits = contextFindings(lines);
  lines.forEach((line, i) => {
    const rules = new Set(scanLine(line, policy));
    if (tableHits.has(i) || contextHits.has(i)) rules.add('auth-digest');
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
const gitOk = (root, args) => spawnSync('git', args, { cwd: root, windowsHide: true, stdio: 'ignore' }).status === 0;

/**
 * Parse `git diff/log -p -U0` output: added lines [{ path, oldPath, line, text, commit }], removed lines
 * [{ path, text, commit }] (path = the file they were removed from) and binary changes [{ path, commit }].
 */
export function parseDiff(text) {
  const added = [];
  const removed = [];
  const binary = [];
  let commit;
  let path;
  let oldPath;
  let inHeader = false;
  let next = 0;
  for (const raw of text.split('\n')) {
    if (raw.startsWith('\u0000COMMIT ')) { commit = raw.slice(8).trim(); path = undefined; oldPath = undefined; inHeader = false; continue; }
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
      } else if (raw.startsWith('Binary files ')) {
        const m = / and (?:b\/)?(.+) differ$/.exec(raw);
        if (m && m[1] !== '/dev/null') binary.push({ path: m[1], commit });
      }
      continue;
    }
    if (path && raw.startsWith('+')) {
      added.push({ path, oldPath: oldPath && oldPath !== path ? oldPath : undefined, line: next, text: raw.slice(1), commit });
      next += 1;
    } else if ((oldPath || path) && raw.startsWith('-')) {
      removed.push({ path: oldPath || path, text: raw.slice(1), commit });
    }
  }
  return { added, removed, binary };
}
/** Added lines only (kept for callers of the first version). */
export const parseUnifiedDiff = (text) => parseDiff(text).added;

/** Read many blobs in one `git cat-file --batch`; `specs` are "<rev>:<path>" (":<path>" = the index). Buffers. */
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
    out.set(spec, m[1] === 'blob' ? Buffer.from(buf.subarray(pos, pos + size)) : null);
    pos += size + 1;
  }
  return out;
}

// ---------------------------------------------------------------------------------------------
// Decoding: what is scanned, and what is reported as NOT scanned (never silently skipped)
// ---------------------------------------------------------------------------------------------

const UTF8 = new TextDecoder('utf-8', { fatal: true });
function decodeText(buf) {
  if (buf.length >= 2 && buf[0] === 0xff && buf[1] === 0xfe) return new TextDecoder('utf-16le').decode(buf.subarray(2));
  if (buf.length >= 2 && buf[0] === 0xfe && buf[1] === 0xff) {
    const swapped = Buffer.from(buf.subarray(2));
    swapped.swap16();
    return new TextDecoder('utf-16le').decode(swapped);
  }
  // A few NULs (a test fixture) is still text; a NUL-dense buffer is binary.
  let nuls = 0;
  let control = 0;
  for (let i = 0; i < buf.length && nuls <= 16; i += 1) {
    if (buf[i] === 0) nuls += 1;
    else if (buf[i] < 9 || (buf[i] > 13 && buf[i] < 32)) control += 1;
  }
  if (nuls > 16) return null;
  try { return UTF8.decode(buf); } catch {
    // Not UTF-8 (a Windows-1252 or Latin-1 log): read as Latin-1 unless it looks binary.
    return control > buf.length / 100 ? null : buf.toString('latin1');
  }
}

/** Members of an uncompressed tar archive: [{ name, data }]. */
function tarMembers(buf) {
  const members = [];
  let pos = 0;
  while (pos + 512 <= buf.length) {
    const header = buf.subarray(pos, pos + 512);
    if (header.every((b) => b === 0)) break;
    const field = (a, n) => header.subarray(a, a + n).toString('utf8').replace(/\0.*$/s, '');
    const prefix = field(345, 155);
    const name = (prefix ? `${prefix}/` : '') + field(0, 100);
    const size = parseInt(field(124, 12).trim() || '0', 8);
    const type = String.fromCharCode(header[156] || 48);
    const body = buf.subarray(pos + 512, pos + 512 + size);
    if (type === '0' || type === '\0') members.push({ name, data: body });
    pos += 512 + Math.ceil(size / 512) * 512;
  }
  return members;
}

/**
 * Decode a file's bytes for scanning. Returns { texts: [{ name, text }] } or { unscanned: reason }.
 * Plain text (UTF-8, or UTF-16 with a BOM) is one text; a gzip file is inflated and, if it is a tar, each
 * member is a text named "<path>!<member>"; everything else is reported with its reason.
 */
export function decodeContent(path, buf) {
  if (buf.length > MAX_FILE_BYTES) return { unscanned: `larger than ${MAX_FILE_BYTES / 1024 / 1024} MiB` };
  if (/^# v[23] git bundle\n/.test(buf.subarray(0, 32).toString('latin1'))) return { unscanned: 'git bundle (holds arbitrary objects; examine by unbundling)' };
  if (buf.length >= 2 && buf[0] === 0x1f && buf[1] === 0x8b) {
    let inflated;
    try { inflated = gunzipSync(buf, { maxOutputLength: MAX_INFLATED_BYTES }); } catch (error) {
      return { unscanned: `gzip not inflated (${error?.code === 'ERR_BUFFER_TOO_LARGE' ? `over ${MAX_INFLATED_BYTES / 1024 / 1024} MiB` : 'corrupt'})` };
    }
    const isTar = inflated.length >= 512 && inflated.subarray(257, 262).toString('latin1') === 'ustar';
    if (isTar) {
      const texts = [];
      const skipped = [];
      for (const m of tarMembers(inflated)) {
        const text = decodeText(m.data);
        if (text === null) skipped.push(m.name); else texts.push({ name: `${path}!${m.name}`, text });
      }
      return skipped.length ? { texts, partial: `${skipped.length} binary tar member(s) not scanned` } : { texts };
    }
    const text = decodeText(inflated);
    return text === null ? { unscanned: 'gzip of binary content' } : { texts: [{ name: `${path}!`, text }] };
  }
  if (/^(?:PK\x03\x04|\xfd7zXZ|BZh)/.test(buf.subarray(0, 6).toString('latin1'))) return { unscanned: 'zip/xz/bzip2 archive (not decoded)' };
  const text = decodeText(buf);
  return text === null ? { unscanned: 'binary' } : { texts: [{ name: path, text }] };
}

/** Scan decoded content; findings of an archive member carry its "<path>!<member>" name. */
function scanContent(path, buf, policy, unscanned) {
  const decoded = decodeContent(path, buf);
  if (decoded.unscanned) { unscanned.push({ path, reason: decoded.unscanned }); return []; }
  if (decoded.partial) unscanned.push({ path, reason: decoded.partial });
  return decoded.texts.flatMap((t) => scanText(t.name, t.text, policy));
}

const norm = (text) => text.replace(/\r$/, '');

/**
 * Findings on added lines, judged with the whole post-image as context (a table header above an added row).
 * `blobRev(commit)` names the revision holding the post-image ('' = the index).
 *
 * An added finding is CARRIED only when the identical line was removed in the same commit (a move, a rename, a
 * line-ending change); only a carried finding may be matched against the baseline. Any other added finding is
 * new, whatever the baseline holds: the baseline pins lines that exist, it never licenses writing another.
 */
function scanAdded(root, diff, policy, blobRev) {
  const strict = [];
  const carried = [];
  const whole = [];
  const unscanned = [];
  const renames = new Map();
  const groups = new Map();
  const removedBy = new Map();
  for (const r of diff.removed) {
    const key = `${r.commit ?? ''}\u0000${norm(r.text)}`;
    if (!removedBy.has(key)) removedBy.set(key, []);
    removedBy.get(key).push(r.path);
  }
  for (const a of diff.added) {
    if (a.oldPath) renames.set(a.path, a.oldPath);
    const spec = `${blobRev(a.commit)}:${a.path}`;
    if (!groups.has(spec)) groups.set(spec, { path: a.path, commit: a.commit, lines: new Map() });
    groups.get(spec).lines.set(a.line, a.text);
  }
  const binarySpecs = diff.binary.map((b) => ({ ...b, spec: `${blobRev(b.commit)}:${b.path}` }));
  const blobs = readBlobs(root, [...new Set([...groups.keys(), ...binarySpecs.map((b) => b.spec)])]);
  const tag = (f, commit) => (commit ? { ...f, commit } : f);
  for (const [spec, g] of groups) {
    if (HOST_ONLY_FILE.test(g.path)) {
      strict.push(tag({ path: g.path, line: 0, rule: 'host-only-file', fp: lineFingerprint('host-only-file', g.path) }, g.commit));
    }
    const buf = blobs.get(spec);
    const decoded = buf ? decodeContent(g.path, buf) : { unscanned: 'post-image unavailable' };
    let candidates;
    if (decoded.texts?.length === 1 && decoded.texts[0].name === g.path) {
      candidates = scanText(g.path, decoded.texts[0].text, policy).filter((f) => g.lines.has(f.line));
    } else {
      // No readable post-image: judge the added lines alone.
      candidates = [];
      for (const [line, t] of g.lines) for (const rule of scanLine(t, policy)) candidates.push({ path: g.path, line, rule, fp: lineFingerprint(rule, t) });
    }
    for (const f of candidates) {
      const text = norm(g.lines.get(f.line) ?? '');
      const from = removedBy.get(`${g.commit ?? ''}\u0000${text}`);
      if (from?.length) {
        const carriedFrom = from.shift();
        carried.push(tag({ ...f, carriedFrom }, g.commit));
        // A line moved into a file git does not see as a rename: the whole-file pass judges it under its old path.
        if (carriedFrom !== g.path && !renames.has(g.path)) renames.set(g.path, carriedFrom);
      }
      else strict.push(tag(f, g.commit));
    }
  }
  for (const b of binarySpecs) {
    if (HOST_ONLY_FILE.test(b.path)) strict.push(tag({ path: b.path, line: 0, rule: 'host-only-file', fp: lineFingerprint('host-only-file', b.path) }, b.commit));
    const buf = blobs.get(b.spec);
    if (!buf) continue; // deleted in this commit
    for (const f of scanContent(b.path, buf, policy, unscanned)) whole.push(tag(f, b.commit));
  }
  return { strict, carried, whole, renames, unscanned };
}

const SELF_EXEMPT = new Set([BASELINE_FILE]);
/** Commits per `git log -p` call in --range mode. */
const RANGE_BATCH = 50;

/** Whole files from the working tree. */
function scanFiles(root, paths, policy, unscanned) {
  const findings = [];
  for (const path of paths) {
    if (SELF_EXEMPT.has(path)) continue;
    if (HOST_ONLY_FILE.test(path)) findings.push({ path, line: 0, rule: 'host-only-file', fp: lineFingerprint('host-only-file', path) });
    const abs = resolve(root, path);
    let st;
    try { st = statSync(abs); } catch { continue; }
    if (!st.isFile()) continue;
    if (st.size > MAX_FILE_BYTES) { unscanned.push({ path, reason: `larger than ${MAX_FILE_BYTES / 1024 / 1024} MiB` }); continue; }
    findings.push(...scanContent(path, readFileSync(abs), policy, unscanned));
  }
  return findings;
}

/** Whole files at a revision ('' = the index). */
function scanBlobs(root, rev, paths, policy, unscanned) {
  const wanted = paths.filter((p) => !SELF_EXEMPT.has(p));
  const blobs = readBlobs(root, wanted.map((p) => `${rev}:${p}`));
  const findings = [];
  for (const path of wanted) {
    if (HOST_ONLY_FILE.test(path)) findings.push({ path, line: 0, rule: 'host-only-file', fp: lineFingerprint('host-only-file', path) });
    const buf = blobs.get(`${rev}:${path}`);
    if (buf) findings.push(...scanContent(path, buf, policy, unscanned));
  }
  return findings;
}

/** Paths changed (added, copied, modified, renamed) by a diff, with renames new -> old. */
function changedPaths(root, diffArgs) {
  const out = git(root, ['diff', '--name-status', '-z', '-M', '--diff-filter=ACMR', ...diffArgs]).split('\u0000');
  const paths = [];
  const renames = new Map();
  for (let i = 0; i < out.length - 1;) {
    const status = out[i];
    if (!status) { i += 1; continue; }
    if (/^[RC]/.test(status)) { renames.set(out[i + 2], out[i + 1]); paths.push(out[i + 2]); i += 3; } else { paths.push(out[i + 1]); i += 2; }
  }
  return { paths, renames };
}

function scanMessages(root, range, policy) {
  const out = git(root, ['log', '--format=%x00MSG %H%n%B', range]);
  const findings = [];
  for (const chunk of out.split('\u0000MSG ').filter(Boolean)) {
    const nl = chunk.indexOf('\n');
    const commit = chunk.slice(0, nl).trim();
    for (const f of scanText(`<commit-message ${commit}>`, chunk.slice(nl + 1), policy)) findings.push({ ...f, commit });
  }
  return findings;
}

/** Author/committer addresses of a range that are neither allowlisted, reserved nor a noreply address (count only). */
export function authorAddressCount(root, range, policy) {
  const out = git(root, ['log', '--format=%ae%x00%ce', range]);
  let n = 0;
  for (const line of out.split('\n').filter(Boolean)) {
    const flagged = line.split('\u0000').some((address) => {
      const a = address.trim().toLowerCase();
      const domain = a.split('@')[1] ?? '';
      return a && !policy.allowEmails.has(a) && !policy.allowEmailDomains.has(domain) && !reservedDomain(domain)
        && !/(?:^|\.)users\.noreply\.github\.com$/.test(domain) && !/^noreply@/.test(a);
    });
    if (flagged) n += 1;
  }
  return n;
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
      case '--policy-ref': o.policyRef = value(); break;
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
  if (o.policyRef !== undefined && !/^[^\s-][^\s]*$/.test(o.policyRef)) throw new Error('--policy-ref must name a revision');
  return o;
}

export function loadPolicy(policyRoot) {
  const allowPath = resolve(policyRoot, ALLOWLIST_FILE);
  const basePath = resolve(policyRoot, BASELINE_FILE);
  if (!existsSync(allowPath)) throw new Error(`allowlist missing: ${ALLOWLIST_FILE}`);
  if (!existsSync(basePath)) throw new Error(`baseline missing: ${BASELINE_FILE}`);
  return { policy: parseAllowlist(readFileSync(allowPath, 'utf8')), baseline: parseBaseline(readFileSync(basePath, 'utf8')) };
}
/** The policy as committed at a revision (the gates use the base ref, so a branch cannot approve itself). */
export function loadPolicyAt(root, rev) {
  const show = (file) => git(root, ['show', `${rev}:${file}`]);
  return { policy: parseAllowlist(show(ALLOWLIST_FILE)), baseline: parseBaseline(show(BASELINE_FILE)) };
}

const USAGE = `Usage: node tools/dev/evidence-check.mjs [--staged | --range A..B | --all | --files P... | --message-file P]
       [--repo DIR [--policy-from-repo | --policy-ref REV]] [--format text|tsv|json] [--show-baselined]
       [--all --write-baseline --approval "<owner approval reference>"]
npm run evidence:check            (staged changes)
npm run evidence:check -- --range origin/main..HEAD
Never prints a matched value. Exit 0 clean, 1 new finding(s), 2 refused.`;

/** Fresh findings, deduplicated by path:line:rule (the first occurrence keeps its commit). */
function dedupe(list) {
  const seen = new Set();
  return list.filter((f) => {
    const key = `${f.path}\u0000${f.line}\u0000${f.rule}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** Returns { exitCode, fresh, pinned, scanned, unscanned } and prints a report. */
export function runEvidenceCheck(argv, { cwd = process.cwd(), log = console.log } = {}) {
  let o;
  try { o = parseArgs(argv); } catch (error) { log(`Evidence check: REFUSED - ${error.message}\n${USAGE}`); return { exitCode: 2 }; }
  if (o.help) { log(USAGE); return { exitCode: 0 }; }
  let root;
  let loaded;
  try {
    root = git(o.repo ? resolve(cwd, o.repo) : cwd, ['rev-parse', '--show-toplevel']).trim();
    loaded = o.policyRef ? loadPolicyAt(root, o.policyRef) : loadPolicy(o.policyFromRepo ? root : resolve(HERE, '..', '..'));
  } catch (error) {
    log(`Evidence check: REFUSED - ${error.message}`);
    return { exitCode: 2 };
  }
  const { policy, baseline } = loaded;
  /** Findings that are new whatever the baseline holds. */
  const strict = [];
  /** [findings, renames] judged against the baseline (carried lines, whole files). */
  const judged = [];
  const unscanned = [];
  let all = [];
  let scanned = '';
  try {
    if (o.mode === 'staged') {
      const r = scanAdded(root, parseDiff(git(root, ['diff', '--cached', '-U0', '--no-color', '--no-ext-diff', '-M'])), policy, () => '');
      strict.push(...r.strict);
      judged.push([r.carried.map((f) => ({ ...f, path: f.carriedFrom })), new Map()], [r.whole, r.renames]);
      unscanned.push(...r.unscanned);
      // Whole staged files against the baseline: one more copy of a pinned line fails here.
      const changed = changedPaths(root, ['--cached']);
      judged.push([scanBlobs(root, '', changed.paths, policy, unscanned), new Map([...r.renames, ...changed.renames])]);
      scanned = 'staged changes (added lines; whole changed files against the baseline)';
    } else if (o.mode === 'range') {
      // One batch of commits at a time, so a long history never builds one huge patch string.
      const shas = git(root, ['rev-list', '--no-merges', '--reverse', o.range]).split('\n').map((x) => x.trim()).filter(Boolean);
      const renames = new Map();
      const scanBatch = (batch) => {
        const patch = git(root, ['log', '-p', '-U0', '--no-color', '--no-ext-diff', '-M', '--no-walk=unsorted', '--format=%x00COMMIT %H', ...batch]);
        const r = scanAdded(root, parseDiff(patch), policy, (commit) => commit);
        strict.push(...r.strict);
        judged.push([r.carried.map((f) => ({ ...f, path: f.carriedFrom })), new Map()], [r.whole, r.renames]);
        unscanned.push(...r.unscanned);
        for (const [to, from] of r.renames) renames.set(to, from);
      };
      for (let i = 0; i < shas.length; i += RANGE_BATCH) {
        const batch = shas.slice(i, i + RANGE_BATCH);
        try { scanBatch(batch); } catch (error) {
          if (batch.length === 1 || !/string longer|ENOBUFS|maxBuffer/i.test(String(error?.message))) throw error;
          for (const sha of batch) scanBatch([sha]);
        }
      }
      strict.push(...scanMessages(root, o.range, policy));
      // Whole files changed across the range (merge commits included) at its tip, against the baseline.
      let note = '';
      const two = /^(.+?)\.\.(\.?)(.*)$/.exec(o.range);
      if (two) {
        const tip = two[3] || 'HEAD';
        const changed = changedPaths(root, [`${two[1]}...${tip}`]);
        judged.push([scanBlobs(root, tip, changed.paths, policy, unscanned), new Map([...renames, ...changed.renames])]);
        note = `; ${changed.paths.length} changed file(s) whole at ${tip}`;
      }
      const merges = git(root, ['rev-list', '--merges', '--count', o.range]).trim();
      scanned = `${shas.length} commit(s) in ${o.range} (added lines and messages; ${merges} merge commit(s) covered by the whole-file pass${note})`;
    } else if (o.mode === 'all') {
      const paths = git(root, ['ls-files', '-z']).split('\u0000').filter(Boolean);
      all = scanFiles(root, paths, policy, unscanned);
      scanned = `${paths.length} tracked file(s)`;
    } else if (o.mode === 'files') {
      all = scanFiles(root, o.files.map((p) => p.replace(/\\/g, '/')), policy, unscanned);
      scanned = `${o.files.length} file(s)`;
    } else if (o.mode === 'message') {
      strict.push(...scanText('<commit-message>', readFileSync(resolve(cwd, o.messageFile), 'utf8'), policy));
      scanned = 'commit message';
    }
  } catch (error) {
    log(`Evidence check: REFUSED - ${error.message}`);
    return { exitCode: 2 };
  }

  if (o.writeBaseline) {
    writeFileSync(resolve(root, BASELINE_FILE), serialiseBaseline(all, o.approval));
    log(`Evidence check: baseline written (${all.length} finding(s)) to ${BASELINE_FILE}`);
    return { exitCode: 0, fresh: [], pinned: all, scanned, unscanned };
  }

  if (o.mode === 'all' || o.mode === 'files') judged.push([all, new Map()]);
  const fresh = [...strict];
  const pinned = [];
  for (const [list, renames] of judged) {
    const r = applyBaseline(list, baseline, renames);
    fresh.push(...r.fresh);
    pinned.push(...r.pinned);
  }
  const freshOut = dedupe(fresh);
  const freshKeys = new Set(freshOut.map((f) => `${f.path}\u0000${f.line}\u0000${f.rule}`));
  const pinnedOut = dedupe(pinned).filter((f) => !freshKeys.has(`${f.path}\u0000${f.line}\u0000${f.rule}`));
  const rows = (list) => list.map((f) => ({ path: f.path, line: f.line, rule: f.rule, ...(f.commit ? { commit: f.commit } : {}) }));
  if (o.format === 'json') {
    log(JSON.stringify({ scanned, fresh: rows(freshOut), baselined: o.showBaselined ? rows(pinnedOut) : pinnedOut.length, unscanned }, null, 1));
  } else if (o.format === 'tsv') {
    for (const f of freshOut) log(`NEW\t${f.path}\t${f.line}\t${f.rule}${f.commit ? `\t${f.commit}` : ''}`);
    if (o.showBaselined) for (const f of pinnedOut) log(`BASELINED\t${f.path}\t${f.line}\t${f.rule}`);
    for (const u of unscanned) log(`UNSCANNED\t${u.path}\t${u.reason}`);
  } else {
    log(`AFLDB evidence check (ISSUE-362): ${scanned}`);
    for (const f of freshOut) log(`FAIL ${f.path}:${f.line}: ${f.rule}${f.commit ? ` (commit ${f.commit.slice(0, 12)})` : ''}`);
    if (o.showBaselined) for (const f of pinnedOut) log(`BASELINED ${f.path}:${f.line}: ${f.rule}`);
    if (unscanned.length) {
      const byReason = new Map();
      for (const u of unscanned) byReason.set(u.reason, (byReason.get(u.reason) ?? 0) + 1);
      log(`Evidence check: NOTE - ${unscanned.length} file(s) not scanned: ${[...byReason].map(([r, n]) => `${n} ${r}`).join('; ')}`);
      if (o.mode !== 'all') for (const u of unscanned) log(`NOT SCANNED ${u.path}: ${u.reason}`);
    }
    log(freshOut.length
      ? `Evidence check: FAIL - ${freshOut.length} new finding(s), ${pinnedOut.length} baselined. Remove the value (record a count or a host-only EQUAL/DIFFER instead); see docs/development/evidence-check.md.`
      : `Evidence check: PASS - 0 new findings, ${pinnedOut.length} baselined.`);
  }
  return { exitCode: freshOut.length ? 1 : 0, fresh: freshOut, pinned: pinnedOut, scanned, unscanned };
}

/** @typedef {{ status: 'PASS' | 'WARN' | 'FAIL', label: string, details: string[] }} EvidenceGateFinding */
/** @typedef {(argv: string[], options?: { cwd?: string, log?: (line: string) => void }) => { exitCode: number }} EvidenceRunner */

/**
 * A change to the check's own policy (baseline, allowlist, the checker) in base...HEAD. For each changed policy
 * file, the commit that last changed it, or any later commit of the branch (an empty commit will do), must carry
 * an `Evidence-Policy-Approval: <owner approval reference>` trailer. A value starting "PENDING" is not an
 * approval. With an approval for every file it is a WARN that quotes them (a reviewer confirms they are the
 * owner's) and the branch's policy is used; otherwise it is a FAIL and the check runs with the base ref's
 * policy (when the base has one), so a branch cannot approve its own findings.
 *
 * @returns {{ finding: EvidenceGateFinding | null, policyRef: string | null }}
 */
export function policyChange(root, base) {
  const changed = git(root, ['diff', '--name-only', `${base}...HEAD`, '--', ...POLICY_FILES]).split('\n').map((l) => l.trim()).filter(Boolean);
  if (!changed.length) return { finding: null, policyRef: null };
  // Newest first: every commit of the branch with its approval trailer values.
  const commits = git(root, ['log', `--format=%H%x00%(trailers:key=${POLICY_APPROVAL_TRAILER},valueonly,separator=%x1F)%x1E`, `${base}..HEAD`])
    .split('\u001e').map((chunk) => chunk.replace(/^\n/, '')).filter(Boolean).map((chunk) => {
      const [sha = '', values = ''] = chunk.split('\u0000');
      return { sha: sha.trim(), values: values.split('\u001f').map((v) => v.trim()).filter(Boolean) };
    });
  const approved = [];
  const missing = [];
  for (const file of changed) {
    const last = git(root, ['log', '-1', '--format=%H', `${base}..HEAD`, '--', file]).trim();
    const upTo = commits.findIndex((c) => c.sha === last);
    const window = upTo < 0 ? commits : commits.slice(0, upTo + 1);
    const values = window.flatMap((c) => c.values.map((value) => ({ value, sha: c.sha })));
    const ok = values.filter((v) => !/^PENDING\b/i.test(v.value));
    const pending = values.filter((v) => /^PENDING\b/i.test(v.value));
    if (ok.length) approved.push(`${file}: ${ok.map((v) => `"${v.value}" (commit ${v.sha.slice(0, 12)})`).join('; ')}`);
    else missing.push(`${file} (last changed in ${last.slice(0, 12) || 'an uncommitted change'})${pending.length ? `: approval pending ("${pending[0].value}")` : ''}`);
  }
  if (missing.length) {
    const baseHasPolicy = [BASELINE_FILE, ALLOWLIST_FILE].every((f) => gitOk(root, ['cat-file', '-e', `${base}:${f}`]));
    return {
      policyRef: baseHasPolicy ? base : null,
      finding: { status: 'FAIL', label: `sensitive-evidence policy changed in ${base}...HEAD without an owner approval trailer`, details: [
        ...missing,
        `The commit that last changes each policy file, or a later one (an empty commit will do), needs a "${POLICY_APPROVAL_TRAILER}: <owner approval reference>" trailer; "PENDING ..." is not an approval (docs/development/evidence-check.md).`,
        baseHasPolicy ? `The check below runs with the policy of ${base}, not the branch's.` : `${base} has no policy yet; the branch's policy is used.`,
      ] },
    };
  }
  return {
    policyRef: null,
    finding: { status: 'WARN', label: `sensitive-evidence policy changed in ${base}...HEAD; a reviewer must confirm the approval reference is the owner's`, details: approved },
  };
}

/**
 * The gate as merge:ready and preflight (implementation, merge) run it: a policy-change report, then the
 * branch's commits since `base` (added lines, each commit and message, plus every changed file whole
 * against the baseline), plus the staged diff when `staged` is set. A refusal is a FAIL, never a pass.
 *
 * @param {string} root
 * @param {{ base?: string, staged?: boolean, run?: EvidenceRunner }} [options]
 * @returns {EvidenceGateFinding[]}
 */
export function evidenceGateFindings(root, { base = 'refs/heads/main', staged = false, run = runEvidenceCheck } = {}) {
  const findings = [];
  let policyArgs = [];
  try {
    const change = policyChange(root, base);
    if (change.finding) findings.push(change.finding);
    if (change.policyRef) policyArgs = ['--policy-from-repo', '--policy-ref', change.policyRef];
  } catch (error) {
    findings.push({ status: 'FAIL', label: `sensitive-evidence policy change could not be checked (${base}...HEAD)`, details: [error instanceof Error ? error.message : String(error)] });
  }
  try {
    const authors = authorAddressCount(root, `${base}..HEAD`, loadPolicy(resolve(HERE, '..', '..')).policy);
    if (authors) {
      findings.push({ status: 'WARN', label: `sensitive-evidence check (ISSUE-362): ${authors} commit(s) in ${base}..HEAD carry an author/committer address outside the allowlist`, details: [
        'Commit metadata is published with the branch. The address is not printed here; see AFLDB-ISSUE-362 (author identity is an owner decision).',
      ] });
    }
  } catch { /* the range pass below reports an unusable base */ }
  const passes = [['--range', `${base}..HEAD`], ...(staged ? [['--staged']] : [])];
  for (const args of passes) {
    const lines = [];
    let outcome;
    try {
      outcome = run([...args, ...policyArgs, '--format', 'text'], { cwd: root, log: (line) => lines.push(String(line)) });
    } catch (error) {
      outcome = { exitCode: 2 };
      lines.push(error instanceof Error ? error.message : String(error));
    }
    const label = `sensitive-evidence check (ISSUE-362): ${args[0] === '--staged' ? 'staged changes' : `${base}..HEAD`}`;
    const kept = lines.filter((l) => l.startsWith('FAIL ') || l.startsWith('NOT SCANNED ') || l.startsWith('Evidence check:'));
    if (outcome.exitCode === 0) findings.push({ status: 'PASS', label, details: kept });
    else {
      findings.push({ status: 'FAIL', label, details: [
        ...kept,
        'Remove the value (a count, or a host-only EQUAL/DIFFER); never add it to the baseline without owner approval.',
      ] });
    }
  }
  return findings;
}

export const EVIDENCE_GATE_MODES = Object.freeze(['implementation', 'merge']);
/**
 * preflight's step: implementation and merge modes only. Implementation checks the branch against local
 * main plus the staged diff; merge (operator work on main) checks what would be pushed, origin/main..HEAD.
 *
 * @param {string} mode
 * @param {string} root
 * @param {EvidenceRunner} [run]
 * @returns {EvidenceGateFinding[]}
 */
export function evidenceGateStep(mode, root, run) {
  if (!EVIDENCE_GATE_MODES.includes(mode)) return [];
  if (mode === 'merge') {
    const base = gitOk(root, ['rev-parse', '--verify', '--quiet', 'refs/remotes/origin/main']) ? 'refs/remotes/origin/main' : 'refs/heads/main';
    return evidenceGateFindings(root, { base, staged: false, run });
  }
  return evidenceGateFindings(root, { staged: true, run });
}

if (process.argv[1] && existsSync(process.argv[1]) && realpathSync.native(process.argv[1]) === realpathSync.native(fileURLToPath(import.meta.url))) {
  process.exitCode = runEvidenceCheck(process.argv.slice(2)).exitCode;
}
