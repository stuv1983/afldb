// Stream 429 (c24b): checks and viewport screenshots. node shots.mjs <base> <design> <phase: unlinked|linked> <outDir> [cookieFile]
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const { chromium } = createRequire(`${process.cwd()}/package.json`)('@playwright/test');
const [base, design, phase, out, cookieFile] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const results = []; const check = (name, pass, detail) => { results.push({ name, pass: !!pass, detail }); console.log(pass ? 'PASS' : 'FAIL', name, JSON.stringify(detail ?? '')); };
const PRIVATE = /CD_M2025|SYNTH-|postponed:|rescheduled:|provider match|providerMatchId|superseded_identity|result_in_other_round/;
const text = (h) => h.replaceAll('<!-- -->', '');
const browser = await chromium.launch();
for (const [vp, viewport] of [['desktop', { width: 1280, height: 900 }], ['mobile', { width: 390, height: 844 }]]) {
  const page = await (await browser.newContext({ viewport, storageState: { cookies: [{ name: 'afldb_consent', value: 'declined', domain: '127.0.0.1', path: '/', expires: -1, httpOnly: false, secure: false, sameSite: 'Lax' }], origins: [] } })).newPage();
  const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`${base}/seasons/2025/fixtures`);
  const body = await page.locator('main').first().innerText();
  const count = (body.match(/No linked result/gi) ?? []).length;
  check(`${vp} 2025: rows reading "No linked result"`, count === (phase === 'linked' ? 1 : 3), count);
  const links = await page.locator('main a[href^="/matches/"]').evaluateAll((a) => [...new Set(a.map((x) => x.getAttribute('href')))]);
  check(`${vp} 2025: distinct result links`, links.length === (phase === 'linked' ? 2 : 0), links);
  const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  check(`${vp} 2025: no horizontal overflow, no page error`, over <= 0 && errors.length === 0, { over, errors });
  if (count) await page.getByText(/No linked result/i).first().scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${out}/${design}-${phase}-2025-${vp}.png` });
  await page.goto(`${base}/clubs/brisbane-lions`);
  const panel = await page.locator('main').first().innerText();
  check(`${vp} club page: no unlinked fixture listed as upcoming`, !/No linked result/i.test(panel) && /18 Mar/.test(panel), null);
  await page.context().close();
}
for (const p of ['/seasons/2025/fixtures', '/seasons/2025/fixtures?club=brisbane-lions', '/clubs/brisbane-lions']) {
  const html = text(await (await fetch(base + p)).text()); const rsc = await (await fetch(base + p, { headers: { RSC: '1' } })).text();
  check(`${p}: no provider id or operator text in HTML or RSC`, !PRIVATE.test(html) && !PRIVATE.test(rsc) && rsc.length > 1000, null);
}
const r26 = text(await (await fetch(`${base}/seasons/2026/fixtures`)).text());
check('2026: every completed fixture links its own result, none unlinked', new Set(r26.match(/href="\/matches\/\d+"/g)).size === 218 && !/No linked result/.test(r26), new Set(r26.match(/href="\/matches\/\d+"/g)).size);
if (cookieFile && existsSync(cookieFile)) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  await context.addCookies([{ name: 'afldb_admin', value: readFileSync(cookieFile, 'utf8'), url: base }, { name: 'afldb_consent', value: 'declined', url: base }]);
  const page = await context.newPage();
  await page.goto(`${base}/admin/fixtures/2025`);
  const body = await page.locator('main').first().innerText();
  check('admin season page: unresolved rows and diagnostics', /unresolved/i.test(body) && /provider match SYNTH-OLD/.test(body), page.url().replace(base, ''));
  await page.screenshot({ path: `${out}/admin-${phase}-season.png`, fullPage: true });
  const link = page.locator('a[href^="/admin/fixtures/2025/"]:not([href$="/new"])').first();
  await page.goto(base + await link.getAttribute('href'));
  const shown = await page.getByTestId('played-reason').count();
  check('admin fixture page: opens', page.url().includes('/admin/fixtures/2025/'), { reasonShown: shown });
  await page.screenshot({ path: `${out}/admin-${phase}-fixture.png`, fullPage: true });
}
writeFileSync(`${out}/${design}-${phase}.json`, JSON.stringify(results, null, 1));
await browser.close();
process.exit(results.every((r) => r.pass) ? 0 : 1);
