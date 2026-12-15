const fs = require('fs'); const D = process.argv[2]; const n = process.argv[3];
for (const s of ['norm', 'html']) {
  const c = fs.readFileSync(`${D}/${s}/cand/${n}.html`, 'utf8'), b = fs.readFileSync(`${D}/${s}/base/${n}.html`, 'utf8');
  let i = 0; while (i < c.length && c[i] === b[i]) i++;
  const cnt = (x) => (x.match(/<script/g) || []).length;
  const fl = (x) => [...x.matchAll(/self\.__next_f\.push\(\[1,"((?:[^"\\]|\\.)*)"\]\)/g)].map((m) => m[1]);
  const fc = fl(c), fb = fl(b);
  console.log(`${s}: bytes cand ${c.length} base ${b.length}; first diff at ${i}; <script cand ${cnt(c)} base ${cnt(b)}; flight segments cand ${fc.length} base ${fb.length}; flight chars cand ${fc.join('').length} base ${fb.join('').length}; flight joined equal ${fc.join('') === fb.join('')}`);
  if (s === 'norm' && c !== b) { console.log('CAND:', JSON.stringify(c.slice(Math.max(0, i - 120), i + 200))); console.log('BASE:', JSON.stringify(b.slice(Math.max(0, i - 120), i + 200))); }
}
