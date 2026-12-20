// usage: node pngdiff.cjs <repo> <dir> : compares base-<design>-X.png with cand-<design>-X.png, prints diff pixel count and bbox for the differing pairs
const fs = require('node:fs'); const path = require('node:path'); const { createRequire } = require('node:module');
const [repo, dir] = process.argv.slice(2); const { PNG } = createRequire(path.join(repo, 'package.json'))('pngjs');
const files = fs.readdirSync(dir).filter((f) => f.startsWith('base-')); let same = 0; let diff = 0; const rows = [];
for (const f of files) { const c = path.join(dir, f.replace(/^base-/, 'cand-')); if (!fs.existsSync(c)) continue;
  const a = fs.readFileSync(path.join(dir, f)); const b = fs.readFileSync(c); if (a.equals(b)) { same += 1; continue; }
  const A = PNG.sync.read(a); const B = PNG.sync.read(b); if (A.width !== B.width || A.height !== B.height) { rows.push(`${f}: SIZE ${A.width}x${A.height} vs ${B.width}x${B.height}`); diff += 1; continue; }
  let n = 0; let x0 = 1e9; let y0 = 1e9; let x1 = -1; let y1 = -1;
  for (let y = 0; y < A.height; y += 1) for (let x = 0; x < A.width; x += 1) { const i = (y * A.width + x) * 4; if (A.data[i] !== B.data[i] || A.data[i + 1] !== B.data[i + 1] || A.data[i + 2] !== B.data[i + 2]) { n += 1; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } }
  diff += 1; rows.push(`${f.replace(/^base-/, '')}: ${n} px differ, bbox x ${x0}-${x1} y ${y0}-${y1} of ${A.width}x${A.height}`); }
console.log(`pairs identical ${same}, different ${diff}`); for (const r of rows) console.log('  ' + r);
