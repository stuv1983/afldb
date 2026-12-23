// Stream A: summarise a-probe.cjs results. usage: node a-summ.cjs <result.json>... [--detail]
// Prints, per file: totals per width x direction, and (with --detail) every content step partly under chrome or clipped.
'use strict';
const fs = require('node:fs');
const files = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const detail = process.argv.includes('--detail');
for (const f of files) {
  const r = JSON.parse(fs.readFileSync(f, 'utf8'));
  const designs = [...new Set(r.summary.map((s) => s.design))].join(',');
  console.log(`\n## ${r.label} (${r.engine} ${r.version}; design ${designs}; theme ${r.theme}; consent ${r.consent}; errors ${r.errors.length})`);
  const keys = [...new Set(r.summary.map((s) => `${s.width} ${s.dir}`))];
  console.log('| width dir | steps | wholly covered | partly under chrome | table cell clipped by its region | other control clipped by its scroller | centre off-screen |');
  console.log('|---|---|---|---|---|---|---|');
  const tot = { steps: 0, covered: 0, partChrome: 0, partClip: 0, partClipOther: 0, centreOff: 0 };
  for (const k of keys) {
    const rs = r.summary.filter((s) => `${s.width} ${s.dir}` === k);
    const t = (n) => rs.reduce((a, s) => a + (s[n] || 0), 0);
    for (const n of Object.keys(tot)) tot[n] += t(n);
    console.log(`| ${k} | ${t('steps')} | ${t('covered')} | ${t('partChrome')} | ${t('partClip')} | ${t('partClipOther')} | ${t('centreOff')} |`);
  }
  console.log(`| **all** | ${tot.steps} | ${tot.covered} | ${tot.partChrome} | ${tot.partClip} | ${tot.partClipOther} | ${tot.centreOff} |`);
  for (const e of r.errors) console.log(`ERROR ${e.route} ${e.width} ${e.dir}: ${e.error}`);
  if (detail) {
    for (const row of r.rows.filter((x) => !x.inChrome && (x.partChrome || x.partClip || x.covered))) {
      const by = Object.entries({ ...row.by, ...row.ringBy }).map(([n, c]) => `${n}:${c}`).join(' ');
      console.log(`  ${row.route} ${row.width} ${row.dir} k${row.step} ${row.tag} "${row.text}" top ${row.top} bottom ${row.bottom} left ${row.left} right ${row.right} vis ${row.vis} chrome ${row.chrome} ring ${row.ringChrome} clip ${row.clip} centre ${row.centre} region ${row.regionName}${row.inCell ? ' cell' : ''} [${by}]`);
    }
  }
}
