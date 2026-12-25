// AFLDB-ISSUE-430: beta gate journeys through a proxy, against a gate-ON production build with a synthetic code.
//   node traffic.mjs <proxy base url> <code file>      run from a checkout with node_modules
// zqmark appears in every query value, so a log line holding it holds a query. At most 7 code attempts (the limit is 10 per address).
import { readFileSync } from 'node:fs';
import http from 'node:http';
import { createRequire } from 'node:module';
const { chromium } = createRequire(`${process.cwd()}/package.json`)('@playwright/test');
const [, , BASE, CODE_FILE] = process.argv;
const CODE = readFileSync(CODE_FILE, 'utf8').trim();
let pass = 0, fail = 0;
const check = (name, ok, detail = '') => { ok ? pass++ : fail++; console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${ok ? '' : `  ${detail}`}`); };
const eq = (name, got, want) => check(name, got === want, `got ${JSON.stringify(got)} want ${JSON.stringify(want)}`);
// node:http sends the path exactly as given; fetch and curl would tidy it first.
const raw = (path, headers = {}) => new Promise((resolve, reject) => {
  const u = new URL(BASE);
  http.get({ host: u.hostname, port: u.port, path, headers }, (r) => { r.resume(); r.on('end', () => resolve({ status: r.statusCode, h: r.headers })); }).on('error', reject);
});
const rel = (u) => { const x = new URL(u, BASE); return x.origin === new URL(BASE).origin ? x.pathname + x.search + x.hash : `OFF-SITE ${u}`; };
const decoded = (p) => { const x = new URL(p, BASE); return x.pathname + JSON.stringify([...x.searchParams]); };

const browser = await chromium.launch();
async function visitor(opts = {}) {
  const ctx = await browser.newContext(opts);
  await ctx.addCookies([{ name: 'afldb_consent', value: 'declined', url: BASE }]);
  const page = await ctx.newPage(); const foreign = [];
  page.on('request', (r) => { if (!r.url().startsWith(BASE) && !r.url().startsWith('data:')) foreign.push(r.url()); });
  return { ctx, page, foreign };
}
const enter = async (page, code) => { await page.fill('#beta-code', code); await page.click('button:has-text("Enter")'); };
const land = async (page) => { await page.waitForURL((u) => u.pathname !== '/beta', { timeout: 20000 }); await page.waitForLoadState('load'); await page.waitForTimeout(800); };

const FIX = '/seasons/2027/fixtures?club=richmond';
let cookie;
{
  const v = await visitor();
  await v.page.goto(BASE + FIX);
  eq('browser, club filter: at the gate', rel(v.page.url()), `/beta?from=${encodeURIComponent(FIX)}`);
  await enter(v.page, 'afldb-wrong-code');
  await v.page.waitForSelector('p[role=alert]');
  const answer = v.page.waitForResponse((r) => r.request().method() === 'POST' && r.url().includes('/beta'));
  await enter(v.page, CODE); const action = await (await answer).allHeaders(); await land(v.page);
  eq('browser, club filter: landing after a wrong then the right code', rel(v.page.url()), FIX);
  eq('browser, club filter: the club is selected', await v.page.inputValue('select[name=club]'), 'richmond');
  console.log(`INFO sign-in response: x-action-redirect ${action['x-action-redirect']}, x-nextjs-rewritten-query ${action['x-nextjs-rewritten-query']}`);
  const beta = (await v.ctx.cookies()).find((c) => c.name === 'afldb_beta');
  cookie = `${beta.name}=${beta.value}; afldb_consent=declined`;
  eq('browser: no off-site request', v.foreign.length, 0);
  await v.ctx.close();
}
for (const [name, path] of [
  ['search with encoded & + # = ?, a space and an emoji', '/search?q=zqmark%26a%2Bb%23c+d%20e%3D%3F%F0%9F%8F%89'],
  ['pagination and sorting', '/players?q=zqmark&page=2&sort=games&dir=asc'],
  ['repeated parameters', '/match-search?season=2024&club=richmond&club=carlton&x=zqmark'],
]) {
  const v = await visitor();
  await v.page.goto(BASE + path); await enter(v.page, CODE); await land(v.page);
  eq(`browser, ${name}: landing`, decoded(v.page.url()), decoded(path));
  eq('  no off-site request', v.foreign.length, 0);
  await v.ctx.close();
}
{
  const v = await visitor();
  await v.page.goto(`${BASE}/beta?from=${encodeURIComponent('//evil.example/zqmark')}`); await enter(v.page, CODE); await land(v.page);
  eq('browser, hostile target: lands home', rel(v.page.url()), '/'); eq('  no off-site request', v.foreign.length, 0);
  await v.ctx.close();
  const w = await visitor({ javaScriptEnabled: false });
  await w.page.goto(BASE + FIX); await enter(w.page, CODE); await w.page.waitForLoadState('load');
  eq('browser without JavaScript: landing', rel(w.page.url()), FIX);
  await w.ctx.close();
}
await browser.close();

// Gate, then return, then page, for each legitimate address. Compared as decoded pairs in order: the gate may write a space as + and `flag` as `flag=`.
for (const [path, want = path, answer = 200] of [
  [FIX], ['/match-search?season=2024&club=richmond&club=carlton&page=2&x=zqmark'], ['/players?q=zqmark&page=3&sort=games&dir=asc'],
  ['/search?q=zqmark%26a%2Bb%23c+d%20e%3D%3F'], ['/search?q=zqmark%20caf%C3%A9%20%F0%9F%8F%89'], ['/search?q=zqmark%25%2520'],
  ['/match-search?club=richmond&club=carlton&empty=&flag&x=zqmark'], ['/advanced-search?club=richmond&x=zqmark', undefined, 308] /* retired route, redirects to /players */, ['/search?q=zqmark//evil.example/a'], ['/search?q=zqmark%0D%0AX-Test%3A%201'],
  ['/search?q=zqmark;push', '/search?q=zqmark%3Bpush'], ['/players?q=zqmark&token=zqmarkSECRET&page=2', '/players?q=zqmark&page=2'],
  [`/search?q=zqmark${'x'.repeat(1900)}`], [`/search?q=zqmark${'x'.repeat(3000)}`, '/search'],
]) {
  const name = path.slice(0, 70);
  const gate = await raw(path); const at = new URL(gate.h.location ?? 'x:none', BASE);
  check(`gate ${name}`, gate.status === 307 && at.origin === BASE && at.pathname === '/beta' && decoded(at.searchParams.get('from') ?? '/none') === decoded(want) && [...at.searchParams.keys()].length === 1 && gate.h['cache-control'] === 'private, no-store',
    `${gate.status} ${gate.h.location}`);
  const back = await raw(at.pathname + at.search, { cookie });
  check('  return', back.status === 307 && !rel(back.h.location).startsWith('OFF-SITE') && decoded(back.h.location) === decoded(want), `${back.status} ${back.h.location}`);
  const page = await raw(want, { cookie });
  eq('  page', page.status, answer);
}
// Hostile request paths: whatever answers, nothing may point off the site or split a header.
for (const path of ['//evil.example/a', '///evil.example', '/\\evil.example', '/%5Cevil.example', '/%2F%2Fevil.example', '/x/..//evil.example', '/x/%2e%2e//evil.example',
  '/a%0d%0aLocation:%20https://evil.example', '/%E2%80%A8', '/%zz', '/beta?from=//evil.example', '/beta/?from=//evil.example']) {
  for (const headers of [{}, { cookie }]) {
    const r = await raw(path, headers);
    const off = ['location', 'refresh'].map((h) => r.h[h]).filter(Boolean).filter((v) => rel(v.replace(/^\d+;url=/, '')).startsWith('OFF-SITE'));
    check(`hostile path ${path} ${headers.cookie ? 'admitted' : 'anonymous'} (${r.status})`, off.length === 0 && r.status < 500, `${r.status} ${off}`);
  }
}
// Hostile targets for an admitted visitor.
for (const f of ['//evil.example/a', '/\\evil.example', '\\\\evil.example', '/%2Fevil.example', '/%5Cevil.example', '%2F%2Fevil.example', '/%252Fevil.example', '/x/..//evil.example', 'https://evil.example/',
  'https:evil.example', 'javascript:alert(1)', '/a\r\nLocation: https://evil.example', '/a%0d%0aLocation:x', '/\t/evil.example', '/beta?from=/beta?from=//evil.example', '/beta/verify?token=zqmark', '/admin/login', '/api/health', `/${'x'.repeat(3000)}`]) {
  const r = await raw(`/beta?from=${encodeURIComponent(f)}`, { cookie });
  check(`hostile target ${JSON.stringify(f).slice(0, 50)} goes home`, r.status === 307 && rel(r.h.location) === '/', `${r.status} ${r.h.location}`);
}
console.log(`TOTAL pass ${pass} fail ${fail}`);
process.exit(fail ? 1 : 0);
