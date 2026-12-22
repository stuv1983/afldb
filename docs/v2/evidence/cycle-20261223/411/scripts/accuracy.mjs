// Stream X (ISSUE-411): date/time accuracy of the rendered Classic 2027 fixture against the RAW provider feed.
// Independent of AFLDB's writer: local date/time recomputed here from the feed's utcStartTime + venue.timezone (Intl).
// Usage (cwd = checkout): node accuracy.mjs <base> <out.json>
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const { chromium } = createRequire(`${process.cwd()}/package.json`)('@playwright/test');
const [base, out] = process.argv.slice(2);
const feed = JSON.parse(readFileSync('data/sources/afl_api/fixtures/afl-api-2027-2026-12-22-203518/00-season-matches.json', 'utf8'));
const ids = JSON.parse(readFileSync('data/reference/afl-api-identities.json', 'utf8'));
const hist = (pid) => ids.teams[pid]?.hist ?? null;

const fmt = (iso, tz) => {
  const d = new Date(iso.replace('+0000', 'Z'));
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-AU', {
    timeZone: tz, weekday: 'short', day: 'numeric', month: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true,
  }).formatToParts(d).map((p) => [p.type, p.value]));
  const abbr = new Intl.DateTimeFormat('en-AU', { timeZone: tz, timeZoneName: 'short' }).formatToParts(d)
    .find((p) => p.type === 'timeZoneName')?.value;
  return { date: `${parts.weekday} ${parts.day} ${['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][Number(parts.month)-1]}`, time: `${parts.hour}:${parts.minute} ${parts.dayPeriod.toLowerCase()}`, abbr };
};

const expected = new Map();
for (const m of feed.matches) {
  if (m.status !== 'SCHEDULED') continue;
  const h = hist(m.home?.team?.providerId ?? m.home?.providerId);
  const a = hist(m.away?.team?.providerId ?? m.away?.providerId);
  if (!h || !a) continue;
  expected.set(`R${m.round.roundNumber}|${h}|${a}`, { ...fmt(m.utcStartTime, m.venue.timezone), venue: m.venue.name, tz: m.venue.timezone, state: m.venue.state });
}

const browser = await chromium.launch();
const page = await browser.newPage();
await page.goto(`${base}/seasons/2027/fixtures`, { waitUntil: 'networkidle' });
const rows = await page.evaluate(() => [...document.querySelectorAll('section[id^="round-"]')].flatMap((sec) =>
  [...sec.querySelectorAll('tbody tr')].map((tr) => {
    const cell = (k) => tr.querySelector(`[data-fx-col="${k}"]`)?.textContent?.replace(/\s+/g, ' ').trim() ?? null;
    return { round: sec.id, date: cell('date'), time: cell('time'), home: cell('home'), away: cell('away'), venue: cell('venue'), status: cell('status') };
  })));
await browser.close();

const result = { feedScheduled: expected.size, rendered: rows.length, matched: 0, mismatches: [], unmatchedFeed: [], zoneCases: {} };
const seen = new Set();
for (const r of rows) {
  const n = /^round-(\d+)$/.exec(r.round)?.[1];
  if (!n) continue;
  const key = `R${n}|${r.home}|${r.away}`;
  const e = expected.get(key);
  if (!e) continue;
  seen.add(key);
  result.matched += 1;
  // ZONES=1: the synthetic zone demo (venues.state set from the feed's venue time zone); the label is the feed zone's own abbreviation
  const wantTime = process.env.ZONES === '1' ? `${e.time} ${e.abbr}` : `${e.time} local time`;
  if (r.date !== e.date || r.time !== wantTime) result.mismatches.push({ key, rendered: { date: r.date, time: r.time }, expected: { date: e.date, time: wantTime, tz: e.tz } });
  result.zoneCases[`${e.tz} ${e.abbr}`] = (result.zoneCases[`${e.tz} ${e.abbr}`] ?? 0) + 1;
}
for (const k of expected.keys()) if (!seen.has(k)) result.unmatchedFeed.push(k);
writeFileSync(out, `${JSON.stringify(result, null, 1)}\n`);
console.log(JSON.stringify({ feedScheduled: result.feedScheduled, rendered: result.rendered, matched: result.matched, mismatches: result.mismatches.length, unmatchedFeed: result.unmatchedFeed.length, zones: result.zoneCases }));
