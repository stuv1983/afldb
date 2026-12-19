'use strict';
// ISSUE-388 P6 final (19 Dec 2026): client chunk diff of two builds with per-route attribution (no request, no secret, no database).
// Usage: node final-chunks.cjs <kit> <candRepo> <baseRepo> <candHtmlDir> <baseHtmlDir> <out.json>
//   candHtmlDir/baseHtmlDir: html-compare's out/html/<cand|base> (raw HTML per route instance, <name>.html)
const fs = require('node:fs'); const path = require('node:path'); const crypto = require('node:crypto');
const [kit, candRepo, baseRepo, candHtml, baseHtml, outFile] = process.argv.slice(2);
// Reuse html-compare's masking and canonical renaming verbatim (the text between these two markers).
const src = fs.readFileSync(path.join(kit, 'html-compare.cjs'), 'utf8');
const a = src.indexOf('const ACTION_RE'); const b = src.indexOf('// The gate for one page');
if (a < 0 || b < 0) throw new Error('markers not found in html-compare.cjs');
const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');
const { compareChunks, chunkPieces } = new Function('sha256', `${src.slice(a, b)}; return { compareChunks, chunkPieces };`)(sha256);
const keyOf = (rel) => rel.replace(/-[0-9a-f]{16}(?=\.js$)/, '');
function walk(dir, base = dir, acc = []) { for (const e of fs.readdirSync(dir, { withFileTypes: true })) { const p = path.join(dir, e.name); if (e.isDirectory()) walk(p, base, acc); else if (e.name.endsWith('.js')) acc.push(path.relative(base, p).split(path.sep).join('/')); } return acc; }
const load = (repo) => { const dir = path.join(repo, '.next', 'static', 'chunks'); const m = new Map(); for (const rel of walk(dir)) { const k = keyOf(rel); if (m.has(k)) { m.get(k).push(rel); } else m.set(k, [rel]); } return { dir, m }; };
const C = load(candRepo); const B = load(baseRepo);
const rep = { chunkFilesCand: [...C.m.values()].flat().length, chunkFilesBase: [...B.m.values()].flat().length, keysOnlyCand: [], keysOnlyBase: [], identicalMasked: 0, differing: [], ambiguousKeys: [] };
const diffKeys = new Map();
for (const [k, rels] of C.m) {
  if (rels.length > 1 || (B.m.get(k) || []).length > 1) { rep.ambiguousKeys.push(k); }
  if (!B.m.has(k)) { rep.keysOnlyCand.push({ key: k, files: rels, bytes: rels.map((r) => fs.statSync(path.join(C.dir, r)).size) }); continue; }
  const ct = fs.readFileSync(path.join(C.dir, rels[0]), 'utf8'); const bt = fs.readFileSync(path.join(B.dir, B.m.get(k)[0]), 'utf8');
  if (ct === bt) { rep.identicalMasked++; continue; }
  const d = compareChunks(ct, bt);
  if (d.equal) { rep.identicalMasked++; if (d.minifierNaming) (rep.naming = rep.naming || []).push({ key: k, modules: d.namingModules.length }); continue; }
  const rec = { key: k, candFile: rels[0], baseFile: B.m.get(k)[0], candBytes: ct.length, baseBytes: bt.length, onlyCand: d.onlyCand, onlyBase: d.onlyBase }; rep.differing.push(rec); diffKeys.set(k, rec);
}
for (const [k, rels] of B.m) if (!C.m.has(k)) rep.keysOnlyBase.push({ key: k, files: rels });
// Per route: the chunk keys each build's raw HTML references.
const urls = (html) => [...new Set([...html.matchAll(/\/_next\/static\/chunks\/([^"'\s)<>,?\\]+\.js)/g)].map((m) => keyOf(decodeURIComponent(m[1]))))].sort();
const routes = fs.readdirSync(candHtml).filter((f) => f.endsWith('.html')).sort();
const perRoute = []; const loadedBy = new Map(); const extraByRoute = {};
for (const f of routes) {
  const name = f.replace(/\.html$/, ''); const bf = path.join(baseHtml, f);
  const cu = urls(fs.readFileSync(path.join(candHtml, f), 'utf8')); const bu = fs.existsSync(bf) ? urls(fs.readFileSync(bf, 'utf8')) : null;
  const onlyC = bu ? cu.filter((x) => !bu.includes(x)) : null; const onlyB = bu ? bu.filter((x) => !cu.includes(x)) : null;
  const diffLoaded = cu.filter((x) => diffKeys.has(x));
  for (const x of diffLoaded) { if (!loadedBy.has(x)) loadedBy.set(x, []); loadedBy.get(x).push(name); }
  perRoute.push({ route: name, candChunks: cu.length, baseChunks: bu ? bu.length : null, chunksOnlyCand: onlyC, chunksOnlyBase: onlyB, differingChunksLoaded: diffLoaded });
}
rep.perRoute = perRoute;
rep.differingLoadedBy = Object.fromEntries([...loadedBy].map(([k, v]) => [k, v.length]));
fs.writeFileSync(outFile, JSON.stringify(rep, null, 1));
console.log(`chunk files cand ${rep.chunkFilesCand} base ${rep.chunkFilesBase}; keys only cand ${rep.keysOnlyCand.length}, only base ${rep.keysOnlyBase.length}; masked-equal ${rep.identicalMasked}; differing ${rep.differing.length}; ambiguous keys ${rep.ambiguousKeys.length}`);
for (const k of rep.keysOnlyCand) console.log(`KEY ONLY CAND ${k.key} ${k.bytes.join(',')} B`);
for (const k of rep.keysOnlyBase) console.log(`KEY ONLY BASE ${k.key}`);
for (const d of rep.differing) {
  console.log(`DIFF ${d.key} cand ${d.candBytes} B base ${d.baseBytes} B; modules only cand ${d.onlyCand.length}, only base ${d.onlyBase.length}; loaded by ${rep.differingLoadedBy[d.key] || 0}/${routes.length} route instances`);
  for (const m of d.onlyCand) console.log(`  + ${m.slice(0, 300)}`);
  for (const m of d.onlyBase) console.log(`  - ${m.slice(0, 300)}`);
}
const nonSame = perRoute.filter((r) => (r.chunksOnlyCand && r.chunksOnlyCand.length) || (r.chunksOnlyBase && r.chunksOnlyBase.length));
console.log(`route instances ${perRoute.length}; with a chunk-name set different from base: ${nonSame.length}`);
for (const r of nonSame.slice(0, 40)) console.log(`  ${r.route}: only cand [${r.chunksOnlyCand.join(', ')}] only base [${r.chunksOnlyBase.join(', ')}]`);
