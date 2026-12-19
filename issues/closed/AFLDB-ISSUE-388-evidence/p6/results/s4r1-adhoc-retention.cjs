'use strict';
// S4v R1 retention compare (worker, brief 76; host scratch): decoded-pixel compare of every PNG under <newDir> against the same relative name under <oldDir>.
// Usage: node s4r1-retention.cjs <repo-with-sharp> <oldDir> <newDir> <out.json>
const fs = require('node:fs'); const path = require('node:path'); const { createRequire } = require('node:module');
const [repo, oldDir, newDir, outFile] = process.argv.slice(2);
const sharp = createRequire(path.join(repo, 'package.json'))('sharp');
const walk = (d, base = d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? walk(path.join(d, e.name), base) : e.name.endsWith('.png') ? [path.relative(base, path.join(d, e.name)).split(path.sep).join('/')] : []);
const family = (rel) => { const n = path.basename(rel); if (rel.startsWith('control/')) return 'control'; const p = n.split('__')[0]; return /^aflw-match/.test(p) ? 'aflw-match*' : /^aflw-venues/.test(p) ? 'aflw-venues*' : /^aflw-players/.test(p) ? 'aflw-players*' : 'other'; };
(async () => {
  const nw = walk(newDir); const od = new Set(walk(oldDir)); const res = { oldDir, newDir, newCount: nw.length, oldCount: od.size, equal: 0, different: [], missingInOld: [], missingInNew: [] };
  const nwSet = new Set(nw); for (const o of od) if (!nwSet.has(o)) res.missingInNew.push(o);
  for (const rel of nw) {
    if (!od.has(rel)) { res.missingInOld.push(rel); continue; }
    const a = await sharp(path.join(newDir, rel)).raw().toBuffer({ resolveWithObject: true });
    const b = await sharp(path.join(oldDir, rel)).raw().toBuffer({ resolveWithObject: true });
    if (a.info.width !== b.info.width || a.info.height !== b.info.height || a.info.channels !== b.info.channels) { res.different.push({ rel, family: family(rel), kind: 'size', newDim: `${a.info.width}x${a.info.height}`, oldDim: `${b.info.width}x${b.info.height}` }); continue; }
    if (Buffer.compare(a.data, b.data) === 0) { res.equal++; continue; }
    const w = a.info.width, ch = a.info.channels; let n = 0, x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
    for (let i = 0; i < a.data.length; i += ch) { let d = false; for (let k = 0; k < ch; k++) if (a.data[i + k] !== b.data[i + k]) { d = true; break; } if (d) { n++; const p = i / ch; const x = p % w, y = (p - x) / w; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } }
    res.different.push({ rel, family: family(rel), kind: 'pixels', dim: `${w}x${a.info.height}`, diffPixels: n, bbox: [x0, y0, x1, y1] });
  }
  const by = {}; for (const d of res.different) (by[d.family] = by[d.family] || []).push(d.rel); res.differentByFamily = Object.fromEntries(Object.entries(by).map(([k, v]) => [k, v.length]));
  const byPage = {}; for (const d of res.different) { const p = d.rel.startsWith('control/') ? 'control' : path.basename(d.rel).split('__')[0]; byPage[p] = (byPage[p] || 0) + 1; } res.differentByPage = byPage;
  fs.writeFileSync(outFile, JSON.stringify(res, null, 1));
  console.log(`new ${res.newCount} old ${res.oldCount} equal ${res.equal} different ${res.different.length} missingInOld ${res.missingInOld.length} missingInNew ${res.missingInNew.length}`); console.log('byFamily', JSON.stringify(res.differentByFamily)); console.log('byPage', JSON.stringify(byPage));
})().catch((e) => { console.error('FATAL', e); process.exit(1); });
