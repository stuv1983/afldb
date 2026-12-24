// Stream 429 (c24b): the operator pages after admin-2027.sql. node shots-admin.mjs <base> <outDir> <cookieFile>
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const { chromium } = createRequire(`${process.cwd()}/package.json`)('@playwright/test');
const [base, out, cookieFile] = process.argv.slice(2);
let failed = 0; const check = (name, pass, detail) => { if (!pass) failed += 1; console.log(pass ? 'PASS' : 'FAIL', name, JSON.stringify(detail ?? '')); };
const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
await context.addCookies([{ name: 'afldb_admin', value: readFileSync(cookieFile, 'utf8'), url: base }, { name: 'afldb_consent', value: 'declined', url: base }]);
const page = await context.newPage();
await page.goto(`${base}/admin/fixtures/2027`);
const body = await page.locator('main').first().innerText();
check('admin list: the re-identified fixture names both ids and links nothing', /provider match SYNTH-OLD27\)[\s\S]*provider match SYNTH-NEW27\. Nothing is linked/.test(body));
check('admin list: overdue diagnostic', /more than two days past/.test(body));
check('admin list: unresolved badge', /Unresolved/i.test(body));
const diag = page.getByText(/provider match SYNTH-OLD27/).first(); await diag.scrollIntoViewIfNeeded().catch(() => {});
await page.screenshot({ path: `${out}/admin-season.png` });
const href = await page.locator('main a[href^="/admin/fixtures/2027/"]').evaluateAll((a) => a.map((x) => x.getAttribute('href')));
let shown = false;
for (const h of [...new Set(href)].filter((x) => !x.endsWith('/new')).reverse()) {
  await page.goto(base + h);
  if (await page.getByTestId('played-reason').count()) { shown = true; break; }
}
check('admin fixture page: shows the reason, the provider match and the related match', shown && /SYNTH-OLD27/.test(await page.locator('main').first().innerText()));
await page.getByTestId('played-reason').first().scrollIntoViewIfNeeded().catch(() => {});
await page.screenshot({ path: `${out}/admin-fixture.png` });
await browser.close(); process.exit(failed ? 1 : 0);
