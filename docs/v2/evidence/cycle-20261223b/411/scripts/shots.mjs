// Stream F (c23b, ISSUE-411 owner decisions A-D): checks + screenshots for one built design served on loopback.
// Usage (cwd = checkout): node shots.mjs <baseUrl> <design> <outDir> <checksJson> [shots=1]
// Viewport screenshots (not full page) so each image shows one state; every check is recorded in checksJson.
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const { chromium } = createRequire(`${process.cwd()}/package.json`)('@playwright/test');
const [base, design, outDir, checksFile, shotsArg] = process.argv.slice(2);
const SHOTS = shotsArg !== '0';
mkdirSync(outDir, { recursive: true });
const checks = { design, base, results: [] };
const check = (name, pass, detail) => { checks.results.push({ name, pass: !!pass, detail }); console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${detail === undefined ? '' : ' ' + JSON.stringify(detail)}`); };
const SECRET = /SECRET-REASON-F411|CD_M2027014SYN|AFL API status|Postponed: heavy rain|Entered in error/;
const HOSTILE = '"><script>alert(411)</script>';

// ---- HTTP checks (no browser) ----
async function get(path, headers = {}) {
  const r = await fetch(base + path, { headers, redirect: 'manual' });
  return { status: r.status, headers: r.headers, body: await r.text() };
}
// RSC payload: Next 16 answers a bare `RSC: 1` request with 307 to the `_rsc`-keyed URL, so follow it (review RF L-1;
// the r3 evidence recorded the 307 and an empty body). A check passes only on a 200 flight response with a body.
async function getRsc(path) {
  const r = await fetch(base + path, { headers: { RSC: '1' }, redirect: 'follow' });
  const body = await r.text();
  return { status: r.status, type: r.headers.get('content-type'), bytes: body.length, url: r.url.replace(base, ''), body };
}
const rscOk = (x) => x.status === 200 && (x.type ?? '').includes('text/x-component') && x.bytes > 1000;
const metaRobots = (html) => /<meta name="robots" content="([^"]*)"/.exec(html)?.[1] ?? null;
const canonical = (html) => /<link rel="canonical" href="([^"]*)"/.exec(html)?.[1] ?? null;

{
  const all = await get('/seasons/2027/fixtures');
  check('all clubs 200', all.status === 200, all.status);
  // The root layout's indexing gate sets the site-wide default (noindex, nofollow on a non-production build); the
  // unfiltered fixture page must add nothing to it, exactly like the season page.
  const siteDefault = metaRobots((await get('/seasons/2027')).body);
  check('all clubs adds no robots directive of its own (same as /seasons/2027)', metaRobots(all.body) === siteDefault, { page: metaRobots(all.body), siteDefault });
  check('all clubs canonical is itself', (canonical(all.body) ?? '').endsWith('/seasons/2027/fixtures'), canonical(all.body));
  const again = await get('/seasons/2027/fixtures');
  check('all clubs served from the ISR cache', ['HIT', 'STALE'].includes(again.headers.get('x-nextjs-cache') ?? ''), again.headers.get('x-nextjs-cache'));
  for (const slug of ['richmond', 'west-coast', 'fitzroy', 'not-a-club']) {
    const r = await get(`/seasons/2027/fixtures?club=${slug}`);
    check(`?club=${slug} 200`, r.status === 200, r.status);
    check(`?club=${slug} noindex, follow`, metaRobots(r.body) === 'noindex, follow', metaRobots(r.body));
    check(`?club=${slug} canonical is the unfiltered page`, (canonical(r.body) ?? '').endsWith('/seasons/2027/fixtures'), canonical(r.body));
    check(`?club=${slug} is not ISR-cached`, r.headers.get('x-nextjs-cache') === null, { 'x-nextjs-cache': r.headers.get('x-nextjs-cache'), 'cache-control': r.headers.get('cache-control') });
    check(`?club=${slug} carries no cancellation reason`, !SECRET.test(r.body));
  }
  const hostile = await get(`/seasons/2027/fixtures?club=${encodeURIComponent(HOSTILE)}`);
  check('hostile ?club= 200 (no 500)', hostile.status === 200, hostile.status);
  const contexts = [...hostile.body.matchAll(/.{0,120}alert\(411\).{0,60}/g)].map((m) => m[0]).slice(0, 4);
  check('hostile ?club= value never appears as markup (no raw <script>alert, no unescaped quote-break)', !hostile.body.includes('<script>alert') && !hostile.body.includes('"><script'), { occurrences: contexts.length, contexts });
  const long = await get(`/seasons/2027/fixtures?club=${'a'.repeat(5000)}`);
  check('5000-char ?club= answers 200 or a clean 4xx (no 500)', long.status < 500, long.status);
  const dup = await get('/seasons/2027/fixtures?club=richmond&club=carlton');
  check('repeated ?club= 200', dup.status === 200, dup.status);
  const empty = await get('/seasons/2027/fixtures?club=');
  check('empty ?club= serves the cached all-clubs page', empty.status === 200 && metaRobots(empty.body) === siteDefault && ['HIT', 'STALE'].includes(empty.headers.get('x-nextjs-cache') ?? ''), { status: empty.status, robots: metaRobots(empty.body), cache: empty.headers.get('x-nextjs-cache') });
  const nf = await get('/seasons/2099/fixtures?club=richmond');
  check('season with no fixture + ?club= is 404', nf.status === 404, nf.status);
  for (const p of ['/seasons/2027/fixtures', '/seasons/2026/fixtures', '/seasons/2027', '/clubs/richmond', '/clubs/west-coast', '/clubs/adelaide', '/clubs/carlton', '/clubs/geelong', '/clubs/brisbane-lions', '/seasons']) {
    const r = await get(p);
    const rsc = await getRsc(p);
    check(`${p} HTML and RSC payload carry no cancellation reason`, r.status === 200 && rscOk(rsc) && !SECRET.test(r.body) && !SECRET.test(rsc.body), { status: r.status, rsc: rsc.status, type: rsc.type, bytes: rsc.bytes, url: rsc.url });
  }
  const rich = await getRsc('/seasons/2027/fixtures?club=richmond');
  check('?club=richmond RSC payload carries no cancellation reason', rscOk(rich) && !SECRET.test(rich.body) && rich.body.includes('Richmond'), { status: rich.status, type: rich.type, bytes: rich.bytes, url: rich.url });
  // Review RF L-4/L-5: a parameter that selects no club, or the internal path itself, redirects to the cached page.
  for (const q of ['/seasons/2027/fixtures?club=%20', '/seasons/2027/fixtures?club=&club=', '/seasons/2027/fixtures?club=%20&club=richmond', '/seasons/2027/fixtures/by-club']) {
    const r = await get(q);
    check(`${q} redirects to the cached all-clubs page`, [307, 308].includes(r.status) && (r.headers.get('location') ?? '').replace(base, '') === '/seasons/2027/fixtures', { status: r.status, location: r.headers.get('location') });
  }
  for (const q of ['/seasons/2027/fixtures?club=richmond', '/seasons/2027/fixtures?club=not-a-club', `/seasons/2027/fixtures?club=${encodeURIComponent(HOSTILE)}`]) {
    const r = await get(q);
    check(`${q.slice(0, 60)} is not redirected (a selection keeps its own view)`, r.status === 200, r.status);
  }
  const idxRaw = await get('/seasons');
  const idx = { ...idxRaw, body: idxRaw.body.replaceAll('<!-- -->', '') };
  check('/seasons lists the fixture-only 2028 season (no 2028 seasons row)', /href="\/seasons\/2028\/fixtures"/.test(idx.body) && /no 2028 season summary yet/.test(idx.body), null);
  check('/seasons does not list 2027 as fixture-only (it has a seasons row)', !/no 2027 season summary yet/.test(idx.body), null);
  const f28 = await get('/seasons/2028/fixtures');
  check('/seasons/2028/fixtures renders without a seasons row', f28.status === 200, f28.status);
  const s27 = await get('/seasons/2027');
  check('/seasons/2027 links its fixture', /href="\/seasons\/2027\/fixtures"/.test(s27.body), s27.status);
}

// ---- browser ----
const browser = await chromium.launch();
const heightFor = (w) => (w < 768 ? 800 : 900);
async function open(w, scheme, { js = true } = {}) {
  const context = await browser.newContext({ viewport: { width: w, height: heightFor(w) }, colorScheme: scheme, reducedMotion: 'reduce', javaScriptEnabled: js });
  const page = await context.newPage();
  return { context, page };
}
async function goto(page, path) {
  const response = await page.goto(base + path, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: 'Decline' }).first().click({ timeout: 1500 }).catch(() => {});
  return response;
}
async function shot(page, name) {
  if (!SHOTS) return;
  await page.waitForTimeout(150);
  await page.screenshot({ path: `${outDir}/${design}-${name}.png` });
}
async function scrollTo(page, selector, offset = 88) {
  const target = page.locator(selector).first();
  if (await target.count()) await target.evaluate((el, off) => { el.scrollIntoView({ block: 'start' }); window.scrollBy(0, -off); }, offset);
  return target.count();
}
const visibleStates = (page) => page.locator('main [data-fx-state]:visible');

try {
  // 1. all clubs
  for (const [w, scheme] of [[1440, 'light'], [390, 'light'], [1440, 'dark']]) {
    const { context, page } = await open(w, scheme);
    await goto(page, '/seasons/2027/fixtures');
    if (w === 1440 && scheme === 'light') {
      const options = await page.locator('#fx-club-select option').allTextContents();
      check('filter offers All clubs first, then every participating club', options[0] === 'All clubs' && options.length === 19, options);
      const form = page.locator('form[data-fx-filter]');
      check('filter is a GET form to the fixture page', (await form.getAttribute('method')) === 'get' && (await form.getAttribute('action')) === '/seasons/2027/fixtures', { method: await form.getAttribute('method'), action: await form.getAttribute('action') });
    }
    await scrollTo(page, 'form[data-fx-filter]', 120);
    await shot(page, `all-clubs-${w}-${scheme}`);
    await context.close();
  }

  // 2. Richmond, JS on: select + submit, count, history
  {
    const { context, page } = await open(1440, 'light');
    await goto(page, '/seasons/2027/fixtures');
    await page.selectOption('#fx-club-select', 'richmond');
    await Promise.all([page.waitForURL(/club=richmond/), page.getByRole('button', { name: 'Show fixture' }).click()]);
    await page.waitForLoadState('networkidle');
    const h1 = await page.locator('h1').first().textContent();
    check('JS: submitting the form shows Richmond (URL + heading)', /\?club=richmond$/.test(page.url()) && /Richmond/.test(h1 ?? ''), { url: page.url(), h1 });
    const status = await page.locator('[data-fx-filter-status]').first().textContent();
    const n = Number(/(\d+) fixtures?/.exec(status ?? '')?.[1]);
    const shown = await visibleStates(page).count();
    check('Richmond: status count equals the rows shown', n === shown && n > 20, { status, shown });
    const keys = await page.locator('main [data-fixture]').evaluateAll((els) => els.map((e) => e.getAttribute('data-fixture')));
    if (keys.length) check('Richmond: no fixture twice (Classic row keys)', new Set(keys).size === keys.length, keys.length);
    const rows = await page.locator('main tbody tr:visible').allTextContents();
    const bad = rows.filter((t) => !/Richmond/.test(t));
    check('Richmond: every row involves Richmond', rows.length > 0 && bad.length === 0, { rows: rows.length, bad: bad.slice(0, 3) });
    check('Richmond: the unconfirmed opponent row is kept', rows.some((t) => /Opponent to be confirmed/.test(t)), null);
    const homeAway = /(\d+) home and (\d+) away/.exec(status ?? '');
    check('Richmond: home + away = total', homeAway && Number(homeAway[1]) + Number(homeAway[2]) === n, status);
    await page.goBack({ waitUntil: 'networkidle' });
    // The form submit is a document navigation, so Back restores the all-clubs document as the user left it: the
    // browser restores the select's unsubmitted value (Richmond) with the page; the page itself is all clubs.
    const backH1 = await page.locator('h1').first().textContent();
    check('Back returns to all clubs (URL, heading, no club status, every fixture)', /\/seasons\/2027\/fixtures$/.test(page.url()) && !/:/.test(backH1 ?? '') && (await page.locator('[data-fx-filter-status]').count()) === 0 && (await visibleStates(page).count()) > 200, { url: page.url(), h1: backH1, restoredSelect: await page.locator('#fx-club-select').inputValue(), rows: await visibleStates(page).count() });
    await page.goForward({ waitUntil: 'networkidle' });
    check('Forward returns to Richmond', /club=richmond/.test(page.url()) && /Richmond/.test((await page.locator('h1').first().textContent()) ?? ''), page.url());
    check('Richmond view keeps the select on Richmond', (await page.locator('#fx-club-select').inputValue()) === 'richmond', await page.locator('#fx-club-select').inputValue());
    await scrollTo(page, 'form[data-fx-filter]', 120);
    await shot(page, 'richmond-1440-light');
    const reset = page.getByRole('link', { name: 'Show all clubs' }).first();
    await Promise.all([page.waitForURL(/\/seasons\/2027\/fixtures$/), reset.click()]);
    await page.waitForLoadState('networkidle');
    check('Reset link returns to all clubs, and the select reads All clubs', /\/seasons\/2027\/fixtures$/.test(page.url()) && (await page.locator('[data-fx-filter-status]').count()) === 0 && (await page.locator('#fx-club-select').inputValue()) === '', { url: page.url(), select: await page.locator('#fx-club-select').inputValue() });
    await context.close();
  }
  for (const [w, scheme] of [[390, 'light'], [390, 'dark'], [1440, 'dark']]) {
    const { context, page } = await open(w, scheme);
    await goto(page, '/seasons/2027/fixtures?club=richmond');
    await scrollTo(page, 'form[data-fx-filter]', 120);
    await shot(page, `richmond-${w}-${scheme}`);
    await scrollTo(page, '#round-5', 80);
    await shot(page, `richmond-rows-${w}-${scheme}`);
    await context.close();
  }

  // 3. no JavaScript: the GET form still filters
  {
    const { context, page } = await open(1440, 'light', { js: false });
    await page.goto(base + '/seasons/2027/fixtures', { waitUntil: 'load' });
    await page.selectOption('#fx-club-select', 'west-coast');
    await Promise.all([page.waitForURL(/club=west-coast/), page.getByRole('button', { name: 'Show fixture' }).click()]);
    const h1 = await page.locator('h1').first().textContent();
    const status = await page.locator('[data-fx-filter-status]').first().textContent();
    check('no JS: the form filters to West Coast', /West Coast/.test(h1 ?? '') && /West Coast: \d+ fixtures/.test(status ?? ''), { url: page.url(), h1, status });
    await context.close();
  }

  // 4. interstate clubs
  for (const slug of ['west-coast', 'brisbane-lions', 'adelaide']) {
    const { context, page } = await open(1440, 'light');
    await goto(page, `/seasons/2027/fixtures?club=${slug}`);
    const status = await page.locator('[data-fx-filter-status]').first().textContent();
    const n = Number(/(\d+) fixtures?/.exec(status ?? '')?.[1]);
    check(`${slug}: status count equals the rows shown`, n === (await visibleStates(page).count()) && n > 20, status);
    if (slug === 'west-coast') {
      await scrollTo(page, 'form[data-fx-filter]', 120);
      await shot(page, 'west-coast-1440-light');
      // a later round: Perth venue-local times with labels
      await scrollTo(page, '#round-6', 80);
      await shot(page, 'west-coast-times-1440-light');
    }
    await context.close();
  }

  // 5. unconfirmed participants: finals placeholders on the all-clubs page, Richmond's unconfirmed opponent
  for (const [w, scheme] of [[1440, 'light'], [390, 'dark']]) {
    const { context, page } = await open(w, scheme);
    await goto(page, '/seasons/2027/fixtures');
    const finals = page.getByText('1st', { exact: false }).filter({ hasText: /^1st/ });
    const n = await finals.count();
    if (n) await finals.first().evaluate((el) => { el.scrollIntoView({ block: 'center' }); });
    check(`finals placeholders shown (${w} ${scheme})`, n > 0, n);
    await shot(page, `unconfirmed-finals-${w}-${scheme}`);
    await context.close();
  }
  {
    const { context, page } = await open(1440, 'light');
    await goto(page, '/seasons/2027/fixtures?club=richmond');
    const row = page.getByText('Opponent to be confirmed').first();
    if (await row.count()) await row.evaluate((el) => el.scrollIntoView({ block: 'center' }));
    await shot(page, 'unconfirmed-opponent-richmond-1440-light');
    await context.close();
  }

  // 6. completed matches: 2026 Richmond, each row links to its match page
  for (const [w, scheme] of [[1440, 'light'], [390, 'light']]) {
    const { context, page } = await open(w, scheme);
    await goto(page, '/seasons/2026/fixtures?club=richmond');
    const status = await page.locator('[data-fx-filter-status]').first().textContent();
    const n = Number(/(\d+) fixtures?/.exec(status ?? '')?.[1]);
    const links = await page.locator('main [data-fx-state="played"]:visible a[href^="/matches/"]').count();
    if (w === 1440) check('2026 Richmond: every fixture links to its played match', n > 20 && links === n, { status, links });
    await scrollTo(page, 'form[data-fx-filter]', 120);
    await shot(page, `completed-richmond-2026-${w}-${scheme}`);
    // the rows themselves: played fixtures with their match links
    await scrollTo(page, 'main [data-fx-state="played"]', 260);
    await shot(page, `completed-richmond-2026-rows-${w}-${scheme}`);
    if (w === 1440) {
      const first = page.locator('main [data-fx-state="played"] a[href^="/matches/"]').first();
      const href = await first.getAttribute('href');
      await Promise.all([page.waitForURL(/\/matches\//), first.click()]);
      check('a completed-match link opens the match page', page.url().endsWith(href ?? '#'), { href, url: page.url() });
    }
    await context.close();
  }

  // 7. empty results: a known club with no 2027 fixture, and an unknown/hostile value
  for (const [path, name, w, scheme] of [
    ['/seasons/2027/fixtures?club=fitzroy', 'empty-fitzroy', 1440, 'light'],
    ['/seasons/2027/fixtures?club=fitzroy', 'empty-fitzroy', 390, 'dark'],
    [`/seasons/2027/fixtures?club=${encodeURIComponent(HOSTILE)}`, 'empty-unknown', 1440, 'light'],
  ]) {
    const { context, page } = await open(w, scheme);
    let dialog = false;
    page.on('dialog', async (d) => { dialog = true; await d.dismiss(); });
    await goto(page, path);
    const status = await page.locator('[data-fx-filter-status]').first().textContent();
    if (name === 'empty-fitzroy' && w === 1440) check('Fitzroy: named empty state', /No 2027 fixture is recorded for Fitzroy\./.test(status ?? '') && (await visibleStates(page).count()) === 0, status);
    if (name === 'empty-unknown') check('hostile value: generic empty state, no script ran', /No club in the 2027 fixture matches that selection\./.test(status ?? '') && !dialog, { status, dialog });
    await scrollTo(page, 'form[data-fx-filter]', 120);
    await shot(page, `${name}-${w}-${scheme}`);
    await context.close();
  }

  // 8. mobile round navigation (filtered and unfiltered), then a round anchor
  for (const [path, name] of [['/seasons/2027/fixtures', 'mobile-rounds-all'], ['/seasons/2027/fixtures?club=richmond', 'mobile-rounds-richmond']]) {
    const { context, page } = await open(390, 'light');
    await goto(page, path);
    const nav = await scrollTo(page, 'nav[aria-label="Rounds"]', 60);
    check(`${name}: round navigation present`, nav > 0, nav);
    await shot(page, `${name}-390-light`);
    if (name === 'mobile-rounds-richmond') {
      const chip = page.locator('nav[aria-label="Rounds"] a').nth(4);
      const href = await chip.getAttribute('href');
      await chip.click();
      await page.waitForTimeout(300);
      check('mobile: a round link keeps the club view and moves to the round', page.url().includes('club=richmond') && page.url().endsWith(href ?? '#'), { href, url: page.url() });
      await shot(page, 'mobile-round-jump-richmond-390-light');
    }
    await context.close();
  }

  // 9. keyboard: focus order and visible focus on the filter control
  {
    const { context, page } = await open(1440, 'light');
    await goto(page, '/seasons/2027/fixtures?club=richmond');
    await page.locator('body').click({ position: { x: 5, y: 5 } }).catch(() => {});
    const seen = [];
    for (let i = 0; i < 60 && seen.length < 3; i++) {
      await page.keyboard.press('Tab');
      const info = await page.evaluate(() => {
        const el = document.activeElement;
        if (!el || !el.closest('form[data-fx-filter]')) return null;
        const cs = getComputedStyle(el);
        return { tag: el.tagName, id: el.id, text: (el.textContent ?? '').trim().slice(0, 40), outline: `${cs.outlineStyle} ${cs.outlineWidth}`, shadow: cs.boxShadow, focusVisible: el.matches(':focus-visible') };
      });
      if (info && !seen.some((s) => s.tag === info.tag && s.text === info.text)) {
        seen.push(info);
        if (seen.length === 1) await shot(page, 'keyboard-focus-select-1440-light');
      }
    }
    const order = seen.map((s) => s.tag);
    check('keyboard: Tab reaches select, then submit, then reset', JSON.stringify(order) === JSON.stringify(['SELECT', 'BUTTON', 'A']), seen);
    check('keyboard: every filter control shows a visible focus indicator', seen.length === 3 && seen.every((s) => s.focusVisible && ((s.outline.split(' ')[0] !== 'none' && parseFloat(s.outline.split(' ')[1]) > 0) || (s.shadow && s.shadow !== 'none'))), seen);
    // keyboard-only change: focus the select, change it with the arrow key, Tab to the button, press Enter
    await page.locator('#fx-club-select').focus();
    await page.keyboard.press('ArrowDown');
    const picked = await page.locator('#fx-club-select').inputValue();
    await page.keyboard.press('Tab');
    const onButton = await page.evaluate(() => document.activeElement?.textContent?.trim());
    await Promise.all([page.waitForURL(new RegExp(`club=${picked}`)), page.keyboard.press('Enter')]);
    check('keyboard only: ArrowDown changes the club, Tab reaches "Show fixture", Enter submits', picked !== 'richmond' && onButton === 'Show fixture' && page.url().includes(`club=${picked}`), { picked, onButton, url: page.url() });
    await context.close();
  }

  // 10. discoverability (/seasons) and the club page panel link (soft navigation through the rewrite)
  {
    const { context, page } = await open(1440, 'light');
    await goto(page, '/seasons');
    await scrollTo(page, '[data-fx-upcoming-season]', 160);
    await shot(page, 'seasons-index-fixture-only-1440-light');
    await page.getByRole('link', { name: '2028 fixture' }).first().click();
    await page.waitForURL(/\/seasons\/2028\/fixtures$/);
    check('/seasons fixture-only link opens the 2028 fixture', /2028/.test((await page.locator('h1').first().textContent()) ?? ''), page.url());
    await shot(page, 'fixture-only-2028-1440-light');
    await goto(page, '/clubs/richmond');
    const link = page.getByRole('link', { name: /Richmond’s full 2027 fixture/ }).first();
    check('club panel: direct link to the club’s full fixture', (await link.getAttribute('href')) === '/seasons/2027/fixtures?club=richmond', await link.getAttribute('href'));
    await link.evaluate((el) => el.scrollIntoView({ block: 'center' }));
    await shot(page, 'club-panel-richmond-1440-light');
    await Promise.all([page.waitForURL(/club=richmond/), link.click()]);
    await page.waitForLoadState('networkidle');
    const status = await page.locator('[data-fx-filter-status]').first().textContent();
    check('club panel link (client navigation) lands on Richmond’s filtered fixture', /^Richmond: \d+ fixtures/.test(status ?? ''), { url: page.url(), status });
    await context.close();
  }
  {
    const { context, page } = await open(390, 'dark');
    await goto(page, '/clubs/west-coast');
    const link = page.getByRole('link', { name: /West Coast’s full 2027 fixture/ }).first();
    if (await link.count()) await link.evaluate((el) => el.scrollIntoView({ block: 'center' }));
    check('club panel (West Coast): direct link present', (await link.getAttribute('href')) === '/seasons/2027/fixtures?club=west-coast', await link.getAttribute('href'));
    await shot(page, 'club-panel-west-coast-390-dark');
    await context.close();
  }
} catch (e) {
  check('script completed', false, String(e && e.stack || e));
} finally {
  await browser.close();
}
const failed = checks.results.filter((r) => !r.pass).length;
checks.summary = { total: checks.results.length, failed };
writeFileSync(checksFile, JSON.stringify(checks, null, 2));
console.log(`checks ${checks.results.length} failed ${failed}`);
process.exit(failed ? 1 : 0);
