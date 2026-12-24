#!/usr/bin/env node
/**
 * AFLDB-ISSUE-362 D-362-2: search the WHOLE index for every value the redaction removed. Never prints a value.
 * `redact.mjs --verify BASE` runs it too. It works on any later revision of main.
 *
 *   node residue.mjs           compare what is left with residue.json: any undeclared hit, or another count, is FAIL
 *   node residue.mjs --list    also print every hit by path and line (for classifying)
 *
 * The removed values are read from the commit named in targets.json ("valuesFrom") at the lines listed there, so no value is stored here. A hit is:
 *   digest   a run of hex digits that is a removed digest, or shares its first 8 digits, or is a 7-digit prefix of
 *            it, or a 6-digit prefix followed by an ellipsis (any letter case)
 *   address  a removed address (any letter case)
 *   local    the part before the @ of a removed webmail address, standing alone (10 characters or more: the shorter
 *            ones are everyday words)
 * Every blob in the index is read as bytes; .gz and .tgz files are unpacked first. Images, fonts and git bundles are read as
 * raw bytes only, so packed text inside them is not seen: they are counted in the output.
 */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, extname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '../../../../../..');
const git = (args, input) => execFileSync('git', ['-C', ROOT, ...args], { maxBuffer: 2 ** 31 - 1, input });
const PACKED = new Set(['.bundle', '.zip', '.tar', '.xz', '.bz2', '.zst', '.7z', '.png', '.jpg', '.jpeg', '.webp', '.gif', '.ico', '.woff', '.woff2', '.ttf', '.otf', '.pdf', '.xlsx']);
const TOKEN = /[0-9a-f]{6,}|[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;

/** Values present on the listed lines at `base` and absent from them in the index. */
export function removedValues(base, targets) {
  const hex = new Map();
  const mail = new Set();
  for (const t of targets) {
    const before = git(['show', `${base}:${t.path}`]).toString('latin1').split('\n');
    const after = git(['show', `:${t.path}`]).toString('latin1').split('\n');
    for (const { line } of t.lines) {
      const kept = after[line - 1].match(TOKEN) ?? [];
      for (const v of before[line - 1].match(TOKEN) ?? []) {
        const i = kept.indexOf(v);
        if (i >= 0) kept.splice(i, 1);
        else if (v.includes('@')) mail.add(v.toLowerCase());
        else hex.set(v, t.tier);
      }
    }
  }
  return { hex: [...hex.keys()], mail: [...mail] };
}

export function search(base, targets) {
  const { hex, mail } = removedValues(base, targets);
  const by8 = new Set(hex.map((v) => v.slice(0, 8)));
  const by7 = new Set(hex.map((v) => v.slice(0, 7)));
  const by6 = new Set(hex.map((v) => v.slice(0, 6)));
  const locals = new Set(mail.filter((m) => /@(gmail|googlemail|hotmail|outlook|live|yahoo|icloud)\./.test(m)).map((m) => m.split('@')[0]).filter((l) => l.length >= 10));
  const LOCAL = locals.size ? new RegExp(`(?<![a-z0-9._%+-])(?:${[...locals].map((l) => l.replace(/[.+*?^$()[\]{}|\\]/g, '\\$&')).join('|')})(?![a-z0-9._%+@-])`) : /(?!)/;
  const hits = new Map(); // path -> { digest: [lines], address: [lines], local: [lines] }
  const skipped = {};
  const entries = git(['ls-files', '-s', '-z']).toString('latin1').split('\0').filter(Boolean)
    .map((e) => /^(\d+) ([0-9a-f]+) \d\t([\s\S]*)$/.exec(e)).filter((m) => m[1] !== '160000');
  let read = 0;
  for (let at = 0; at < entries.length; at += 100) {
    const part = entries.slice(at, at + 100);
    const out = git(['cat-file', '--batch'], part.map((m) => m[2]).join('\n') + '\n');
    let pos = 0;
    for (const m of part) {
      const nl = out.indexOf(10, pos);
      const size = Number(out.subarray(pos, nl).toString().split(' ')[2]);
      let body = out.subarray(nl + 1, nl + 1 + size);
      pos = nl + 1 + size + 1;
      const path = m[3];
      const ext = extname(path).toLowerCase();
      if (PACKED.has(ext)) skipped[ext] = (skipped[ext] ?? 0) + 1;
      if (ext === '.gz' || ext === '.tgz') body = gunzipSync(body);
      read += 1;
      const lines = body.toString('latin1').toLowerCase().split('\n');
      for (let i = 0; i < lines.length; i += 1) {
        const l = lines[i];
        const note = (kind) => { const h = hits.get(path) ?? {}; (h[kind] ??= []).push(i + 1); hits.set(path, h); };
        for (const x of l.matchAll(/[0-9a-f]{6,}/g)) {
          const t = x[0];
          const ellipsis = /^(?:\.\.\.|\xe2\x80\xa6)/.test(l.slice(x.index + t.length, x.index + t.length + 3));
          if (t.length >= 8 ? by8.has(t.slice(0, 8)) : t.length === 7 ? by7.has(t) : ellipsis && by6.has(t)) { note('digest'); break; }
        }
        if (l.includes('@') && mail.some((a) => l.includes(a))) note('address');
        if (LOCAL.test(l)) note('local');
      }
    }
  }
  return { hits, skipped, read, values: { digests: hex.length, addresses: mail.length } };
}

/** Compare with residue.json. Returns true when nothing undeclared is left. */
export function report({ list = false } = {}) {
  const { targets, valuesFrom: base } = JSON.parse(readFileSync(resolve(HERE, 'targets.json'), 'utf8'));
  const { classes, residue } = JSON.parse(readFileSync(resolve(HERE, 'residue.json'), 'utf8'));
  const { hits, skipped, read, values } = search(base, targets);
  const declared = new Map(residue.map((r) => [`${r.path}\0${r.kind}`, r]));
  const totals = {};
  const bad = [];
  for (const [path, kinds] of [...hits].sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
    for (const [kind, lines] of Object.entries(kinds)) {
      const d = declared.get(`${path}\0${kind}`);
      declared.delete(`${path}\0${kind}`);
      if (list) console.log(`${d?.class ?? '?'} ${kind} ${path}:${lines.length > 20 ? `${lines.slice(0, 20).join(',')},... (${lines.length})` : lines.join(',')}`);
      if (!d) { bad.push(`${path}: ${lines.length} undeclared ${kind} line(s)`); continue; }
      if (d.lines !== lines.length) bad.push(`${path}: ${lines.length} ${kind} line(s), ${d.lines} declared`);
      const c = (totals[d.class] ??= { files: new Set(), lines: 0 });
      c.files.add(path);
      c.lines += lines.length;
    }
  }
  for (const d of declared.values()) bad.push(`${d.path}: declared ${d.kind} residue is not there`);
  console.log(`residue: searched ${read} file(s) for ${values.digests} removed digest value(s) and ${values.addresses} address(es); of these, raw bytes only: ${Object.entries(skipped).map(([e, n]) => `${n} ${e}`).join(', ')}`);
  for (const [k, c] of Object.entries(totals).sort()) console.log(`  ${k}: ${c.files.size} file(s), ${c.lines} line(s) - ${classes[k]}`);
  for (const b of bad) console.log(`FAIL ${b}`);
  console.log(`residue: ${bad.length ? 'FAIL' : 'PASS'}`);
  return !bad.length;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  if (args.some((a) => a !== '--list')) { console.log('usage: residue.mjs [--list]'); process.exitCode = 2; } else if (!report({ list: args.includes('--list') })) process.exitCode = 1;
}
