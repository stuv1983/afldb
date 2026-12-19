'use strict';
// ISSUE-388 P6 final: the key-only (renumbered) chunks of two builds, compared as a UNION of masked modules (a re-chunking moves modules between chunks).
const fs = require('node:fs'); const path = require('node:path'); const crypto = require('node:crypto');
const [kit, candRepo, baseRepo, outFile] = process.argv.slice(2);
const src = fs.readFileSync(path.join(kit, 'html-compare.cjs'), 'utf8');
const a0 = src.indexOf('const ACTION_RE'); const b0 = src.indexOf('// The gate for one page');
const { chunkPieces, compareChunks, maskPiece, MODULE_SPLIT, canonRename } = new Function('sha256', `${src.slice(a0, b0)}; return { chunkPieces, compareChunks, maskPiece, MODULE_SPLIT, canonRename };`)((buf) => crypto.createHash('sha256').update(buf).digest('hex'));
const keyOf = (rel) => rel.replace(/-[0-9a-f]{16}(?=\.js$)/, '');
const list = (repo) => { const d = path.join(repo, '.next/static/chunks'); const m = new Map(); (function w(dir) { for (const e of fs.readdirSync(dir, { withFileTypes: true })) { const p = path.join(dir, e.name); if (e.isDirectory()) w(p); else if (e.name.endsWith('.js')) m.set(keyOf(path.relative(d, p).split(path.sep).join('/')), p); } })(d); return m; };
const C = list(candRepo); const B = list(baseRepo);
const oc = [...C.keys()].filter((k) => !B.has(k)); const ob = [...B.keys()].filter((k) => !C.has(k));
const split = (t) => { const o = t.indexOf("{", t.indexOf("push([[")); const e = t.lastIndexOf("}])"); return t.slice(o + 1, e < 0 ? undefined : e).split(MODULE_SPLIT).map((m) => "module:" + maskPiece(m)); };
const mods = (m, ks) => ks.flatMap((k) => split(fs.readFileSync(m.get(k), "utf8")).map((p) => ({ k, p })));
const mc = mods(C, oc); const mb = mods(B, ob);
const cnt = (l) => { const m = new Map(); for (const x of l) m.set(x.p, (m.get(x.p) || 0) + 1); return m; };
const ca = cnt(mc); const cb = cnt(mb); const onlyC = []; const onlyB = [];
for (const [k, n] of ca) if ((cb.get(k) || 0) < n) onlyC.push(k); for (const [k, n] of cb) if ((ca.get(k) || 0) < n) onlyB.push(k);
const canonB = new Map(); for (const k of onlyB) { const c = canonRename(k); canonB.set(c, (canonB.get(c) || 0) + 1); }
let naming = 0; const stillC = []; for (const k of onlyC) { const c = canonRename(k); if (canonB.get(c)) { canonB.set(c, canonB.get(c) - 1); naming++; } else stillC.push(k); }
const stillB = [...canonB.values()].reduce((a, b) => a + b, 0);
console.log("after canonical identifier renaming (minifier naming): paired " + naming + " of " + onlyC.length + "; still only cand " + stillC.length + ", still only base " + stillB);
const sig = (p) => (/\{([A-Za-z_$]+)\(?:?/.exec(p) || [])[0]; const names = (list) => list.map((x) => x.p.slice(0, 160));
console.log(`key-only cand chunks ${oc.join(', ')} (modules ${mc.length}); key-only base chunks ${ob.join(', ')} (modules ${mb.length})`);
console.log(`union of masked modules: only cand ${onlyC.length}, only base ${onlyB.length}`);
for (const x of onlyC) console.log('  + ' + x.slice(0, 300)); for (const x of onlyB) console.log('  - ' + x.slice(0, 300));
// which module set each cand-only chunk holds
for (const k of oc) console.log(`cand ${k}: ${mc.filter((x) => x.k === k).length} modules, first: ${(mc.find((x) => x.k === k) || { p: '' }).p.slice(0, 140)}`);
for (const k of ob) console.log(`base ${k}: ${mb.filter((x) => x.k === k).length} modules, first: ${(mb.find((x) => x.k === k) || { p: '' }).p.slice(0, 140)}`);
fs.writeFileSync(outFile, JSON.stringify({ candKeys: oc, baseKeys: ob, modulesCand: mc.length, modulesBase: mb.length, onlyCand: onlyC.map((x) => x.slice(0, 300)), onlyBase: onlyB.map((x) => x.slice(0, 300)) }, null, 1));

// per-chunk membership under canonical renaming
const key = (p) => canonRename(p);
for (const c of oc) { const cm = new Map(); for (const x of mc.filter((y) => y.k === c)) cm.set(key(x.p), (cm.get(key(x.p)) || 0) + 1); let best = null; for (const b of ob) { const bm = new Map(); for (const x of mb.filter((y) => y.k === b)) bm.set(key(x.p), (bm.get(key(x.p)) || 0) + 1); let same = 0; for (const [k, n] of cm) same += Math.min(n, bm.get(k) || 0); const tot = [...cm.values()].reduce((a, q) => a + q, 0); const totb = [...bm.values()].reduce((a, q) => a + q, 0); if (!best || same > best.same) best = { b, same, tot, totb }; } console.log("MEMBERSHIP cand " + c + " -> best base " + best.b + ": " + best.same + " of " + best.tot + " modules identical (base chunk holds " + best.totb + ")"); }
