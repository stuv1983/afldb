// usage: node axe-summ.cjs <dir>...: per run, results, WCAG A/AA violations, best-practice ids, incomplete, designs seen
const fs = require('fs'); const path = require('path');
for (const dir of process.argv.slice(2)) {
  let n = 0; let w = 0; const bp = {}; let inc = 0; const designs = {};
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.json'))) {
    const j = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')); n++;
    w += (j.wcag || []).length; inc += (j.incomplete || []).length; designs[j.design] = (designs[j.design] || 0) + 1;
    for (const x of j.bestPractice || []) { const k = `${x.id || x}/${x.impact || ''}`; bp[k] = (bp[k] || 0) + 1; }
  }
  console.log(`${path.basename(dir)}: results ${n}, WCAG A/AA violations ${w}, best practice ${JSON.stringify(bp)}, incomplete ${inc}, designs ${JSON.stringify(designs)}`);
}
