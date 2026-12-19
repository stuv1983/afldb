const fs = require('fs'); const [O] = process.argv.slice(2);
const D = [['fr', 'footy-record'], ['sd', 'stats-desk'], ['ca', 'club-archive']];
for (const [s, long] of D) {
  console.log('== tab-order', long);
  for (const w of [1440, 834, 390]) {
    const f = `${O}/pw-live-p6-${s}/p6-checks.${long}.${w}.json`; if (!fs.existsSync(f)) { console.log(w, 'no file'); continue; }
    const j = JSON.parse(fs.readFileSync(f, 'utf8'));
    for (const [k, v] of Object.entries(j['tab-order'] || {})) console.log(' ', k, JSON.stringify({ navLinksVisible: v.navLinksVisible, navForm: v.navForm, stops: v.stops, expectedControls: v.expectedControls, expectedRegions: v.expectedRegions, withoutRing: (v.withoutRing || []).length, navFormsSeen: v.navFormsSeen }));
  }
}
const apos = ['/aflw/players', '/aflw/players?club=mel&games_min=50', '/aflw/players?games_min=100&games_max=10', '/aflw/matches/2025-GF-kan-brl', '/aflw/matches/7-1-gee-ric', '/aflw/matches/2017-6-col-gws', '/aflw/clubs/mel', '/aflw/seasons/2026'];
const j = JSON.parse(fs.readFileSync(`${O}/pw-live-p6-fr/p6-checks.footy-record.1440.json`, 'utf8'));
console.log('== FR e5 (1440 light), routes of F-S4a-01');
const keys = Object.keys(j.e5);
console.log('e5 routes', keys.length);
for (const r of apos) { const e = j.e5[r]; console.log(' ', r, e === undefined ? 'MISSING' : JSON.stringify(e).slice(0, 260)); }
const bad = keys.filter((k) => { const e = j.e5[k]; return e && (e.ok === false || (e.problems && e.problems.length) || (e.failures && e.failures.length)); });
console.log('e5 routes with problems:', bad.length, bad.slice(0, 5));
