// AFLDB-ISSUE-430 browser and HTTP checks against a gate-ON production build on loopback (disposable database).
// node gate-e2e.mjs <base url> <file with the synthetic code> <server log>
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const { chromium } = createRequire('/mnt/ssd/afldb-cycle-20261224b/beta/src/package.json')('@playwright/test');
const [, , BASE, CODE_FILE, LOG] = process.argv;
const CODE = readFileSync(CODE_FILE, 'utf8').trim();
let pass = 0, fail = 0, ip = 10;
const check = (name, ok, detail = '') => { ok ? pass++ : fail++; console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${ok ? '' : `  ${detail}`}`); };
const eq = (name, got, want) => check(name, got === want, `got ${JSON.stringify(got)} want ${JSON.stringify(want)}`);
const rel = (u) => u.startsWith(BASE) ? u.slice(BASE.length) : u;
const browser = await chromium.launch();
async function visitor(opts = {}) {
  const ctx = await browser.newContext({ extraHTTPHeaders: { 'x-forwarded-for': `203.0.113.${ip++}` }, ...opts });
  await ctx.addCookies([{ name: 'afldb_consent', value: 'declined', url: BASE }]);
  const page = await ctx.newPage();
  const foreign = []; const headers = {};
  page.on('request', (r) => {
    if (!r.url().startsWith(BASE) && !r.url().startsWith('data:')) foreign.push(r.url());
    if (r.method() === 'POST' && r.headers()['next-action']) headers.tree = r.headers()['next-router-state-tree'];
  });
  page.on('response', (r) => { const h = r.headers()['x-action-redirect']; if (h) headers.redirect = h; });
  return { ctx, page, foreign, headers };
}
const enter = async (page, code) => { await page.fill('#beta-code', code); await page.click('button:has-text("Enter")'); };
const admit = async (page) => { await enter(page, CODE); await page.waitForURL((u) => u.pathname !== '/beta', { timeout: 20000 }); await page.waitForLoadState('load'); await page.waitForTimeout(1000); }; // not networkidle: a /search visit keeps one tab prefetch open, gate or no gate

// 1. The reported case: wrong code, then the right one.
const FIX = '/seasons/2027/fixtures?club=richmond';
{
  const v = await visitor();
  await v.page.goto(BASE + FIX);
  eq('fixture: gate URL', rel(v.page.url()), `/beta?from=${encodeURIComponent(FIX)}`);
  await enter(v.page, 'afldb-wrong-code');
  await v.page.waitForSelector('p[role=alert]');
  eq('fixture: hidden target after a wrong code', await v.page.inputValue('form:has(#beta-code) input[name=from]'), FIX);
  await admit(v.page);
  eq('fixture: landing URL', rel(v.page.url()), FIX);
  eq('fixture: club selected', await v.page.inputValue('select[name=club]'), 'richmond');
  const main = async () => v.page.locator('main').innerText();
  const text = (await main()).replace(await v.page.locator('select[name=club]').innerText(), '');
  check('fixture: the filtered rows are shown, not all clubs', /Carlton/.test(text) && !/Essendon/.test(text), text.slice(0, 400));
  await v.page.click('a:has-text("Show all clubs")');
  await v.page.waitForURL(BASE + '/seasons/2027/fixtures');
  await v.page.waitForLoadState('networkidle');
  const all = (await main()).replace(await v.page.locator('select[name=club]').innerText(), '');
  check('fixture: "Show all clubs" then shows every club', /Essendon/.test(all) && /Carlton/.test(all), all.slice(0, 400));
  eq('fixture: no off-origin request', v.foreign.length, 0);
  console.log('INFO x-action-redirect:', v.headers.redirect, '| state tree carries the target:', /richmond/.test(decodeURIComponent(v.headers.tree ?? '')));
  // Already admitted.
  await v.page.goto(`${BASE}/beta?from=${encodeURIComponent(FIX)}`);
  eq('admitted: /beta?from= goes to the target', rel(v.page.url()), FIX);
  for (const f of ['/beta', '/beta?from=/beta', '//evil.example', '/admin/login']) {
    await v.page.goto(`${BASE}/beta?from=${encodeURIComponent(f)}`);
    eq(`admitted: from=${f} goes home, no loop`, rel(v.page.url()), '/');
  }
  // Admission lost mid-visit: a client-side navigation is sent to the gate with a clean target.
  await v.page.goto(BASE + '/players');
  await v.page.waitForLoadState('networkidle');
  await v.ctx.clearCookies({ name: 'afldb_beta' });
  await v.page.evaluate(() => { const a = document.createElement('a'); a.id = 'x'; a.href = '/seasons'; a.textContent = 'x'; document.body.prepend(a); });
  await v.page.locator('a[href="/clubs"]').first().click();
  await v.page.waitForURL(/\/beta/, { timeout: 15000 }).catch(() => {});
  const u = new URL(v.page.url());
  eq('client navigation after losing admission: gate', u.pathname, '/beta');
  eq('client navigation: target', u.searchParams.get('from'), '/clubs');
  await v.ctx.close();
}
// 2. Other URLs, each by a new visitor.
for (const [name, path, want = path] of [
  ['search query', '/search?q=most+goals%20caf%C3%A9%20%26%20a%2Bb', '/search?q=most+goals%20caf%C3%A9%20%26%20a%2Bb'],
  ['semicolon', '/players?q=a;b&page=2'],
  ['multiple and repeated parameters', '/match-search?season=2024&club=richmond&club=carlton'],
  ['ordinary page', '/players'],
  ['home', '/'],
  ['credential and framework parameters', '/players?token=SECRETVALUE&page=2&_rsc=abc', '/players?page=2'],
]) {
  const v = await visitor();
  await v.page.goto(BASE + path);
  check(`${name}: at the gate, no secret in the URL`, new URL(v.page.url()).pathname === '/beta' && !/SECRETVALUE|_rsc/.test(v.page.url()), v.page.url());
  await admit(v.page);
  const norm = (p) => { const x = new URL(p, BASE); return x.pathname + JSON.stringify([...x.searchParams]); };
  eq(`${name}: landing (decoded)`, norm(v.page.url()), norm(want));
  console.log(`INFO ${name}: ${rel(v.page.url())}`);
  await v.ctx.close();
}
// 3. Invalid destinations, in the URL and in a tampered hidden field.
for (const f of ['//evil.example/a', '/\\evil.example', '/%2Fevil.example', '/%5Cevil.example', '/x/..//evil.example', 'https://evil.example/', 'https://user@evil.example/',
  'javascript:alert(1)', '/a\r\nX: 1', '/beta?from=/beta', '/admin/login', '/api/health', `/search?q=${'x'.repeat(3000)}`]) {
  const v = await visitor();
  await v.page.goto(`${BASE}/beta?from=${encodeURIComponent(f)}`);
  await admit(v.page);
  eq(`invalid from=${JSON.stringify(f).slice(0, 40)} lands home`, rel(v.page.url()), '/');
  eq('  no off-origin request', v.foreign.length, 0);
  await v.ctx.close();
}
{
  const v = await visitor();
  await v.page.goto(`${BASE}/beta`);
  await v.page.evaluate(() => { for (const i of document.querySelectorAll('input[name=from]')) i.value = 'https://evil.example/'; });
  await admit(v.page);
  eq('tampered hidden field lands home', rel(v.page.url()), '/');
  await v.ctx.close();
}
// 4. Without JavaScript.
{
  const v = await visitor({ javaScriptEnabled: false });
  await v.page.goto(BASE + FIX);
  await enter(v.page, 'afldb-wrong-code');
  await v.page.waitForSelector('p[role=alert]');
  await enter(v.page, CODE);
  await v.page.waitForLoadState('load');
  eq('no JS: wrong then right code', rel(v.page.url()), FIX);
  await v.ctx.close();
}
// 5. Magic link, opened in another browser context (no relay configured: the development build logs the link).
{
  const v = await visitor();
  await v.page.goto(BASE + FIX);
  await v.page.fill('#beta-email', 'reader@example.com');
  await v.page.click('button:has-text("Send me a link")');
  await v.page.waitForSelector('text=a sign-in link is on its way');
  const link = readFileSync(LOG, 'utf8').match(/magic link for reader@example\.com: (\S+)/g).at(-1).split(': ')[1];
  const w = await visitor();
  await w.page.goto(link);
  await w.page.click('button:has-text("Sign in to the beta")');
  await w.page.waitForURL((u) => !u.pathname.startsWith('/beta'), { timeout: 20000 });
  eq('magic link: landing URL', rel(w.page.url()), FIX);
  const again = await visitor();
  await again.page.goto(link);
  await again.page.click('button:has-text("Sign in to the beta")');
  await again.page.waitForURL((u) => u.pathname === '/beta', { timeout: 20000 });
  eq('spent magic link: gate keeps the target, drops the token', rel(again.page.url()), `/beta?from=${encodeURIComponent(FIX)}`);
  for (const x of [v, w, again]) await x.ctx.close();
}
await browser.close();
// 6. Raw responses.
const raw = async (path, headers = {}) => { const r = await fetch(BASE + path, { redirect: 'manual', headers }); return { status: r.status, loc: r.headers.get('location'), cc: r.headers.get('cache-control') }; };
const plain = await raw(FIX);
check('raw: 307, private no-store', plain.status === 307 && plain.cc === 'private, no-store', JSON.stringify(plain));
for (const [n, h] of [['RSC', { rsc: '1' }], ['prefetch', { rsc: '1', 'next-router-prefetch': '1' }]]) {
  const r = await raw(`${FIX}&_rsc=abc12`, h);
  console.log(`INFO ${n}: ${r.status} ${r.loc}`);
  eq(`raw ${n}: from is clean`, r.loc && new URL(r.loc, BASE).searchParams.get('from'), FIX);
}
const admin = await raw('/admin/players?q=x');
check('raw: /admin still goes to its own sign-in', admin.status === 307 && new URL(admin.loc, BASE).pathname + new URL(admin.loc, BASE).search === '/admin/login', JSON.stringify(admin));
console.log(`TOTAL pass ${pass} fail ${fail}`);
process.exit(fail ? 1 : 0);
