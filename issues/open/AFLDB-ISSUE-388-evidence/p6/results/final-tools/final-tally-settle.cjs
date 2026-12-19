const fs = require('fs');
for (const f of process.argv.slice(2)) { let j; try { j = JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { console.log(f, 'missing'); continue; }
  const s = (g) => j.rows.reduce((n, x) => n + g(x), 0);
  console.log(require('path').basename(f), 'regions', j.rows.length, 'focus tests', s((x) => x.tested), 'fails', s((x) => x.fails), '| Tab in-region', s((x) => x.tab.inRegion), 'fails', s((x) => x.tab.fails), '| Shift+Tab in-region', s((x) => x.stab.inRegion), 'fails', s((x) => x.stab.fails), '| console', j.console.length, 'errors', j.errors.length); }
