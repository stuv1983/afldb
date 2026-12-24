// ISSUE-411 D-411-5 (Stream F, cycle c24): census of raw AFL API season feeds (public provider data), read-only.
// Usage: node feed-census.cjs <dir containing <label>/00-season-matches.json> [...more dirs]
// Prints, per snapshot set: status value counts, every nested key path seen (with counts), any key path or string
// value mentioning a lifecycle word, and how many provider ids change utcStartTime / venue / round across snapshots.
const fs = require('fs');
const path = require('path');
const WORD = /(postpon|resched|cancel|abandon|original|previous|delay|flex)/i;
for (const root of process.argv.slice(2)) {
  const labels = fs.readdirSync(root).filter((d) => fs.existsSync(path.join(root, d, '00-season-matches.json'))).sort();
  const statusAll = {}; const statusLatest = {}; const keyPaths = {}; const wordHits = {};
  const byId = new Map();
  let records = 0;
  const walk = (v, p) => {
    if (Array.isArray(v)) { for (const x of v) walk(x, p + '[]'); return; }
    if (v !== null && typeof v === 'object') {
      for (const [k, x] of Object.entries(v)) {
        const kp = p + '.' + k;
        keyPaths[kp] = (keyPaths[kp] ?? 0) + 1;
        if (WORD.test(k)) wordHits['key ' + kp] = (wordHits['key ' + kp] ?? 0) + 1;
        walk(x, kp);
      }
      return;
    }
    if (typeof v === 'string' && WORD.test(v)) wordHits['value at ' + p] = (wordHits['value at ' + p] ?? 0) + 1;
  };
  labels.forEach((label, i) => {
    const feed = JSON.parse(fs.readFileSync(path.join(root, label, '00-season-matches.json'), 'utf8'));
    const matches = Array.isArray(feed.matches) ? feed.matches : [];
    for (const m of matches) {
      records += 1;
      statusAll[m.status] = (statusAll[m.status] ?? 0) + 1;
      if (i === labels.length - 1) statusLatest[m.status] = (statusLatest[m.status] ?? 0) + 1;
      walk(m, 'match');
      const id = m.providerId;
      const facts = { t: m.utcStartTime ?? null, v: m.venue?.providerId ?? null, r: m.round?.roundNumber ?? null };
      const seen = byId.get(id) ?? { t: new Set(), v: new Set(), r: new Set(), s: new Set() };
      seen.t.add(facts.t); seen.v.add(facts.v); seen.r.add(facts.r); seen.s.add(m.status);
      byId.set(id, seen);
    }
  });
  const changed = (k) => [...byId.values()].filter((s) => s[k].size > 1).length;
  console.log(JSON.stringify({
    root, snapshots: labels.length, first: labels[0] ?? null, last: labels.at(-1) ?? null, records,
    providerIds: byId.size, statusAllSnapshots: statusAll, statusLatestSnapshot: statusLatest,
    idsWhoseUtcStartTimeChanged: changed('t'), idsWhoseVenueChanged: changed('v'), idsWhoseRoundChanged: changed('r'),
    idsWithMoreThanOneStatus: changed('s'),
    lifecycleWordHits: wordHits,
    keyPaths,
  }, null, 1));
}
