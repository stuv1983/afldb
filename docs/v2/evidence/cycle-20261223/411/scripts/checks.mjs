// Stream X (ISSUE-411): content checks against one served build. Usage: node checks.mjs <base> <design> <out> <expected.json>
// expected.json: { rounds2027: {anchor: n}, rounds2026: {anchor: n}, played2026: n, club: slug }
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const { chromium } = createRequire(`${process.cwd()}/package.json`)('@playwright/test');
const [base, design, out, expFile] = process.argv.slice(2);
const exp = JSON.parse(readFileSync(expFile, 'utf8'));
const r = { design, checks: [] };
const check = (name, ok, detail) => r.checks.push({ name, ok: Boolean(ok), detail });

const browser = await chromium.launch();
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
async function load(path) {
  const res = await page.goto(base + path, { waitUntil: 'networkidle' });
  const html = await page.content();
  const text = await page.locator('body').innerText();
  return { status: res?.status(), html, text };
}
// Status cells of the round tables: Classic td[data-fx-col], a design [data-ds-col]. textContent, so a design's
// text-transform does not change what is compared (review RX LOW-4: the four checks below are row/cell scoped).
const STATUS = ':is([data-fx-col="status"], [data-ds-col="status"])';
async function statusTexts() {
  return page.evaluate((sel) => [...document.querySelectorAll(`tbody tr ${sel}`)].map((c) => c.textContent.replace(/\s+/g, ' ').trim()), STATUS);
}
async function roundCounts() {
  return page.evaluate(() => {
    const out = {};
    for (const el of document.querySelectorAll('[id^="round-"]:not([id$="-title"])')) out[el.id] = el.querySelectorAll('tbody tr').length;
    return out;
  });
}
try {
  // 2027: real AFL API draw (fresh public acquisition) + synthetic edge rows
  let p = await load('/seasons/2027/fixtures');
  check('2027 status 200', p.status === 200, p.status);
  const c27 = await roundCounts();
  check('2027 every round present with its non-void count', JSON.stringify(c27) === JSON.stringify(exp.rounds2027), { got: c27, exp: exp.rounds2027 });
  check('2027 round index links', (await page.locator('nav[aria-label="Rounds"] a').count()) === Object.keys(exp.rounds2027).length);
  check('2027 total rendered rows = non-void fixtures', await page.evaluate(() => {
    const k = [...document.querySelectorAll('tbody tr')].map((t) => t.textContent);
    return k.length;
  }) === Object.values(exp.rounds2027).reduce((a, b) => a + b, 0));
  check('recorded date shown', /Fixture as recorded \d{1,2} \w{3} 2026/i.test(p.text), p.text.match(/Fixture as recorded[^\n·]*/i)?.[0]);
  check('local time label', /local time/.test(p.text));
  check('no midnight', !/12:00 am/i.test(p.text));
  check('no provider audit text (page or HTML/RSC)', !/AFL API status|provider match|SYN0[12]/.test(p.html));
  check('void rows absent', !/Entered in error/.test(p.html));
  check('admin reason shown', /Cancelled\s*\(Venue unavailable \(synthetic test row\)\)/.test(p.text));
  {
    const st = await statusTexts();
    const n = (w) => st.filter((t) => t === w).length;
    check('provider cancellation plain', n('Cancelled') === 1 && n('Abandoned') === 1 && !st.some((t) => /AFL API|provider|CD_M/i.test(t)),
      { cancelled: n('Cancelled'), abandoned: n('Abandoned') });
  }
  check('Date TBC / TBC / Venue TBC', /Date TBC/.test(p.text) && /\bTBC\b/.test(p.text) && /Venue TBC/.test(p.text));
  check('typed venue unlinked', await page.evaluate(() => [...document.querySelectorAll('td')].some((td) => td.textContent.includes('Synthetic Park') && !td.querySelector('a'))));
  {
    const labels = await page.evaluate(() => [...document.querySelectorAll('[data-fx-label]')].map((l) => ({
      italic: Boolean(l.querySelector(':scope > i')?.textContent.trim()),
      note: l.querySelector(':scope > .visually-hidden')?.textContent.trim() ?? null,
    })));
    const good = labels.filter((l) => l.italic && l.note === '(not yet decided)').length;
    check('placeholder labels italic + hidden note', labels.length >= 20 && good === labels.length, { labels: labels.length, good });
  }
  check('no played links in 2027', (await page.locator('a[href^="/matches/"]').count()) === 0);
  check('to be confirmed present', /To be confirmed/.test(p.text));
  check('no Result recorded', !/Result recorded/.test(p.text));
  // 2026: synthetic reconstruction of the real 2026 match records -> every fixture played, linked once
  p = await load('/seasons/2026/fixtures');
  const c26 = await roundCounts();
  check('2026 rounds/counts', JSON.stringify(c26) === JSON.stringify(exp.rounds2026), { got: c26, exp: exp.rounds2026 });
  const hrefs = await page.locator('a[href^="/matches/"]').evaluateAll((as) => as.map((a) => a.getAttribute('href')));
  check('2026 played links = matches, each once', hrefs.length === exp.played2026 && new Set(hrefs).size === hrefs.length, { links: hrefs.length, distinct: new Set(hrefs).size, exp: exp.played2026 });
  {
    const rows = await page.evaluate((sel) => [...document.querySelectorAll('tbody tr')].filter((tr) =>
      /Date TBC/.test(tr.querySelector(':is([data-fx-col="date"], [data-ds-col="date"])')?.textContent ?? '')).map((tr) => ({
      round: tr.closest('[id^="round-"]')?.id ?? null,
      status: tr.querySelector(sel)?.textContent.replace(/\s+/g, ' ').trim() ?? null,
      link: Boolean(tr.querySelector('a[href^="/matches/"]')),
    })), STATUS);
    check('2026 postponed never-played row stays Scheduled, Date TBC', rows.length === 1 && rows[0].round === 'round-13'
      && !rows[0].link && !/Played|Result recorded|Cancelled/i.test(rows[0].status ?? 'missing'), rows);
  }
  // empty season, not-found season
  p = await load('/seasons/2025/fixtures');
  check('2025 empty state 200', p.status === 200 && />No fixture recorded</.test(p.html), p.status);  // HTML: a design may uppercase the heading in innerText
  p = await load('/seasons/2099/fixtures');
  check('2099 404', p.status === 404, p.status);
  // season page entry point
  p = await load('/seasons/2027');
  check('season page links its fixture', (await page.locator('a[href="/seasons/2027/fixtures"]').count()) >= 1, p.status);
  p = await load('/seasons/2026');
  check('2026 season page links its fixture', (await page.locator('a[href="/seasons/2026/fixtures"]').count()) >= 1);
  p = await load('/seasons/2024');
  check('2024 season page has no fixture link', (await page.locator('a[href="/seasons/2024/fixtures"]').count()) === 0);
  // club panel
  p = await load(`/clubs/${exp.club}`);
  const panelRows = await page.locator(':is([id="upcoming-fixtures"],[id="fr-upcoming-fixtures"],[id="ca-upcoming-fixtures"]) tbody tr').count();
  check('club panel present, <= 6 rows', panelRows > 0 && panelRows <= 6, panelRows);
  check('club panel count line', /Next 6 of \d+ fixtures/i.test(p.text), p.text.match(/Next \d+ of \d+ fixtures/i)?.[0]);
  check('club panel links full fixture', (await page.locator('a[href="/seasons/2027/fixtures"]').count()) >= 1);
  // a former identity has no panel
  p = await load(`/clubs/${exp.formerClub}`);
  check('former identity has no panel', !/Upcoming fixtures/.test(p.text), exp.formerClub);
  // AFLW separation
  p = await load('/aflw');
  check('AFLW landing has no fixture link', (await page.locator('a[href*="/fixtures"]').count()) === 0, p.status);
  p = await load('/aflw/seasons');
  check('AFLW seasons index has no fixture link', (await page.locator('a[href*="/fixtures"]').count()) === 0, p.status);
  // admin-only path: unauthenticated revalidate refused
  const res = await page.request.post(`${base}/admin/fixtures/revalidate`, { data: { paths: ['/seasons/2027/fixtures'] }, maxRedirects: 0 });
  check('admin revalidate route refuses anonymous', [302, 303, 307, 401, 403, 404].includes(res.status()), res.status());
} finally {
  await browser.close();
}
r.passed = r.checks.filter((c) => c.ok).length;
r.failed = r.checks.filter((c) => !c.ok).map((c) => c.name);
writeFileSync(out, `${JSON.stringify(r, null, 1)}\n`);
console.log(JSON.stringify({ design, passed: r.passed, failed: r.failed }));
