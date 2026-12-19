// deploy | ISSUE-388 frame pair compare with the header search masked
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.

'use strict';
// Decoded-pixel compare of every PNG under <newDir> with the same relative name under <oldDir>; a difference is classed by where it is:
//   equal | header (only inside the header search form box of that width, from header-scope-<d>.json, 2 px margin) | noise (outside the box at most 16 px, each at most 2 levels) | outside
// usage: node masked-compare.cjs <repo-with-sharp> <oldDir> <newDir> <header-scope.json> <out.json> [--jobs 6]
const fs = require('node:fs'); const path = require('node:path'); const { createRequire } = require('node:module');
const [repo, oldDir, newDir, scope, out] = process.argv.slice(2); const ji = process.argv.indexOf('--jobs'); const JOBS = ji > 0 ? Number(process.argv[ji + 1]) : 6;
if (!out) { console.error('usage: masked-compare.cjs <repo> <oldDir> <newDir> <header-scope.json> <out.json>'); process.exit(2); }
const sharp = createRequire(path.join(repo, 'package.json'))('sharp'); sharp.concurrency(1);
const box = {}; for (const r of JSON.parse(fs.readFileSync(scope, 'utf8')).rows) { const b = r.boxes && r.boxes.form; if (!b) continue; const o = box[r.width]; const n = [b[0] - 2, b[1] - 2, b[0] + b[2] + 2, b[1] + b[3] + 2]; box[r.width] = o ? [Math.min(o[0], n[0]), Math.min(o[1], n[1]), Math.max(o[2], n[2]), Math.max(o[3], n[3])] : n; }
const walk = (d, base = d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name), base) : e.name.endsWith('.png') ? [path.relative(base, path.join(d, e.name)).split(path.sep).join('/')] : []));
const raw = (f) => sharp(f).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
async function one(rel) { const [a, b] = await Promise.all([raw(path.join(newDir, rel)), raw(path.join(oldDir, rel))]); const w = a.info.width; if (w !== b.info.width || a.info.height !== b.info.height) return { rel, cls: 'outside', why: 'size', dim: `${b.info.width}x${b.info.height} -> ${w}x${a.info.height}` };
  if (Buffer.compare(a.data, b.data) === 0) return { rel, cls: 'equal' }; const m = box[w]; let inside = 0; let px = 0; let delta = 0; const bb = [1e9, 1e9, -1, -1];
  for (let i = 0; i < a.data.length; i += 4) { if (a.data.readUInt32LE(i) === b.data.readUInt32LE(i)) continue; const p = i / 4; const x = p % w; const y = (p - x) / w; if (m && x >= m[0] && x <= m[2] && y >= m[1] && y <= m[3]) { inside += 1; continue; } px += 1; for (let k = 0; k < 3; k += 1) delta = Math.max(delta, Math.abs(a.data[i + k] - b.data[i + k])); bb[0] = Math.min(bb[0], x); bb[1] = Math.min(bb[1], y); bb[2] = Math.max(bb[2], x); bb[3] = Math.max(bb[3], y); }
  if (px === 0) return { rel, cls: 'header', inside }; return { rel, cls: px <= 16 && delta <= 2 ? 'noise' : 'outside', inside, px, delta, bbox: bb, h: a.info.height }; }
(async () => { const nw = walk(newDir); const od = new Set(walk(oldDir)); const todo = nw.filter((r) => od.has(r)); const rows = []; let i = 0; await Promise.all(Array.from({ length: JOBS }, async () => { while (i < todo.length) rows.push(await one(todo[i++])); })); rows.sort((x, y) => (x.rel < y.rel ? -1 : 1));
  const set = new Set(nw); const res = { oldDir, newDir, box, newCount: nw.length, oldCount: od.size, onlyNew: nw.filter((r) => !od.has(r)), onlyOld: [...od].filter((r) => !set.has(r)), counts: {}, rows: rows.filter((r) => r.cls !== 'equal') }; for (const r of rows) res.counts[r.cls] = (res.counts[r.cls] || 0) + 1;
  fs.writeFileSync(out, JSON.stringify(res, null, 1)); console.log(`MASKED-COMPARE new ${nw.length} old ${od.size} ${JSON.stringify(res.counts)} onlyNew ${res.onlyNew.length} onlyOld ${res.onlyOld.length}`); const by = {}; for (const r of rows.filter((x) => x.cls === 'outside')) { const k = path.basename(r.rel).split('__').slice(0, 3).join('__'); by[k] = (by[k] || 0) + 1; } console.log(JSON.stringify(by));
})().catch((e) => { console.error(e); process.exit(1); });
