// usage: node walksum.cjs <tag> [engines]: steps / covered / partChrome / partClip / centreOff per walk kind
const tag = process.argv[2]; const engines = (process.argv[3] || 'chromium,firefox').split(',');
for (const f of ['w', 'wn', 'wn6', 'wn5']) for (const e of engines) {
  let d; try { d = require(require("path").resolve("res", `${tag}-${f}-${e}.json`)); } catch { continue; }
  const r = d.rows; const c = (k) => r.filter((x) => x[k]).length;
  const cov = r.filter((x) => x.covered && !x.inChrome); const by = {};
  for (const x of cov) { const k = `${(x.text || '').slice(0, 20)}|${x.route}`; by[k] = (by[k] || 0) + 1; }
  console.log(`${tag} ${f} ${e}: steps ${r.length} covered ${c('covered')} partChrome ${c('partChrome')} partClip ${c('partClip')} centreOff ${r.filter((x) => x.centre === 'offscreen' && !x.inChrome).length} errors ${d.errors.length} ${JSON.stringify(Object.entries(by).slice(0, 4))}`);
}
