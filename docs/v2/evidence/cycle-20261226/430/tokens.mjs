// AFLDB-ISSUE-430: the application's own token pages, through the proxy, on synthetic rows that seed.mjs made.
//   node tokens.mjs <proxy base url> <journeys.json>                  invite, sign-in, e-mailed beta link
//   node tokens.mjs <proxy base url> <journeys.json> down <command>   opens an invite, runs the command (stops the application), submits it
import { execSync } from 'node:child_process';
import { createHmac } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import http from 'node:http';
import { createRequire } from 'node:module';
const { chromium } = createRequire(`${process.cwd()}/package.json`)('@playwright/test');
const [, , BASE, STATE, MODE, COMMAND] = process.argv;
const state = JSON.parse(readFileSync(STATE, 'utf8'));
const save = () => writeFileSync(STATE, JSON.stringify(state), { mode: 0o600 });
let pass = 0, fail = 0;
const eq = (name, got, want) => { const ok = got === want; ok ? pass++ : fail++; console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${ok ? '' : `  got ${JSON.stringify(got)} want ${JSON.stringify(want)}`}`); };
const totp = (secret, step) => {
  const bits = [...secret].map((c) => 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'.indexOf(c).toString(2).padStart(5, '0')).join('');
  const key = Buffer.from(bits.match(/.{8}/g).map((b) => parseInt(b, 2)));
  const msg = Buffer.alloc(8); msg.writeBigUInt64BE(BigInt(step));
  const d = createHmac('sha1', key).update(msg).digest();
  return String((d.readUInt32BE(d[19] & 15) & 0x7fffffff) % 1e6).padStart(6, '0');
};
const step = () => Math.floor(Date.now() / 30000);
const browser = await chromium.launch();
const open = async () => {
  const ctx = await browser.newContext(); await ctx.addCookies([{ name: 'afldb_consent', value: 'declined', url: BASE }]);
  return { ctx, page: await ctx.newPage() };
};
const alert = (page, text) => page.waitForSelector(`p[role=alert]:has-text("${text}")`, { timeout: 20000 }).then(() => true, () => false);
const passwords = async (page, a, b) => { await page.fill('input[name=password]', a); await page.fill('input[name=confirmPassword]', b); await page.click('button:has-text("Continue")'); };
const raw = (path, headers) => new Promise((resolve, reject) => { const u = new URL(BASE); http.get({ host: u.hostname, port: u.port, path, headers }, (r) => { r.resume(); r.on('end', () => resolve(r.statusCode)); }).on('error', reject); });

const invite = state.invites[state.next % state.invites.length];
const link = state.links[state.next % state.links.length];
if (MODE === 'down') {
  const { page } = await open();
  await page.goto(`${BASE}/admin/invite/${invite.token}`);
  await page.fill('input[name=password]', state.password); await page.fill('input[name=confirmPassword]', state.password);
  execSync(COMMAND, { stdio: 'ignore' });
  const answer = page.waitForResponse((r) => r.request().method() === 'POST');
  await page.click('button:has-text("Continue")');
  eq('invite submitted while the application is down: refused by the proxy', [502, 503].includes((await answer).status()), true);
} else {
  state.next++; save();
  const { ctx, page } = await open();
  await page.goto(`${BASE}/admin/invite/${invite.token}`);
  eq('invite page opens', await page.textContent('h1'), 'Set up your admin account');
  await passwords(page, state.password, `${state.password}x`);
  eq('invite, mismatched password', await alert(page, 'Passwords did not match'), true);
  await passwords(page, state.password, state.password);
  const key = await page.locator('details code').textContent({ timeout: 20000 });
  state.secrets.push(key.trim()); save();
  await page.fill('input[name=totp]', '000000'); await page.click('button:has-text("Confirm")');
  eq('invite, wrong code', await alert(page, 'Incorrect or expired code'), true);
  while (Date.now() % 30000 > 20000) await page.waitForTimeout(500); // the sign-in below needs the next step, one ahead at most
  const used = step();
  await page.fill('input[name=totp]', totp(key.trim(), used)); await page.click('button:has-text("Confirm")');
  await page.waitForURL('**/admin/login', { timeout: 20000 });
  eq('invite, right code: goes to sign-in', new URL(page.url()).pathname, '/admin/login');
  const signIn = async (password, code) => { await page.fill('input[name=email]', invite.email); await page.fill('input[name=password]', password); await page.fill('input[name=totp]', code); await page.click('button[type=submit]'); };
  await signIn(`${state.password}x`, '000000');
  eq('sign-in, wrong password', await alert(page, 'Sign-in failed'), true);
  await signIn(state.password, totp(key.trim(), used + 1));
  await page.waitForURL((u) => u.pathname === '/admin', { timeout: 20000 });
  eq('sign-in, right password', new URL(page.url()).pathname, '/admin');
  await page.waitForTimeout(1000);
  await page.goto(`${BASE}/admin/invite/${invite.token}`);
  eq('used invite', await page.textContent('h1'), 'Invite not available');
  await page.click('a[href="/beta"], a[href="/"]', { timeout: 3000 }).catch(() => {}); await page.waitForTimeout(800);
  await ctx.close();

  const v = await open(); const from = '/seasons/2027/fixtures?club=richmond';
  await v.page.goto(`${BASE}/beta/verify?token=${link}&from=${encodeURIComponent(from)}`);
  await v.page.click('button:has-text("Sign in to the beta")');
  await v.page.waitForURL((u) => u.pathname.startsWith('/seasons/'), { timeout: 20000 });
  eq('e-mailed beta link: landing', v.page.url().replace(BASE, ''), from);
  await v.ctx.close();
  const w = await open();
  await w.page.goto(`${BASE}/beta/verify?token=${link}&from=${encodeURIComponent(from)}`);
  await w.page.click('button:has-text("Sign in to the beta")');
  await w.page.waitForURL((u) => u.pathname === '/beta', { timeout: 20000 });
  eq('used beta link: back to the gate', v && new URL(w.page.url()).pathname, '/beta');
  await w.ctx.close();

  // Odd spellings, and the data-request header that only the Pages Router's client sends.
  for (const path of [`/admin/invite/${invite.token}/`, `//admin/invite/${invite.token}`, `/admin/%69nvite/${invite.token}`, `/beta/verify/?token=${link}`, `/beta/verify?token=${link}`]) {
    for (const headers of [{}, { rsc: '1' }, { 'x-nextjs-data': '1' }]) { const code = await raw(path, headers); eq(`${path.split(/zqtoken/)[0]}… ${Object.keys(headers)[0] ?? 'plain'} (${code})`, code < 500, true); }
  }
}
await browser.close();
console.log(`TOTAL pass ${pass} fail ${fail}`);
process.exit(fail ? 1 : 0);
