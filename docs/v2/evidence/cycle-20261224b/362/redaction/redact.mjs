#!/usr/bin/env node
/**
 * AFLDB-ISSUE-362 D-362-2 (owner instruction of 24 Dec 2026 (b), section 3): forward redaction of tiers B1, B2 and
 * B3. It replaces a listed value with the marker and touches no other byte. It never prints a value.
 *
 *   node redact.mjs                 dry run (default): what would change, by path and line
 *   node redact.mjs --apply         write; a second run changes nothing
 *   node redact.mjs --verify BASE   prove, against commit BASE: every target file equals BASE with the listed lines
 *                                   redacted and nothing else; nothing outside the declared set changed since BASE;
 *                                   and no removed value is left anywhere else, except as declared in residue.json
 *
 * Targets are in targets.json (paths, 1-based lines, kind; no value). Bytes are handled as latin1, so encodings and
 * line endings are preserved. Kinds:
 *   digest-only    the line holds exactly one digest: replace it
 *   digest-first2  the line holds exactly two digests and the first is the sensitive one: replace the first
 *   digest-first6  as above, six digests or fewer on the line; the first is the sensitive one
 *   digest-all2    the line holds exactly two digests, both sensitive: replace both
 *   tsv-auth       a "<file> TAB auth_users TAB <8 hex> TAB <8 hex> TAB ..." row: replace both 8-hex values
 *   json-audit     replace the sha256 of the "public.auth_audit_log" member
 *   email          replace every address on the line that `npm run evidence:check` reports
 * Several kinds may apply to one line (production logs carrying a digest and an address).
 * Exit 0 = done / nothing wrong, 1 = verification failed, 2 = refused (a line does not have the expected shape).
 */
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '../../../../../..');
const { scanLine, loadPolicy } = await import(new URL('../../../../../../tools/dev/evidence-check.mjs', import.meta.url));
const { policy } = loadPolicy(ROOT);
const { marker: MARKER, targets, alsoChanged } = JSON.parse(readFileSync(resolve(HERE, 'targets.json'), 'utf8'));

// Full md5/sha256, or a truncated prefix ending in "..." or a UTF-8 ellipsis (seen as latin1), or a back-quoted prefix.
const DIGEST = /(?<![0-9A-Za-z])(?:[0-9a-f]{64}|[0-9a-f]{32}|[0-9a-f]{6,31}(?:\.\.\.|\xe2\x80\xa6))|(?<=`)[0-9a-f]{6,31}(?=`)/g;
const EMAIL = /(?<![A-Za-z0-9._%+-])[A-Za-z0-9._%+-]+@(?:[A-Za-z0-9-]+\.)+[A-Za-z]{2,}(?![A-Za-z0-9-])/g;
const AUDIT = /("public\.auth_audit_log": \{"count": \d+, "sha256": ")[0-9a-f]{64}(?=")/g;

class Refused extends Error {}
function digests(line, max, exact) {
  const found = [...line.matchAll(DIGEST)];
  if (exact ? found.length !== max : !found.length || found.length > max) throw new Refused(`${found.length} digest(s) on the line`);
  const { index, 0: value } = found[0];
  return line.slice(0, index) + MARKER + line.slice(index + value.length);
}
const TSV_AUTH = /^([^\t]+\tauth_users\t)[0-9a-f]{8}\t[0-9a-f]{8}(?=\t)/;
const KINDS = {
  'digest-all2': (l) => {
    if ([...l.matchAll(DIGEST)].length !== 2) throw new Refused('not exactly two digests on the line');
    return l.replace(DIGEST, MARKER);
  },
  'tsv-auth': (l) => {
    if (!TSV_AUTH.test(l)) throw new Refused('not an auth_users fingerprint row');
    return l.replace(TSV_AUTH, `$1${MARKER}\t${MARKER}`);
  },
  'digest-only': (l) => digests(l, 1, true),
  'digest-first2': (l) => digests(l, 2, true),
  'digest-first6': (l) => digests(l, 6, false),
  'json-audit': (l) => {
    if ([...l.matchAll(AUDIT)].length !== 1) throw new Refused('auth_audit_log member not found exactly once');
    return l.replace(AUDIT, `$1${MARKER}`);
  },
  email: (l) => {
    let n = 0;
    const out = l.replace(EMAIL, (m) => { if (!scanLine(m, policy).includes('email')) return m; n += 1; return MARKER; });
    if (!n) throw new Refused('no reported address on the line');
    return out;
  },
};
/** The redacted text of a file; `todo` counts lines changed. A line that already holds the marker is left alone. */
function redact(text, target) {
  const lines = text.split('\n');
  const changed = [];
  for (const { line, kinds } of target.lines) {
    const old = lines[line - 1];
    if (old === undefined) throw new Refused(`${target.path}:${line}: no such line`);
    if (old.includes(MARKER)) continue;
    try { lines[line - 1] = kinds.reduce((l, k) => KINDS[k](l), old); } catch (e) {
      throw e instanceof Refused ? new Refused(`${target.path}:${line}: ${e.message}`) : e;
    }
    changed.push(line);
  }
  return { text: lines.join('\n'), changed };
}
const git = (...args) => execFileSync('git', ['-C', ROOT, ...args], { maxBuffer: 1 << 30 });

const mode = process.argv[2] ?? '--dry-run';
try {
  if (mode === '--dry-run' || mode === '--apply') {
    let files = 0;
    let n = 0;
    // Compute everything before writing anything: a refusal leaves the tree untouched.
    const out = targets.map((t) => ({ t, ...redact(readFileSync(resolve(ROOT, t.path), 'latin1'), t) }));
    for (const { t, text, changed } of out) {
      if (!changed.length) continue;
      files += 1;
      n += changed.length;
      if (mode === '--apply') writeFileSync(resolve(ROOT, t.path), text, 'latin1');
      console.log(`${mode === '--apply' ? 'REDACTED' : 'WOULD REDACT'} ${t.tier} ${t.path}:${changed.join(',')}`);
    }
    console.log(`${mode.slice(2)}: ${files} file(s), ${n} line(s) of ${targets.length} target file(s), ${targets.reduce((a, t) => a + t.lines.length, 0)} target line(s)`);
  } else if (mode === '--verify' && process.argv[3]) {
    const base = git('rev-parse', '--verify', `${process.argv[3]}^{commit}`).toString().trim();
    const bad = [];
    let lines = 0;
    for (const t of targets) {
      const want = redact(git('show', `${base}:${t.path}`).toString('latin1'), t);
      if (want.changed.length !== t.lines.length) bad.push(`${t.path}: BASE is already redacted`);
      lines += want.changed.length;
      // The committed or staged blob, not the working copy: a checkout may convert line endings.
      if (git('show', `:${t.path}`).toString('latin1') !== want.text) bad.push(`${t.path}: differs from BASE by more than the listed redactions`);
    }
    const known = new Set(targets.map((t) => t.path));
    const other = git('diff', '--cached', '--name-only', '--no-renames', '-z', base).toString().split('\0').filter(Boolean).filter((p) => !known.has(p));
    const declared = other.filter((p) => alsoChanged.some((a) => (a.endsWith('/') ? p.startsWith(a) : p === a)));
    for (const p of other) if (!declared.includes(p)) bad.push(`${p}: changed since BASE and not declared`);
    for (const b of bad) console.log(`FAIL ${b}`);
    const tracked = git('ls-tree', '-r', '--name-only', '-z', base).toString().split('\0').filter(Boolean).length;
    console.log(`verify against ${base}: ${targets.length} redacted file(s), ${lines} line(s) equal BASE plus the listed redactions; `
      + `${declared.length} declared other path(s) added or changed; ${tracked} path(s) at BASE, every one not named above byte-identical: ${bad.length ? 'FAIL' : 'PASS'}`);
    // The removed values, searched for in every tracked file, not only in the targets.
    const { report } = await import(new URL('./residue.mjs', import.meta.url));
    const clean = report(base);
    console.log(`VERIFY: ${bad.length || !clean ? 'FAIL' : 'PASS'}`);
    process.exitCode = bad.length || !clean ? 1 : 0;
  } else throw new Refused('usage: redact.mjs [--dry-run | --apply | --verify BASE]');
} catch (e) {
  if (!(e instanceof Refused)) throw e;
  console.log(`REFUSED ${e.message}`);
  process.exitCode = 2;
}
