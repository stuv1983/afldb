// Lists sem-probe findings of the given kinds in full, one line per distinct place. usage: node sem-list.cjs <sem.json> <kind,kind,...>
'use strict';
const d = require(require('node:path').resolve(process.argv[2])); const want = process.argv[3].split(','); const seen = new Map();
for (const p of d.pages) { const put = (k, s) => { if (!want.some((w) => k.startsWith(w))) return; const q = `${k} | ${s}`; if (!seen.has(q)) seen.set(q, []); if (!seen.get(q).includes(p.r)) seen.get(q).push(p.r); }; for (const i of p.issues || []) put(i.k, `${i.at} ${i.d}`); for (const g of ['axeWcag', 'axeExperimental', 'axeAdvice']) for (const v of p[g] || []) for (const n of v.nodes) put(`${g}:${v.id}`, `${n.t} ${n.h} ${n.s}`); }
for (const [k, r] of seen) console.log(k.slice(0, 380), '=>', r.slice(0, 5).join(' '), r.length > 5 ? `(+${r.length - 5})` : '');
