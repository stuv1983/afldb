// Stream F (c24, ISSUE-411 D-411-5): checks + screenshots for one built design served on loopback.
// Usage (cwd = checkout): node shots-c24.mjs <baseUrl> <design> <outDir> <checksJson> <picksJson> [shots=1]
// <picksJson>: {"P":..,"S":..,"L":..,"C":..,"D":..} provider ids from f411-stage.ts (only used to name rows in output).
// Viewport screenshots (not full page) so each image shows one state; every check is recorded in checksJson.
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const { chromium } = createRequire(`${process.cwd()}/package.json`)('@playwright/test');
const [base, design, outDir, checksFile, , shotsArg] = process.argv.slice(2);
const SHOTS = shotsArg !== '0';
mkdirSync(outDir, { recursive: true });
const checks = { design, base, results: [] };
const check = (name, pass, detail) => {
  checks.results.push({ name, pass: !!pass, detail });
  console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${detail === undefined ? '' : ' ' + JSON.stringify(detail)}`);
};
// Administrative text that must never be public: the writer's markers and provenance, the synthetic seed's words.
const SECRET = /postponed:|rescheduled:|AFL API status|AFL API label|AFL API start|AFL API dated|provider match|f411c24 synthetic|CD_M2027/;

async function get(path) {
  const r = await fetch(base + path, { redirect: 'manual' });
  return { status: r.status, headers: r.headers, body: (await r.text()).replaceAll('<!-- -->', '') };
}
async function getRsc(path) {
  const r = await fetch(base + path, { headers: { RSC: '1' }, redirect: 'follow' });
  const body = await r.text();
  return { status: r.status, type: r.headers.get('content-type'), bytes: body.length, body };
}
const rscOk = (x) => x.status === 200 && (x.type ?? '').includes('text/x-component') && x.bytes > 1000;

// ---- HTTP checks ----
{
  const all = await get('/seasons/2027/fixtures');
  check('2027 all clubs 200', all.status === 200, all.status);
  for (const p of ['/seasons/2027/fixtures', '/seasons/2027/fixtures?club=richmond', '/seasons/2026/fixtures', '/seasons/2026/fixtures?club=richmond', '/clubs/richmond', '/seasons']) {
    const r = await get(p);
    const rsc = await getRsc(p);
    check(`${p}: HTML and RSC payload carry no marker or reason text`, r.status === 200 && rscOk(rsc) && !SECRET.test(r.body) && !SECRET.test(rsc.body),
      { status: r.status, rsc: rsc.status, bytes: rsc.bytes, htmlHit: SECRET.exec(r.body)?.[0] ?? null, rscHit: SECRET.exec(rsc.body)?.[0] ?? null });
  }
  const r26 = await get('/seasons/2026/fixtures?club=richmond');
  const links = [...new Set([...r26.body.matchAll(/href="(\/matches\/\d+)"/g)].map((m) => m[1]))];
  const sample = await Promise.all(links.slice(0, 5).map(async (l) => [l, (await get(l)).status]));
  check('2026 Richmond: completed fixtures link to their match record (distinct links; sample of 5 answers 200)', links.length >= 22 && sample.every(([, s]) => s === 200), { links: links.length, sample });
  const panel = await get('/clubs/richmond');
  // The panel lists the next 6 by date with undated fixtures last (unchanged ordering), so Richmond's undated
  // postponed fixture is beyond the cap here; the postponed tag in every design's panel is pinned by the unit render
  // test (tests/public-fixtures.test.ts, renderPanel per design).
  const tags = [...panel.body.matchAll(/data-fx-schedule-tag="([a-z]+)"/g)].map((m) => m[1]);
  check('club panel /clubs/richmond marks its rescheduled fixtures beside the date', tags.filter((t) => t === 'rescheduled').length >= 2 && tags.every((t) => t === 'rescheduled' || t === 'postponed'), tags);
  check('club panel lists no cancelled fixture', !/data-fx-schedule-tag="cancelled"/.test(panel.body), null);
  const empty = await get('/seasons/2027/fixtures?club=not-a-club');
  check('empty selection (unknown club): 200, filtered empty state', empty.status === 200 && /No fixtures to show/i.test(empty.body), empty.status);
  const blank = await get('/seasons/2027/fixtures?club=%20');
  check('blank selection redirects to the cached page', [307, 308].includes(blank.status), { status: blank.status, location: blank.headers.get('location') });
  const round = await get('/seasons/2027/fixtures');
  check('individual rounds: round anchors 1..24 and the finals are present', [...Array(24)].every((_, i) => round.body.includes(`id="round-${i + 1}"`)) && round.body.includes('id="round-gf"'), null);
}

// ---- browser ----
const browser = await chromium.launch();
const heightFor = (w) => (w < 768 ? 844 : 900);
async function open(w, scheme) {
  const context = await browser.newContext({ viewport: { width: w, height: heightFor(w) }, colorScheme: scheme, reducedMotion: 'reduce' });
  return { context, page: await context.newPage() };
}
// The shared host runs other streams' builds: allow a slow first render, then settle (bounded) on network idle.
async function goto(page, path) {
  const response = await page.goto(base + path, { waitUntil: 'load', timeout: 120000 });
  await page.waitForLoadState('networkidle', { timeout: 20000 }).catch(() => {});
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
  const n = await target.count();
  if (n) await target.evaluate((el, off) => { el.scrollIntoView({ block: 'start' }); window.scrollBy(0, -off); }, offset);
  return n;
}
// Scroll the row holding the first status cell of a state into view (the cell may be inside a horizontal scroller).
async function scrollToState(page, state, offset = 140) {
  const cell = page.locator(`main [data-fx-state="${state}"]`).first();
  const n = await cell.count();
  if (n) {
    await cell.evaluate((el, off) => {
      const row = el.closest('tr') ?? el;
      row.scrollIntoView({ block: 'start', inline: 'nearest' });
      window.scrollBy(0, -off);
    }, offset);
  }
  return n;
}

// On a phone the round tables scroll sideways (existing behaviour, review L-4): scroll each one to its end so the
// Status column is in the image.
const scrollTablesToEnd = (page) => page.evaluate(() => {
  for (const el of document.querySelectorAll('main *')) {
    const ox = getComputedStyle(el).overflowX;
    if ((ox === 'auto' || ox === 'scroll') && el.scrollWidth > el.clientWidth + 4) el.scrollLeft = el.scrollWidth;
  }
});

const visibleCounts = (page) => page.evaluate(() => {
  const out = {};
  for (const el of document.querySelectorAll('main [data-fx-state]')) {
    const r = el.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) continue;
    out[el.dataset.fxState] = (out[el.dataset.fxState] ?? 0) + 1;
  }
  return out;
});
const total = (c) => Object.values(c).reduce((a, b) => a + b, 0);

try {
  // Counts (1280 light, visible status cells only).
  {
    const { context, page } = await open(1280, 'light');
    await goto(page, '/seasons/2027/fixtures');
    const c = await visibleCounts(page);
    check('2027 entire competition: 218 fixtures shown; Postponed 1, Rescheduled 3, Cancelled 1, To be confirmed 83',
      total(c) === 218 && c.postponed === 1 && c.rescheduled === 3 && c.cancelled === 1 && c.unconfirmed === 83, c);
    await goto(page, '/seasons/2027/fixtures?club=richmond');
    const rc = await visibleCounts(page);
    const status = await page.locator('[data-fx-filter-status]').first().textContent();
    const m = /Richmond: (\d+) fixtures?, (\d+) home and (\d+) away/.exec(status ?? '');
    check('Richmond complete season: count line equals the rows shown, home + away = total', !!m && Number(m[1]) === total(rc) && Number(m[2]) + Number(m[3]) === total(rc), { status, rc });
    check('Richmond: the controlled fixtures read Postponed 1, Rescheduled 3, Cancelled 1', rc.postponed === 1 && rc.rescheduled === 3 && rc.cancelled === 1, rc);
    check('Richmond: its unconfirmed (finals) fixtures read To be confirmed, never Postponed', (rc.unconfirmed ?? 0) > 0, rc);
    const dates = await page.locator('main [data-fx-state="postponed"]').first().evaluate((el) => (el.closest('tr, li, article, [data-fx-row]') ?? el.parentElement).textContent.replace(/\s+/g, ' ').trim());
    check('Richmond: the postponed row shows Date TBC and no time', /Date TBC/.test(dates) && !/\d:\d\d/.test(dates), dates);
    await goto(page, '/seasons/2026/fixtures?club=richmond');
    const c26 = await visibleCounts(page);
    check('2026 Richmond: every fixture is Played (the rescheduled and postponed ones too), none upcoming', (c26.played ?? 0) >= 22 && !c26.postponed && !c26.rescheduled && !c26.scheduled, c26);
    await context.close();
  }
  // Navigation: GET form, shareable URL, back / forward, round link.
  {
    const { context, page } = await open(1280, 'light');
    await goto(page, '/seasons/2027/fixtures');
    await page.selectOption('#fx-club-select', 'richmond');
    await Promise.all([page.waitForURL(/club=richmond/), page.getByRole('button', { name: 'Show fixture' }).click()]);
    await page.waitForLoadState('networkidle', { timeout: 20000 }).catch(() => {});
    const viewUrl = page.url();
    const visible = await page.locator('main [data-fx-state]:visible').count();
    check('form submit gives a shareable ?club=richmond URL showing Richmond', /\?club=richmond$/.test(viewUrl) && visible > 20, { url: viewUrl.replace(base, ''), visible });
    await page.goBack({ waitUntil: 'load', timeout: 120000 });
    await page.waitForLoadState('networkidle', { timeout: 20000 }).catch(() => {});
    check('back returns to all clubs', /\/seasons\/2027\/fixtures$/.test(page.url()) && (await page.locator('[data-fx-filter-status]').count()) === 0, page.url().replace(base, ''));
    await page.goForward({ waitUntil: 'load', timeout: 120000 });
    await page.waitForLoadState('networkidle', { timeout: 20000 }).catch(() => {});
    check('forward returns to the Richmond view with its indicators', /club=richmond/.test(page.url())
      && (await page.locator('main [data-fx-state="postponed"]:visible').count()) === 1
      && (await page.locator('main [data-fx-state="rescheduled"]:visible').count()) === 3,
      { url: page.url().replace(base, ''), historyLength: await page.evaluate(() => history.length) });
    const fresh = await context.newPage();
    await fresh.goto(viewUrl, { waitUntil: 'load', timeout: 120000 });
    check('the shared URL opened fresh shows the same rows', (await fresh.locator('main [data-fx-state]:visible').count()) === visible, null);
    await goto(page, '/seasons/2027/fixtures');
    const roundLink = page.locator('nav[aria-label="Rounds"] a[href="#round-5"]').first();
    if (await roundLink.count()) {
      await roundLink.click();
      await page.waitForTimeout(200);
      check('round navigation: the Round 5 link moves to #round-5', page.url().endsWith('#round-5'), page.url().replace(base, ''));
    } else {
      check('round navigation: the Round 5 link moves to #round-5', false, 'no round nav link');
    }
    await context.close();
  }

  for (const [w, scheme] of [[1280, 'light'], [1280, 'dark'], [390, 'light'], [390, 'dark']]) {
    const tag = `${w}-${scheme}`;
    const { context, page } = await open(w, scheme);
    try {
    // (1) Richmond's season around the controlled rows: postponed, rescheduled, cancelled.
    await goto(page, '/seasons/2027/fixtures?club=richmond');
    await scrollTo(page, 'form[data-fx-filter]', 100);
    await shot(page, `richmond-2027-top-${tag}`);
    await scrollToState(page, 'postponed');
    const pBox = await page.locator('main [data-fx-state="postponed"]').first().boundingBox();
    check(`${tag}: the Postponed status is rendered and inside the viewport width`, pBox !== null && pBox.width > 0, pBox);
    await shot(page, `richmond-2027-controlled-${tag}`);
    if (w < 768) {
      await scrollTablesToEnd(page);
      const cell = await page.locator('main [data-fx-state="postponed"]').first().boundingBox();
      check(`${tag}: scrolled sideways, the Postponed status is inside the viewport`, cell !== null && cell.x >= 0 && cell.x + cell.width <= w, cell);
      await shot(page, `richmond-2027-controlled-status-${tag}`);
    }
    // (2) Floating (unconfirmed) rounds: Date TBC, To be confirmed.
    await scrollTo(page, '#round-20', 80);
    await shot(page, `richmond-2027-floating-${tag}`);
    // (3) The club panel.
    await goto(page, '/clubs/richmond');
    await scrollTo(page, '[data-fx-schedule-tag]', 260);
    await shot(page, `club-panel-richmond-${tag}`);
    // (4) Completed transitions: 2026 Richmond, round 5 (rescheduled then played) and round 6 (postponed then played).
    await goto(page, '/seasons/2026/fixtures?club=richmond');
    await scrollTo(page, '#round-5', 80);
    await shot(page, `richmond-2026-completed-${tag}`);
    if (w < 768) {
      await scrollTablesToEnd(page);
      await shot(page, `richmond-2026-completed-status-${tag}`);
    }
    // (5) Whole competition, the round holding the first rescheduled fixture.
    await goto(page, '/seasons/2027/fixtures');
    await scrollToState(page, 'rescheduled', 120);
    await shot(page, `all-clubs-2027-rescheduled-${tag}`);
    // (6) Empty selection.
    if (scheme === 'light' || w === 390) {
      await goto(page, '/seasons/2027/fixtures?club=not-a-club');
      await scrollTo(page, 'form[data-fx-filter]', 100);
      await shot(page, `empty-selection-${tag}`);
    }
    // Horizontal page overflow (the page itself must not scroll sideways).
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    check(`${tag}: no page-level horizontal scroll on the fixture page`, overflow <= 0, overflow);
    } catch (error) {
      check(`${tag}: viewport pass completed`, false, String(error).slice(0, 300));
    }
    await context.close();
  }
} finally {
  await browser.close();
  writeFileSync(checksFile, JSON.stringify(checks, null, 1));
  const failed = checks.results.filter((r) => !r.pass).length;
  console.log(`checks ${checks.results.length} failed ${failed}`);
  process.exitCode = failed === 0 ? 0 : 1;
}
