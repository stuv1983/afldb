// AFLDB-ISSUE-430, cycle c1227: the two one-time links with JavaScript off and on, against a production-mode build. Synthetic rows only.
//   node noscript.mjs <label> <base url> [<base url> ...]        (under isolated-pg.ts run)
import { createHash, randomBytes } from 'node:crypto';
import { createRequire } from 'node:module';
const require = createRequire(`${process.cwd()}/package.json`);
const { chromium } = require('@playwright/test'), postgres = require('postgres');
const [, , LABEL, ...BASES] = process.argv;
if (process.env.AFLDB_V2_ISOLATED_PG !== '1') throw new Error('REFUSE: not under isolated-pg.ts run');
const sql = postgres(process.env.AFLDB_OWNER_DATABASE_URL ?? process.env.AFLDB_TEST_DATABASE_URL, { max: 1 });
const [{ id: by }] = await sql`INSERT INTO auth_users (email, role, disabled_at) VALUES (${`zqby-${randomBytes(4).toString('hex')}@example.invalid`}, 'super_admin', now()) RETURNING id`;
const browser = await chromium.launch();
let bad = 0;
const within = (ms, what, p) => { let t; return Promise.race([p, new Promise((_, no) => { t = setTimeout(() => no(new Error(`${what}: no answer in ${ms / 1000} s`)), ms); })]).finally(() => clearTimeout(t)); };
for (const base of BASES) for (const page of ['invite', 'verify']) for (const js of [false, true]) {
  const name = [LABEL, new URL(base).port, page, `scripts ${js ? 'on' : 'off'}`].join(' | ');
  await within(90000, 'case', (async () => {
  const token = randomBytes(24).toString('hex'), hash = createHash('sha256').update(token).digest('hex'), email = `zq-${token.slice(0, 8)}@example.invalid`;
  if (page === 'invite') await sql`INSERT INTO admin_invites (email, role, token_hash, invited_by, expires_at) VALUES (${email}, 'admin', ${hash}, ${by}, now() + interval '1 hour')`;
  else {
    await sql`INSERT INTO beta_allowed_emails (email) VALUES (${email})`;
    await sql`INSERT INTO beta_login_tokens (email, token_hash, expires_at) VALUES (${email}, ${hash}, now() + interval '30 minutes')`;
  }
  const ctx = await within(10000, 'context', browser.newContext({ javaScriptEnabled: js })); ctx.setDefaultTimeout(20000);
  const tab = await ctx.newPage(), seen = [];
  // The headers as sent. Not request.allHeaders(): it can wait for ever on a request the page gave up.
  const cdp = await ctx.newCDPSession(tab); cdp.on('Network.requestWillBeSentExtraInfo', (e) => seen.push(Object.fromEntries(Object.entries(e.headers).map(([k, v]) => [k.toLowerCase(), v]))));
  await cdp.send('Network.enable');
  const first = await tab.goto(base + (page === 'invite' ? `/admin/invite/${token}` : `/beta/verify?token=${token}`), { waitUntil: 'load' }); await tab.waitForTimeout(1500);
  if (page === 'invite') { await tab.fill('input[name=password]', `zqpass-${token}`); await tab.fill('input[name=confirmPassword]', `zqpass-${token}`); }
  const [post] = await Promise.all([tab.waitForResponse((r) => r.request().method() === 'POST', { timeout: 20000 }), tab.click('form button[type=submit]')]);
  await tab.waitForLoadState('load'); await tab.waitForTimeout(1500);
  const ran = page === 'invite'
    ? (await sql`SELECT pending_password_hash IS NOT NULL AS ok FROM admin_invites WHERE token_hash = ${hash}`)[0].ok
    : (await sql`SELECT used_at IS NOT NULL AS ok FROM beta_login_tokens WHERE token_hash = ${hash}`)[0].ok;
  const leaks = seen.filter((h) => h.referer?.includes(token)).length, sent = (await within(5000, 'POST headers', post.request().allHeaders())).origin;
  if (!ran || leaks) bad++;
  console.log([LABEL, new URL(base).port, page, `scripts ${js ? 'on' : 'off'}`, `header ${first.headers()['referrer-policy']}`, `POST ${post.status()}`,
    `Origin ${sent === 'null' ? 'null' : sent === base ? 'the site' : String(sent)}`, `action ${ran ? 'ran' : 'DID NOT RUN'}`, `${leaks} of ${seen.length} requests with the token in Referer`].join(' | '));
  })()).catch((e) => { bad++; console.log(`${name} | FAILED: ${String(e.message).split('\n')[0].replaceAll(/[0-9a-f]{48}/g, 'TOKEN')}`); });
}
await within(10000, 'close', Promise.all([browser.close(), sql.end({ timeout: 5 })])).catch(() => {});
console.log(`TOTAL ${BASES.length * 4} cases, ${bad} not as wanted`);
process.exit(bad ? 1 : 0);
