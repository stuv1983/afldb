'use strict';
// ISSUE-388 P6 final (19 Dec 2026), check C: anonymous preview isolation on one loopback build (four workers).
// Forged afldb_design_preview and __prerender_bypass / __next_preview_data cookies WITHOUT a session must give the build's own answer, identical to
// the cookieless one and cacheable. GET only; no server action is called. Usage: node final-isolation.cjs <kit> <repo> <port> <expectDesign> <out.json>
const fs = require('node:fs'); const path = require('node:path'); const crypto = require('node:crypto');
const [kit, repo, port, expect, outFile] = process.argv.slice(2);
const { makeTarget, readEnv, betaCookie } = require(path.join(kit, 'lib-telemetry.cjs'));
const env = readEnv(path.join(repo, '.env'));
const beta = `afldb_beta=${betaCookie(env, 3600)}; afldb_consent=declined`;
const target = makeTarget({ cls: 'loopback', base: `http://127.0.0.1:${port}`, build: `iso-${expect}`, tool: 'final-isolation', telemetryDir: process.env.AFLDB_P5_TELEMETRY_DIR });
const forged = crypto.randomBytes(16).toString('hex');
const variants = [
  ['none', ''],
  ['preview=footy-record', 'afldb_design_preview=footy-record'],
  ['preview=stats-desk', 'afldb_design_preview=stats-desk'],
  ['preview=club-archive', 'afldb_design_preview=club-archive'],
  ['prerender_bypass', `__prerender_bypass=${forged}`],
  ['bypass+preview_data', `__prerender_bypass=${forged}; __next_preview_data=${forged}${forged}`],
  ['preview+bypass', `afldb_design_preview=${expect === 'classic' ? 'stats-desk' : 'footy-record'}; __prerender_bypass=${forged}`],
];
const paths = ['/seasons/1964', '/clubs/fitzroy', '/brownlow/2003', '/matches/16726', '/'];
const KEEP = ['x-nextjs-cache', 'cache-control', 'x-afldb-worker', 'vary', 'set-cookie', 'x-nextjs-prerender', 'x-nextjs-stale-time', 'etag'];
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
(async () => {
  const rep = { expect, port: Number(port), roundsPerVariant: 8, paths: [], pass: true, problems: [] };
  for (const p of paths) {
    const rec = { path: p, variants: [] };
    for (const [name, cookie] of variants) {
      const rs = [];
      for (let i = 0; i < 8; i++) {
        const r = await target.get(p, { cookie: cookie ? `${beta}; ${cookie}` : beta });
        const body = r.body.toString('utf8');
        rs.push({ status: r.status, cache: r.headers['x-nextjs-cache'] || null, worker: r.headers['x-afldb-worker'] || null, cc: r.headers['cache-control'] || null, setCookie: r.headers['set-cookie'] || null,
          sha: sha(r.body), banner: /data-preview-banner/.test(body), designs: [...new Set([...body.matchAll(/data-site-design="([^"]*)"/g)].map((m) => m[1]))], dsPage: /data-ds-page="/.test(body) });
      }
      const u = (f) => [...new Set(rs.map(f).map((x) => JSON.stringify(x)))].map((x) => JSON.parse(x));
      rec.variants.push({ variant: name, cookie: cookie ? cookie.replace(forged, '<forged>').replace(forged + forged, '<forged2>') : '', statuses: u((r) => r.status), cache: rs.reduce((m, r) => { m[r.cache] = (m[r.cache] || 0) + 1; return m; }, {}), workers: [...new Set(rs.map((r) => r.worker))].sort(),
        cacheControl: u((r) => r.cc), setCookie: u((r) => r.setCookie), bodySha: u((r) => r.sha), banner: u((r) => r.banner), designs: u((r) => r.designs), dsPage: u((r) => r.dsPage) });
    }
    const base = rec.variants[0];
    for (const v of rec.variants) {
      const bad = [];
      if (v.banner.length !== 1 || v.banner[0] !== false) bad.push('banner present');
      if (v.designs.length !== 1 || JSON.stringify(v.designs[0]) !== JSON.stringify(expect === "classic" ? [] : [expect])) bad.push(`designs ${JSON.stringify(v.designs)}`);   // Classic renders no data-site-design attribute
      if (v.dsPage.length !== 1 || v.dsPage[0] !== (expect !== 'classic')) bad.push('data-ds-page mismatch');
      if (JSON.stringify(v.statuses) !== JSON.stringify(base.statuses)) bad.push('status differs from cookieless');
      if (JSON.stringify(v.bodySha) !== JSON.stringify(base.bodySha) || v.bodySha.length !== 1) bad.push('body differs from cookieless (or varies)');
      if (JSON.stringify(v.cacheControl) !== JSON.stringify(base.cacheControl)) bad.push('cache-control differs from cookieless');
      const CLEAR = ["__prerender_bypass=; Path=/; Expires=Thu, 01 Jan 1970 00:00:00 GMT; HttpOnly; Secure; SameSite=None", "__next_preview_data=; Path=/; Expires=Thu, 01 Jan 1970 00:00:00 GMT; HttpOnly; Secure; SameSite=None"];
      const sc = v.setCookie.length === 1 ? v.setCookie[0] : "varies";
      v.clearsPreviewCookies = JSON.stringify(sc) === JSON.stringify(CLEAR);   // the framework answers an unverifiable bypass cookie by expiring the two preview-mode cookies
      if (!(sc === null || (v.clearsPreviewCookies && /prerender_bypass/.test(v.cookie)))) bad.push(`set-cookie ${JSON.stringify(sc)}`);
      const nonHit = Object.keys(v.cache).filter((k) => k !== 'HIT' && k !== 'STALE');
      v.cacheable = nonHit.length === 0 || (nonHit.length === 1 && v.cache.HIT >= 7);   // at most the first request of a cold path is a MISS
      if (!v.cacheable) bad.push(`cache ${JSON.stringify(v.cache)}`);
      v.problems = bad; if (bad.length) { rep.pass = false; rep.problems.push(`${p} [${v.variant}]: ${bad.join('; ')}`); }
    }
    rep.paths.push(rec);
    console.log(`${p.padEnd(18)} ${rec.variants.map((v) => `${v.variant}:${v.problems.length ? 'FAIL' : 'ok'}(${Object.entries(v.cache).map(([k, n]) => `${k}${n}`).join('/')})`).join(' ')}`);
  }
  fs.writeFileSync(outFile, JSON.stringify(rep, null, 1));
  console.log(`ISOLATION ${expect}: ${rep.pass ? 'PASS' : 'FAIL'}${rep.problems.length ? `\n  ${rep.problems.join('\n  ')}` : ''}`);
  process.exit(rep.pass ? 0 : 1);
})().catch((e) => { console.error(`FAILED ${e.message}`); process.exit(2); });
