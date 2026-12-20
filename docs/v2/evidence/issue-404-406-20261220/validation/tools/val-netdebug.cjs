// W-VAL: why does /search?q= never reach networkidle in Chromium? usage: node val-netdebug.cjs <repo> <port> <engine> <path>
'use strict';
const path = require('node:path'); const { createRequire } = require('node:module');
const [repo, port, engine, p] = process.argv.slice(2);
if (!/^389\d$/.test(port)) process.exit(4);
const pw = createRequire(path.join(repo, 'package.json'))('@playwright/test');
(async () => {
  const b = await pw[engine].launch(); const ctx = await b.newContext({ viewport: { width: 1440, height: 800 } });
  await ctx.addCookies([{ name: 'afldb_consent', value: 'declined', url: `http://127.0.0.1:${port}` }]);
  const page = await ctx.newPage(); const open = new Map(); const log = [];
  const t0 = Date.now(); const ts = () => ((Date.now() - t0) / 1000).toFixed(1);
  page.on('request', (r) => { open.set(r, ts()); log.push(`${ts()}s REQ ${r.method()} ${r.url().replace(/^http:\/\/127.0.0.1:\d+/, '').slice(0, 110)} [${r.resourceType()}]`); });
  page.on('requestfinished', (r) => { open.delete(r); log.push(`${ts()}s FIN ${r.url().replace(/^http:\/\/127.0.0.1:\d+/, '').slice(0, 90)}`); });
  page.on('response', (r) => { if (/scope=aflw/.test(r.url())) log.push(`${ts()}s RESP ${r.status()} ${r.url().slice(-60)} ${JSON.stringify(r.headers()['content-type'])}`); });
  page.on('requestfailed', (r) => { open.delete(r); log.push(`${ts()}s FAIL ${r.url().replace(/^http:\/\/127.0.0.1:\d+/, '').slice(0, 90)} ${r.failure() && r.failure().errorText}`); });
  const resp = await page.goto(`http://127.0.0.1:${port}${p}`, { waitUntil: 'load', timeout: 60000 }).catch((e) => ({ status: () => 'ERR ' + String(e).slice(0, 80) }));
  console.log(engine, 'status', resp.status(), 'at', ts());
  await page.waitForTimeout(Number(process.env.WAITMS || 8000));
  console.log('still open after wait:', [...open.entries()].map(([r, t]) => `${t}s ${r.method()} ${r.url().replace(/^http:\/\/127.0.0.1:\d+/, '').slice(0, 110)}`));
  console.log(log.filter((l) => !/_next\/static/.test(l)).slice(0, 30).join('\n'));
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
