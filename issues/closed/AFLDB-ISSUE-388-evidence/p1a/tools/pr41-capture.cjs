'use strict';
// ISSUE-388 P1a PR #41 review, finding 1: visual evidence of /admin/settings "Site design" on an INSECURE origin
// (plain HTTP to a non-loopback name, dev-insecure.invalid mapped to 127.0.0.1 by Chromium's host resolver), at
// 1440x900 and 390x844 light; one localhost capture (secure context) showing the section unchanged; and a DOM
// comparison of /admin/settings through localhost between this build and the kept P1a candidate build.
// Every request to any host other than the one under test is aborted (counted). Secrets come from 0600 files
// named in the environment and are never printed. Staff HTML stays in <out> (0600), never in the evidence folder.
// Usage: node capture.cjs <repo> <fixPort> <oldPort> <out> <fixBuildIdFile> <oldBuildIdFile>
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { createRequire } = require('node:module');

const [repo, PF, PO, out, fixBuildIdFile, oldBuildIdFile] = process.argv.slice(2);
const req = createRequire(path.join(repo, 'package.json'));
const { chromium } = req('@playwright/test');
const { normaliseHtml } = require(path.join(repo, 'issues/open/AFLDB-ISSUE-388-evidence/baseline/tools/normalise-html.cjs'));
const read = (envName) => fs.readFileSync(process.env[envName], 'utf8').trim();
const EMAIL = read('AFLDB_CAP_EMAIL_FILE');
const PASSWORD = read('AFLDB_CAP_PASSWORD_FILE');
const TOTP = read('AFLDB_CAP_TOTP_FILE');
const INSECURE = 'dev-insecure.invalid';
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
fs.mkdirSync(out, { recursive: true, mode: 0o700 });

function base32Decode(input) {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  let bits = 0; let value = 0; const bytes = [];
  for (const ch of input.toUpperCase().replace(/[^A-Z2-7]/g, '')) {
    value = (value << 5) | alphabet.indexOf(ch); bits += 5;
    if (bits >= 8) { bytes.push((value >>> (bits - 8)) & 0xff); bits -= 8; }
  }
  return Buffer.from(bytes);
}
function totpCode(secret) {
  const step = Math.floor(Date.now() / 1000 / 30);
  const counter = Buffer.alloc(8); counter.writeBigUInt64BE(BigInt(step));
  const d = crypto.createHmac('sha1', base32Decode(secret)).update(counter).digest();
  const o = d[d.length - 1] & 0x0f;
  return String((d.readUInt32BE(o) & 0x7fffffff) % 1_000_000).padStart(6, '0');
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function freshStep() { // wait for the next 30 s TOTP step (the server refuses a replayed step)
  const left = 30 - (Math.floor(Date.now() / 1000) % 30);
  await sleep((left + 1) * 1000);
}

const result = { at: new Date().toISOString(), buildIds: {
  fix: fs.readFileSync(fixBuildIdFile, 'utf8').trim(), old: fs.readFileSync(oldBuildIdFile, 'utf8').trim() },
  browser: null, passes: {}, aborted: [], consoleErrors: [], domCompare: null };

async function newContext(browser, host, viewport) {
  const ctx = await browser.newContext({ viewport, colorScheme: 'light', deviceScaleFactor: 1 });
  await ctx.route('**/*', (route) => {
    const u = new URL(route.request().url());
    const okHost = host === 'localhost' ? (u.hostname === 'localhost') : (u.hostname === host);
    const okPort = u.port === PF || (host === 'localhost' && u.port === PO);
    if (u.protocol === 'http:' && okHost && okPort) return route.continue();
    result.aborted.push(u.origin);
    return route.abort();
  });
  return ctx;
}

async function signIn(page, origin) {
  await page.goto(`${origin}/admin/login`);
  const decline = page.getByRole('button', { name: 'Decline' });
  if (await decline.count() > 0) await decline.click();
  await page.locator('input[name="email"]').fill(EMAIL);
  await page.locator('input[name="password"]').fill(PASSWORD);
  await page.locator('input[name="totp"]').fill(totpCode(TOTP));
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.waitForURL(/\/admin(?!\/login)/, { timeout: 20_000 });
}

async function sectionFacts(page) {
  const section = page.locator('[data-site-design-settings]');
  return {
    note: await section.locator('[data-preview-insecure]').count(),
    noteText: (await section.locator('[data-preview-insecure]').allInnerTexts())[0] ?? null,
    previewButtons: await section.locator('[data-preview-start]').count(),
    disabledPreviewButtons: await section.locator('[data-preview-start][disabled]').count(),
  };
}

async function capture(page, name) {
  const section = page.locator('[data-site-design-settings]');
  await section.scrollIntoViewIfNeeded();
  const file = path.join(out, `${name}.png`);
  await section.screenshot({ path: file });
  return { file: path.basename(file), sha256: sha(fs.readFileSync(file)) };
}

(async () => {
  const browser = await chromium.launch({ args: [`--host-resolver-rules=MAP ${INSECURE} 127.0.0.1`] });
  result.browser = `chromium ${browser.version()}`;
  try {
    // 1. Insecure origin: sign in once, capture at 1440x900, then 390x844 with the same session.
    const insecureOrigin = `http://${INSECURE}:${PF}`;
    const ctx = await newContext(browser, INSECURE, { width: 1440, height: 900 });
    const page = await ctx.newPage();
    page.on('console', (m) => { if (m.type() === 'error') result.consoleErrors.push({ pass: 'insecure', text: m.text().slice(0, 200) }); });
    await signIn(page, insecureOrigin);
    await page.goto(`${insecureOrigin}/admin/settings`);
    result.passes.insecure1440 = { facts: await sectionFacts(page), image: await capture(page, 'admin-settings-site-design__insecure__1440x900__light') };
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${insecureOrigin}/admin/settings`);
    result.passes.insecure390 = { facts: await sectionFacts(page), image: await capture(page, 'admin-settings-site-design__insecure__390x844__light') };
    // The server refusal end to end: re-enable one button in the page and submit; the action must refuse and set nothing.
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`${insecureOrigin}/admin/settings`);
    await page.locator('[data-preview-start="classic"]').evaluate((b) => b.removeAttribute('disabled'));
    await page.locator('[data-preview-start="classic"]').click();
    const alert = page.locator('[data-site-design-settings] form:has([data-preview-start="classic"]) [role="alert"]');
    await alert.waitFor({ timeout: 15_000 });
    const cookies = (await ctx.cookies()).map((c) => c.name);
    result.passes.insecureForcedStart = {
      alertText: await alert.innerText(), url: new URL(page.url()).pathname,
      previewCookies: cookies.filter((n) => n === '__prerender_bypass' || n === 'afldb_design_preview'),
      banner: await page.locator('[data-preview-banner]').count(),
    };
    await ctx.close();

    // 2. Localhost (a secure context): a fresh TOTP step, sign in, one capture, and the DOM comparison.
    await freshStep();
    const lctx = await newContext(browser, 'localhost', { width: 1440, height: 900 });
    const lpage = await lctx.newPage();
    lpage.on('console', (m) => { if (m.type() === 'error') result.consoleErrors.push({ pass: 'localhost', text: m.text().slice(0, 200) }); });
    await signIn(lpage, `http://localhost:${PF}`);
    await lpage.goto(`http://localhost:${PF}/admin/settings`);
    result.passes.localhost1440 = { facts: await sectionFacts(lpage), image: await capture(lpage, 'admin-settings-site-design__localhost__1440x900__light') };
    // The same session (cookies are host-scoped, not port-scoped) against both builds, through localhost.
    const fetchHtml = async (port, name) => {
      const res = await lctx.request.get(`http://localhost:${port}/admin/settings`, { maxRedirects: 0 });
      const body = await res.text();
      fs.writeFileSync(path.join(out, `${name}.html`), body, { mode: 0o600 });
      return { status: res.status(), body };
    };
    const fix = await fetchHtml(PF, 'admin-settings-fix-localhost');
    const old = await fetchHtml(PO, 'admin-settings-old-localhost');
    const nFix = normaliseHtml(fix.body, { buildId: result.buildIds.fix });
    const nOld = normaliseHtml(old.body, { buildId: result.buildIds.old });
    fs.writeFileSync(path.join(out, 'admin-settings-fix-localhost.normalised.html'), nFix, { mode: 0o600 });
    fs.writeFileSync(path.join(out, 'admin-settings-old-localhost.normalised.html'), nOld, { mode: 0o600 });
    let firstDiff = null;
    if (nFix !== nOld) {
      let i = 0; while (i < nFix.length && nFix[i] === nOld[i]) i += 1;
      firstDiff = { offset: i, fix: nFix.slice(Math.max(0, i - 60), i + 80), old: nOld.slice(Math.max(0, i - 60), i + 80) };
    }
    result.domCompare = {
      status: { fix: fix.status, old: old.status }, equal: nFix === nOld,
      sha256: { fix: sha(nFix), old: sha(nOld) }, bytes: { fix: nFix.length, old: nOld.length },
      firstDiff: firstDiff ? { offset: firstDiff.offset, note: 'context kept in the host workspace only (staff HTML)' } : null,
      actionKeys: { fix: (nFix.match(/\$ACTION_KEY[^"]*"[^"]*"/g) || []).length, old: (nOld.match(/\$ACTION_KEY[^"]*"[^"]*"/g) || []).length },
    };
    if (firstDiff) fs.writeFileSync(path.join(out, 'first-diff.json'), JSON.stringify(firstDiff, null, 2), { mode: 0o600 });
    await lctx.close();
  } finally {
    await browser.close();
  }
  fs.writeFileSync(path.join(out, 'capture-result.json'), JSON.stringify(result, null, 2));
  console.log(JSON.stringify(result, null, 2));
})().catch((e) => { console.error('FAILED', e && e.message); process.exit(1); });
