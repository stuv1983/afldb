// Stream A: summarise the a11y spec evidence JSON. usage: node axe-summ.cjs <dir>... [--targets]
// Prints violations by impact per design x project x route x theme, then per rule with node counts and sample targets.
'use strict';
const fs = require('node:fs'); const path = require('node:path');
const dirs = process.argv.slice(2).filter((a) => !a.startsWith('--')); const showTargets = process.argv.includes('--targets');
const IMP = ['critical', 'serious', 'moderate', 'minor'];
for (const dir of dirs) {
  const recs = fs.readdirSync(dir).filter((f) => f.endsWith('.json')).map((f) => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')));
  if (!recs.length) { console.log(`\n## ${dir}: no records`); continue; }
  console.log(`\n## ${path.basename(dir)}: ${recs.length} pages (axe ${recs[0].axe}; design ${[...new Set(recs.map((r) => r.design))].join(',')})`);
  console.log('| project | route | theme | WCAG critical | serious | moderate | minor | best-practice (rules) |');
  console.log('|---|---|---|---|---|---|---|---|');
  recs.sort((a, b) => `${a.project}${a.route}${a.theme}`.localeCompare(`${b.project}${b.route}${b.theme}`));
  const rules = {};
  for (const r of recs) {
    const c = Object.fromEntries(IMP.map((i) => [i, r.wcag.filter((v) => v.impact === i).map((v) => `${v.id}(${v.nodes})`)]));
    console.log(`| ${r.project} | ${r.route} | ${r.theme} | ${c.critical.join(' ') || 0} | ${c.serious.join(' ') || 0} | ${c.moderate.join(' ') || 0} | ${c.minor.join(' ') || 0} | ${r.bestPractice.map((v) => `${v.id}(${v.nodes})`).join(' ') || 0} |`);
    for (const v of [...r.wcag.map((x) => ({ ...x, kind: 'WCAG' })), ...r.bestPractice.map((x) => ({ ...x, kind: 'best-practice' }))]) {
      const k = `${v.kind} ${v.impact} ${v.id}`;
      rules[k] = rules[k] || { pages: 0, nodes: 0, help: v.help, wcag: v.wcag, targets: new Set(), reasons: new Set() };
      (v.reasons || [v.sample]).forEach((x) => rules[k].reasons.add(x));
      rules[k].pages += 1; rules[k].nodes += v.nodes; v.targets.forEach((t) => rules[k].targets.add(`${r.route}: ${t}`));
    }
  }
  console.log('\n| kind | impact | rule | pages | nodes | WCAG | help |');
  console.log('|---|---|---|---|---|---|---|');
  for (const [k, v] of Object.entries(rules).sort()) {
    const [kind, impact, id] = k.split(' ');
    console.log(`| ${kind} | ${impact} | ${id} | ${v.pages} | ${v.nodes} | ${v.wcag.join(' ')} | ${v.help} |`);
    if (showTargets) { [...v.reasons].slice(0, 15).forEach((x) => console.log(`    reason: ${x}`)); [...v.targets].slice(0, 12).forEach((t) => console.log(`    ${t}`)); }
  }
}
