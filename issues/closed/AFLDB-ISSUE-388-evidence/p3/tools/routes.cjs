// deploy | ISSUE-388 P3 route instances shared by every kit tool
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
'use strict';
// ISSUE-388 P3 (plan 3, from p3/instances.json looked up read-only on afldb_dev 10 Dec 2026, R7-388-14): the one list of route
// instances every kit tool reads, so html-compare, seo-compare, body-witness, fr-fit, css-bytes, classic-font-check and the
// Playwright capture env (AFLDB_E2E_CAPTURE_ROUTES) can never disagree about what a P3 pass covers.
//   group   p3 = the ten P3 routes' instances; p2 = the P2 routes (kept for E1: Classic must still equal base on them)
//   pageId  the data-ds-page value a design presentation of the route carries (plan 8.2 / artefact 3.7), null when none
//   expect  the status the capture spec asserts (a number, as the spec requires); expectAny: statuses the HTTP tools accept
//   noCapture  true for a redirect: HTTP tools compare it, the capture spec is not given it (it follows the redirect itself)
//   widths  capture widths when not all three
// Statuses of the compare states and the redirect are the instance lookup's expectation, confirmed by S4a on the base build
// (an unexpected status is reported by every HTTP tool as an error naming the route, never silently accepted).
const P3 = [
  // /seasons
  ['seasons-index', '/seasons', 'seasons-index'],
  ['seasons-year-min', '/seasons?year_min=1990', 'seasons-index'],
  ['seasons-empty', '/seasons?league=AFL&year_max=1950', 'seasons-index'],
  ['seasons-from-redirect', '/seasons?from=1990', null, { expect: 307, expectAny: [307, 308], noCapture: true }],
  // /seasons/[year]
  ['season-1964', '/seasons/1964', 'season-year'],
  ['season-1911', '/seasons/1911', 'season-year'],
  ['season-1999', '/seasons/1999', 'season-year'],
  // /clubs and /clubs/[slug]
  ['clubs-index', '/clubs', 'clubs-index'],
  ['club-fitzroy', '/clubs/fitzroy', 'club-hub'],
  ['club-footscray', '/clubs/footscray', 'club-hub'],
  ['club-kangaroos', '/clubs/kangaroos', 'club-hub'],
  ['club-brisbane-lions', '/clubs/brisbane-lions', 'club-hub'],
  ['club-sydney', '/clubs/sydney', 'club-hub'],
  ['club-western-bulldogs', '/clubs/western-bulldogs', 'club-hub'],
  ['club-university', '/clubs/university', 'club-hub'],
  // /clubs/compare: landing, unselected (one slug), compared, same subject, invalid
  ['club-compare-landing', '/clubs/compare', 'club-compare'],
  ['club-compare-unselected', '/clubs/compare?club1=carlton', 'club-compare'],
  ['club-compare-compared', '/clubs/compare?club1=carlton&club2=collingwood', 'club-compare'],
  ['club-compare-same', '/clubs/compare?club1=carlton&club2=carlton', 'club-compare'],
  ['club-compare-invalid', '/clubs/compare?club1=carlton&club2=not-a-club-zz', 'club-compare'],
  // /venues and /venues/[slug]
  ['venues-index', '/venues', 'venues-index'],
  ['venues-empty', '/venues?q=zzzzqx', 'venues-index'],
  ['venue-mcg', '/venues/melbourne-cricket-ground', 'venue'],
  ['venue-toorak-park', '/venues/toorak-park', 'venue'],
  ['venue-corio-oval', '/venues/corio-oval', 'venue'],
  // /coaches and /coaches/[slug]
  ['coaches-index', '/coaches', 'coaches-index'],
  ['coach-dan-minogue', '/coaches/dan-minogue-20', 'coach'],
  ['coach-dan-minogue-geelong', '/coaches/dan-minogue-20?opponent=geelong', 'coach'],
  ['coach-dan-minogue-unknown-opponent', '/coaches/dan-minogue-20?opponent=not-a-club-zz', 'coach'],
  ['coach-josh-carr-zero-games', '/coaches/josh-carr-243', 'coach'],
  // /coaches/compare: landing, half pair, compared, same subject, invalid
  ['coach-compare-landing', '/coaches/compare', 'coach-compare'],
  ['coach-compare-unselected', '/coaches/compare?a=1', 'coach-compare'],
  ['coach-compare-compared', '/coaches/compare?a=1&b=3', 'coach-compare'],
  ['coach-compare-same', '/coaches/compare?a=1&b=1', 'coach-compare'],
  ['coach-compare-invalid', '/coaches/compare?a=1&b=2147483647', 'coach-compare'],
];
// P2 instances (p2/instances.json; ids 'home' and 'player-profile' are the two the P2 ISR proof asserted, the rest are not
// witnessed by id in P3).
const P2 = [
  ['home', '/', 'home'],
  ['player-martin-leslie', '/players/martin-leslie-9175', 'player-profile'],
  ['player-jack-dyer', '/players/jack-dyer-6244', 'player-profile'],
  ['matches-martin-leslie', '/players/martin-leslie-9175/matches', null],
  ['matches-jack-dyer', '/players/jack-dyer-6244/matches', null],
  ['draft', '/draft', null],
  ['draft-1986', '/draft/1986', null],
  ['draft-1996', '/draft/1996', null, { widths: [1440, 390] }],
  ['unmatched', '/afldb-design-check-404', null, { expect: 404 }],
];
const make = (group) => ([name, p, pageId, extra]) => ({
  name, path: p, audience: 'public', expect: 200, group, pageId, ...(extra || {}),
});
const ROUTES = [...P3.map(make('p3')), ...P2.map(make('p2'))];
const pick = (group) => (group === 'all' || !group ? ROUTES : ROUTES.filter((r) => r.group === group));
// The shape the Playwright capture spec parses from AFLDB_E2E_CAPTURE_ROUTES (name, path, audience, expect, optional widths).
// group 'banner' (plan 8.4): the ONE consent-unanswered pass per design, `/seasons/1964` at 1440 and 390 (banner placement only).
// group 'unmatched' (S4a, E7 item 4): only the P2 `unmatched` route (/afldb-design-check-404), run through the P2 routes pass, because
// the p3 group does not carry it and the p3 passes do not assert the unmatched-URL hydration verdict.
const capture = (group) => (group === 'banner'
  ? [{ name: 'season-1964', path: '/seasons/1964', audience: 'public', expect: 200, widths: [1440, 390] }]
  : pick(group === 'unmatched' ? 'p2' : group).filter((r) => !r.noCapture && (group !== 'unmatched' || r.name === 'unmatched')).map((r) => {
  const o = { name: r.name, path: r.path, audience: r.audience, expect: r.expect };
  if (r.widths) o.widths = r.widths;
  return o;
}));
const accepts = (r) => r.expectAny || [r.expect];
module.exports = { ROUTES, pick, capture, accepts };

if (require.main === module) {
  // node routes.cjs capture|full [p3|p2|all]  -> one JSON line (shell use)
  const [mode, group] = process.argv.slice(2);
  if (mode === 'capture') process.stdout.write(JSON.stringify(capture(group || 'p3')));
  else if (mode === 'full') process.stdout.write(JSON.stringify(pick(group || 'all')));
  else { console.error('usage: node routes.cjs capture|full [p3|p2|all]'); process.exit(2); }
}
