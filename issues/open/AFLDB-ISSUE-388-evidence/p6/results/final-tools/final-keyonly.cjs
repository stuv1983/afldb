'use strict';
// ISSUE-388 P6 final: optimal pairing of the key-only (renumbered) chunks of two builds with html-compare's masked module comparison.
// Usage: node final-keyonly.cjs <kit> <candRepo> <baseRepo> <out.json>
const fs = require('node:fs'); const path = require('node:path'); const crypto = require('node:crypto');
const [kit, candRepo, baseRepo, outFile] = process.argv.slice(2);
const src = fs.readFileSync(path.join(kit, 'html-compare.cjs'), 'utf8');
const a0 = src.indexOf('const ACTION_RE'); const b0 = src.indexOf('// The gate for one page');
const { compareChunks } = new Function('sha256', `${src.slice(a0, b0)}; return { compareChunks };`)((buf) => crypto.createHash('sha256').update(buf).digest('hex'));
const keyOf = (rel) => rel.replace(/-[0-9a-f]{16}(?=\.js$)/, '');
const list = (repo) => { const d = path.join(repo, '.next/static/chunks'); const m = new Map(); (function w(dir) { for (const e of fs.readdirSync(dir, { withFileTypes: true })) { const p = path.join(dir, e.name); if (e.isDirectory()) w(p); else if (e.name.endsWith('.js')) m.set(keyOf(path.relative(d, p).split(path.sep).join('/')), p); } })(d); return m; };
const C = list(candRepo); const B = list(baseRepo);
const oc = [...C.keys()].filter((k) => !B.has(k)); const ob = [...B.keys()].filter((k) => !C.has(k));
const text = (m, k) => fs.readFileSync(m.get(k), 'utf8');
const S = oc.map((c) => ob.map((b) => { const d = compareChunks(text(C, c), text(B, b)); return { score: d.onlyCand.length + d.onlyBase.length, d }; }));
const perms = (n) => { const r = []; const go = (p, u) => { if (p.length === n) { r.push(p); return; } for (let i = 0; i < n; i++) if (!u.has(i)) go([...p, i], new Set([...u, i])); }; go([], new Set()); return r; };
let best = null; for (const p of perms(oc.length)) { const t = p.reduce((s, j, i) => s + S[i][j].score, 0); if (!best || t < best.t) best = { t, p }; }
const out = [];
oc.forEach((c, i) => { const j = best.p[i]; const d = S[i][j].d; out.push({ cand: c, base: ob[j], candBytes: text(C, c).length, baseBytes: text(B, ob[j]).length, equal: d.equal, minifierNaming: d.minifierNaming, onlyCand: d.onlyCand.map((x) => x.slice(0, 200)), onlyBase: d.onlyBase.map((x) => x.slice(0, 200)) });
  console.log(`${c} <-> ${ob[j]}: ${d.equal ? (d.minifierNaming ? 'EQUAL after canonical renaming (minifier naming)' : 'EQUAL after masking') : `DIFFERENT (only cand ${d.onlyCand.length}, only base ${d.onlyBase.length})`}`); if (!d.equal) { for (const x of d.onlyCand) console.log('  + ' + x.slice(0, 200)); for (const x of d.onlyBase) console.log('  - ' + x.slice(0, 200)); } });
fs.writeFileSync(outFile, JSON.stringify(out, null, 1));
