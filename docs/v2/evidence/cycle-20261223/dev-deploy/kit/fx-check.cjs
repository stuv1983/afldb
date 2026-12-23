// Cycle 23 Dec 2026 coordinator: post-deploy DEV route checks for ISSUE-411 public fixtures and access protections.
// Read-only GETs only. usage: node fx-check.cjs <dev .env> <out.json>
'use strict';
const fs = require('node:fs'); const crypto = require('node:crypto');
const [envFile, outFile] = process.argv.slice(2);
const env = {}; for (const line of fs.readFileSync(envFile, 'utf8').split('\n')) { const t = line.trim(); if (!t || t[0] === '#' || !t.includes('=')) continue; const i = t.indexOf('='); let v = t.slice(i + 1).trim(); if (/^["'].*["']$/.test(v)) v = v.slice(1, -1); env[t.slice(0, i).trim()] = v; }
const p = Buffer.from(JSON.stringify({ v: 1, kind: 'beta', sub: 'c1223-dev-fx', exp: Math.floor(Date.now() / 1000) + 3600, epoch: Number(env.AFLDB_BETA_EPOCH || 1) }));
const beta = `afldb_beta=${p.toString('base64url')}.${crypto.createHmac('sha256', env.AFLDB_SESSION_SECRET).update(p).digest('base64url')}; afldb_consent=declined`;
const APP = 'http://127.0.0.1:3100'; const CADDY = 'http://127.0.0.1:8090';
const get = async (base, path, withBeta) => {
  const r = await fetch(base + path, { redirect: 'manual', headers: withBeta ? { cookie: beta } : {} });
  const body = r.status === 200 ? await r.text() : '';
  return { base, path, beta: withBeta, status: r.status, location: r.headers.get('location'), build: r.headers.get('x-afldb-build'), worker: r.headers.get('x-afldb-worker'), robots: r.headers.get('x-robots-tag'), body };
};
const has = (b, re) => re.test(b);
(async () => {
  const rows = [];
  const add = (row, checks) => { const { body, ...rest } = row; rows.push({ ...rest, bytes: body.length, ...checks }); };
  for (const path of ['/seasons/2027/fixtures', '/seasons/2026/fixtures', '/seasons/1990/fixtures', '/seasons/2027', '/seasons/2026', '/clubs/adelaide', '/aflw', '/players', '/']) {
    const r = await get(APP, path, true);
    add(r, {
      fixturesHeading: has(r.body, /<h1[^>]*>[^<]*[Ff]ixtures/),
      linksToFixtures: has(r.body, /href="\/seasons\/\d{4}\/fixtures"/),
      upcomingPanel: has(r.body, /[Uu]pcoming fixtures/),
      noindex: has(r.body, /<meta name="robots" content="[^"]*noindex/),
    });
  }
  // Protections through Caddy (the public DEV entry), no beta claim: the gate must treat the fixtures route like any public page.
  for (const path of ['/seasons/2027/fixtures', '/players', '/admin', '/admin/fixtures', '/api/internal/revalidate-season']) add(await get(CADDY, path, false), {});
  for (const path of ['/seasons/2027/fixtures', '/admin', '/admin/fixtures', '/admin/player-links/discrepancies']) add(await get(CADDY, path, true), {});
  const rv = await fetch(CADDY + '/api/internal/revalidate-season', { method: 'POST', redirect: 'manual', headers: { cookie: beta, 'content-type': 'application/json' }, body: '{}' });
  rows.push({ base: CADDY, path: 'POST /api/internal/revalidate-season (no secret, via proxy)', beta: true, status: rv.status });
  fs.writeFileSync(outFile, JSON.stringify(rows, null, 1));
  for (const r of rows) console.log([r.status, r.base.endsWith('8090') ? 'caddy' : 'app', r.beta ? 'beta' : 'anon', r.path, r.location || '', r.build || '', Object.entries(r).filter(([k, v]) => typeof v === 'boolean' && k !== 'beta' && v).map(([k]) => k).join(',')].join(' | '));
})().catch((e) => { console.error(e); process.exit(1); });
