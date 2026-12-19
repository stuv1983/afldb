'use strict';
// ISSUE-388 P6 final (19 Dec 2026): sorted-rule diff of the compiled stylesheets of two builds (no request, no secret).
// Usage: node final-css.cjs <candRepo> <baseRepo> <out.json> [--detail]
const fs = require('node:fs'); const path = require('node:path'); const crypto = require('node:crypto');
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
function sheets(repo) {
  const dir = path.join(repo, '.next', 'static', 'css');
  return fs.readdirSync(dir).filter((f) => f.endsWith('.css')).sort().map((f) => { const b = fs.readFileSync(path.join(dir, f)); return { file: f, bytes: b.length, sha256: sha(b), text: b.toString('utf8') }; });
}
// Flatten into rule strings: top-level style rules, and the inner rules of @media/@supports/@layer prefixed by their condition. @font-face/@keyframes stay whole.
function rules(text, prefix = '') {
  const out = []; let i = 0; const n = text.length;
  const skipStr = (q) => { i++; while (i < n && text[i] !== q) i += text[i] === '\\' ? 2 : 1; i++; };
  while (i < n) {
    while (i < n && /\s/.test(text[i])) i++;
    if (i >= n) break;
    if (text.startsWith('/*', i)) { const j = text.indexOf('*/', i + 2); i = j < 0 ? n : j + 2; continue; }
    const start = i; let depth = 0; let sawBlock = false;
    while (i < n) {
      const c = text[i];
      if (c === '"' || c === "'") { skipStr(c); continue; }
      if (text.startsWith('/*', i)) { const j = text.indexOf('*/', i + 2); i = j < 0 ? n : j + 2; continue; }
      if (c === '{') { depth++; sawBlock = true; } else if (c === '}') { depth--; if (depth === 0) { i++; break; } } else if (c === ';' && depth === 0 && !sawBlock) { i++; break; }
      i++;
    }
    const chunk = text.slice(start, i).trim(); if (!chunk) continue;
    const m = /^(@(?:media|supports|layer|container)[^{]*)\{([\s\S]*)\}$/.exec(chunk);
    if (m) out.push(...rules(m[2], `${prefix}${m[1].trim()} `)); else out.push(prefix + chunk);
  }
  return out;
}
const count = (l) => { const m = new Map(); for (const x of l) m.set(x, (m.get(x) || 0) + 1); return m; };
function diff(a, b) {
  const ca = count(a); const cb = count(b); const onlyA = []; const onlyB = [];
  for (const [k, v] of ca) for (let i = cb.get(k) || 0; i < v; i++) onlyA.push(k);
  for (const [k, v] of cb) for (let i = ca.get(k) || 0; i < v; i++) onlyB.push(k);
  return { onlyA, onlyB };
}
const [candRepo, baseRepo, outFile] = process.argv.slice(2);
const A = sheets(candRepo); const B = sheets(baseRepo);
const res = { cand: candRepo, base: baseRepo, candSheets: A.map(({ file, bytes, sha256 }) => ({ file, bytes, sha256 })), baseSheets: B.map(({ file, bytes, sha256 }) => ({ file, bytes, sha256 })), identicalBytes: [], pairs: [] };
const baseBySha = new Map(B.map((s) => [s.sha256, s]));
const usedBase = new Set();
const rest = [];
for (const s of A) { const hit = baseBySha.get(s.sha256); if (hit && !usedBase.has(hit.file)) { usedBase.add(hit.file); res.identicalBytes.push({ cand: s.file, base: hit.file, sha256: s.sha256 }); } else rest.push(s); }
const restB = B.filter((s) => !usedBase.has(s.file));
for (const s of rest) {
  const ra = rules(s.text); let best = null;
  for (const t of restB) { if (t._used) continue; const d = diff(ra, rules(t.text)); const score = d.onlyA.length + d.onlyB.length; if (!best || score < best.score) best = { t, d, score }; }
  if (best) { best.t._used = true; res.pairs.push({ cand: s.file, base: best.t.file, candBytes: s.bytes, baseBytes: best.t.bytes, rulesCand: ra.length, onlyCand: best.d.onlyA, onlyBase: best.d.onlyB }); }
  else res.pairs.push({ cand: s.file, base: null, candBytes: s.bytes, onlyCand: ra });
}
for (const t of restB) if (!t._used) res.pairs.push({ cand: null, base: t.file, baseBytes: t.bytes, onlyBase: rules(t.text) });
fs.writeFileSync(outFile, JSON.stringify(res, null, 1));
console.log(`sheets cand ${A.length} base ${B.length}; byte-identical ${res.identicalBytes.length}; differing pairs ${res.pairs.length}`);
for (const p of res.pairs) {
  console.log(`PAIR cand ${p.cand} (${p.candBytes} B) vs base ${p.base} (${p.baseBytes} B): rules only in cand ${p.onlyCand ? p.onlyCand.length : 0}, only in base ${p.onlyBase ? p.onlyBase.length : 0}`);
  for (const r of p.onlyCand || []) console.log(`  + ${r.length > 700 ? `${r.slice(0, 700)}...[${r.length}]` : r}`);
  for (const r of p.onlyBase || []) console.log(`  - ${r.length > 700 ? `${r.slice(0, 700)}...[${r.length}]` : r}`);
}
