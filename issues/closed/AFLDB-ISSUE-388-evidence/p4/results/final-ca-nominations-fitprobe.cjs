// Loopback-only probe (ISSUE-388 P4 V-CA-01): nominations region fit on the CA build, with and without the candidate CSS injected.
// Beta cookie as in the kit's probe-overflow.cjs (secret read from the workspace .env, never printed); consent declined.
const fs = require('node:fs'); const path = require('node:path'); const crypto = require('node:crypto');
const { createRequire } = require('node:module');
const [repo, cssFile] = process.argv.slice(2);
const { chromium } = createRequire(path.join(repo, 'package.json'))('@playwright/test');
const env = Object.fromEntries(fs.readFileSync(path.join(repo, '.env'), 'utf8').split('\n').map((l) => l.trim()).filter((l) => l && l[0] !== '#' && l.includes('='))
  .map((l) => { const i = l.indexOf('='); return [l.slice(0, i).trim(), l.slice(i + 1).trim().replace(/^["']|["']$/g, '')]; }));
const css = fs.readFileSync(cssFile, 'utf8');
const url = 'http://127.0.0.1:3895';
(async () => {
  const b = await chromium.launch();
  for (const w of [1440, 1280, 1024, 900]) for (const y of [2013, 2026]) for (const inject of [false, true]) {
    const ctx = await b.newContext({ viewport: { width: w, height: 900 }, extraHTTPHeaders: { 'x-afldb-run-tag': 'afldb-issue388-p4' } });
    const claim = Buffer.from(JSON.stringify({ v: 1, kind: 'beta', sub: 'probe', exp: Math.floor(Date.now() / 1000) + 3600, epoch: Number(env.AFLDB_BETA_EPOCH || 1) }));
    await ctx.addCookies([
      { name: 'afldb_beta', value: `${claim.toString('base64url')}.${crypto.createHmac('sha256', env.AFLDB_SESSION_SECRET).update(claim).digest().toString('base64url')}`, url },
      { name: 'afldb_consent', value: 'declined', url },
    ]);
    await ctx.route((u) => !u.href.startsWith(url + '/'), (r) => r.abort());
    const p = await ctx.newPage();
    await p.goto(`${url}/awards/rising-star/${y}`, { waitUntil: 'load' });
    if (inject) await p.addStyleTag({ content: css });
    const r = await p.evaluate(() => { const h = document.querySelector('[data-ds-table="nominations"]'); if (!h) return null; const t = h.querySelector('.ds-table-scroll') || h; return { client: t.clientWidth, scroll: t.scrollWidth }; });
    console.log(w, y, inject ? 'fix' : 'now', JSON.stringify(r), r && r.scroll <= r.client ? 'FITS' : 'OVERFLOW');
    await ctx.close();
  }
  await b.close();
})();
