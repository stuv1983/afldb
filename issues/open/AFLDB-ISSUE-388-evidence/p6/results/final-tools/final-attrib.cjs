'use strict';
// ISSUE-388 P6 final: attribution of the residual chunk differences (key-only numeric chunks, main-app.js, the SiteFrame module insert).
// Usage: node final-attrib.cjs <kit> <candRepo> <baseRepo> <out.json>
const fs = require('node:fs'); const path = require('node:path'); const crypto = require('node:crypto');
const [kit, candRepo, baseRepo, outFile] = process.argv.slice(2);
const src = fs.readFileSync(path.join(kit, 'html-compare.cjs'), 'utf8');
const a = src.indexOf('const ACTION_RE'); const b = src.indexOf('// The gate for one page');
const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');
const { compareChunks, chunkPieces } = new Function('sha256', `${src.slice(a, b)}; return { compareChunks, chunkPieces };`)(sha256);
const keyOf = (rel) => rel.replace(/-[0-9a-f]{16}(?=\.js$)/, '');
const list = (repo) => { const d = path.join(repo, '.next/static/chunks'); const m = new Map(); (function w(dir) { for (const e of fs.readdirSync(dir, { withFileTypes: true })) { const p = path.join(dir, e.name); if (e.isDirectory()) w(p); else if (e.name.endsWith('.js')) m.set(keyOf(path.relative(d, p).split(path.sep).join('/')), p); } })(d); return m; };
const C = list(candRepo); const B = list(baseRepo); const out = { keyOnly: [], mainApp: null, siteFrame: null };
const onlyC = [...C.keys()].filter((k) => !B.has(k)); const onlyB = [...B.keys()].filter((k) => !C.has(k));
const pool = new Set(onlyB);
for (const k of onlyC) {
  const ct = fs.readFileSync(C.get(k), 'utf8'); let best = null;
  for (const bk of pool) { const bt = fs.readFileSync(B.get(bk), 'utf8'); const d = compareChunks(ct, bt); const score = d.onlyCand.length + d.onlyBase.length; if (!best || score < best.score) best = { bk, d, score, bt }; if (score === 0) break; }
  if (best) { pool.delete(best.bk); out.keyOnly.push({ cand: k, base: best.bk, candBytes: ct.length, baseBytes: best.bt.length, equalAfterMasking: best.d.equal, minifierNaming: best.d.minifierNaming, onlyCand: best.d.onlyCand.length, onlyBase: best.d.onlyBase.length }); }
  else out.keyOnly.push({ cand: k, base: null });
}
out.keyOnlyBaseUnpaired = [...pool];
// main-app.js: equal once the numeric module ids are normalised?
const num = (s) => s.replace(/\d{4,}/g, '#');
const ma = fs.readFileSync(C.get('main-app.js'), 'utf8'); const mb = fs.readFileSync(B.get('main-app.js'), 'utf8');
out.mainApp = { candBytes: ma.length, baseBytes: mb.length, equalWithNumbersMasked: num(ma) === num(mb) };
// SiteFrame module: the inserted text between the common prefix and suffix
const lc = fs.readFileSync(C.get('app/layout.js'), 'utf8'); const lb = fs.readFileSync(B.get('app/layout.js'), 'utf8');
const mod = (t, name) => { const pieces = t.split(/,(?=\d+:(?:\([\w$,\s]*\)=>|[\w$]+=>|function\s*\())/); return pieces.find((p) => p.includes(`{${name}:()=>`)); };
const mc = mod(lc, 'SiteFrame'); const mbm = mod(lb, 'SiteFrame');
let i = 0; while (i < mc.length && i < mbm.length && mc[i] === mbm[i]) i++;
let j = 0; while (j < mc.length - i && j < mbm.length - i && mc[mc.length - 1 - j] === mbm[mbm.length - 1 - j]) j++;
out.siteFrame = { candModuleBytes: mc.length, baseModuleBytes: mbm.length, commonPrefix: i, commonSuffix: j, insertedInCand: mc.slice(i, mc.length - j), removedFromBase: mbm.slice(i, mbm.length - j) };
fs.writeFileSync(outFile, JSON.stringify(out, null, 1));
console.log(JSON.stringify({ ...out, siteFrame: { ...out.siteFrame, insertedInCand: `[${out.siteFrame.insertedInCand.length} chars]`, removedFromBase: `[${out.siteFrame.removedFromBase.length} chars]` } }, null, 1));
console.log('INSERTED IN CAND SiteFrame module:\n' + out.siteFrame.insertedInCand);
console.log('REMOVED FROM BASE SiteFrame module:\n' + out.siteFrame.removedFromBase);
// admin settings page: which constant differs
const pc = fs.readFileSync(C.get('app/admin/settings/page.js'), 'utf8'); const pb = fs.readFileSync(B.get('app/admin/settings/page.js'), 'utf8');
const rd = (t) => (/footy-record":(!0|!1|true|false),"stats-desk":(!0|!1|true|false),"club-archive":(!0|!1|true|false)/.exec(t) || /classic:[^}]*\}/.exec(t) || [''])[0];
console.log('settings readiness cand:', rd(pc), '| base:', rd(pb));
const ix = pc.search(/classic:(!0|!1),/); console.log('cand readiness literal:', ix >= 0 ? pc.slice(ix, ix + 120) : 'not found');
const ib = pb.search(/classic:(!0|!1),/); console.log('base readiness literal:', ib >= 0 ? pb.slice(ib, ib + 120) : 'not found');
