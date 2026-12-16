'use strict';
// S7 (brief 118) ad hoc: group the FAIL probe-cells of sweep json files by design, probe and reason text. Usage: node s7-adhoc-fail-groups.cjs <sweep-dir> <d> [d...]
const fs = require('node:fs'); const path = require('node:path');
const dir = process.argv[2];
for (const d of process.argv.slice(3)) {
  const j = JSON.parse(fs.readFileSync(path.join(dir, `sweep-${d}`, `sweep-${d}.json`), 'utf8'));
  const g = new Map();
  for (const r of j.results) for (const p of ['load', 'overflow', 'frame', 'focus', 'placeholder', 'pinned', 'hydration']) {
    if (!r[p] || r[p].verdict !== 'FAIL') continue;
    for (const why of (r[p].reasons && r[p].reasons.length ? r[p].reasons : ['(no reason)'])) {
      const k = `${p}: ${String(why).replace(/\d+(\.\d+)?/g, '#').slice(0, 140)}`;
      const e = g.get(k) || { n: 0, routes: new Set(), widths: new Set() }; e.n += 1; e.routes.add(r.route); e.widths.add(r.width); g.set(k, e);
    }
  }
  console.log(`== ${d}`);
  for (const [k, e] of [...g.entries()].sort((a, b) => b[1].n - a[1].n)) console.log(`${e.n}\t${k}\troutes=${[...e.routes].slice(0, 8).join(',')}${e.routes.size > 8 ? '+' + (e.routes.size - 8) : ''}\twidths=${[...e.widths].sort((a, b) => a - b).join(',')}`);
}
