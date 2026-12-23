// Stream O: route-by-route comparison of two admin-mode probe results (before, after), same engine.
// Prints per width the totals and every route/direction whose counts differ.
const path = require('path');
const [a, b] = process.argv.slice(2).map((f) => require(path.resolve(f)));
const k = (x) => (x ? [x.steps, x.full, x.partial, x.centreCovered, x.offCentre || 0, x.railOff || 0, x.railClip || 0, x.ringB || 0] : null);
const names = ['steps', 'full', 'partial', 'centreCov', 'offCentre', 'railOff', 'railClip', 'ringB'];
const tot = {};
for (const rb of b.rows) {
  const ra = a.rows.find((r) => r.w === rb.w && r.route === rb.route);
  for (const d of ['fwd', 'rev']) {
    const va = ra && k(ra[d]); const vb = k(rb[d]);
    const t = (tot[rb.w] = tot[rb.w] || { a: names.map(() => 0), b: names.map(() => 0), diff: [] });
    if (va) va.forEach((v, i) => { t.a[i] += v; }); vb.forEach((v, i) => { t.b[i] += v; });
    if (!va || va.some((v, i) => i > 0 && v !== vb[i])) t.diff.push(`${rb.route} ${d}: ${names.map((n, i) => `${n} ${va ? va[i] : '?'}->${vb[i]}`).filter((s, i) => i === 0 || !va || va[i] !== vb[i]).join(', ')}`);
  }
}
console.log(`${a.label} (${a.engine} ${a.version}) -> ${b.label} (${b.engine} ${b.version})`);
for (const [w, t] of Object.entries(tot)) {
  console.log(` ${w}: ${names.map((n, i) => `${n} ${t.a[i]}->${t.b[i]}`).join(' | ')}`);
  for (const d of t.diff) console.log(`    ${d}`);
}
