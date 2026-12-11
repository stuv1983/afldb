// deploy | ISSUE-388 P4 route instances shared by every kit tool
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
'use strict';
// ISSUE-388 P4 (plan 5 and 15, from p4/instances.json looked up read-only on afldb_dev 11 Dec 2026): the one list of route
// instances every kit tool reads, so html-compare, seo-compare, body-witness, fr-fit, css-bytes, classic-font-check and the
// Playwright capture env (AFLDB_E2E_CAPTURE_ROUTES) can never disagree about what a P4 pass covers. Adapted from p3/tools/routes.cjs.
//   group   p4 = the fourteen P4 routes' instances; p4-profile = the P2 profile instances for P4-I-1 (d), the cross-route player,
//           the P4-I-15 control and the R9-388-11 recaptures; p3 and p2 = kept for E1 (Classic must still equal base on them);
//           banner = the one consent-unanswered pass; unmatched = the P2 unmatched URL (E7 item 4).
//           `p4all` = p4 + p4-profile. Any other comma list (`p4,p3`) is a union of groups.
//           `all` = every group, one entry per PATH (first wins, order p3, p2, p4, p4-profile): a path that two groups carry
//           (the control, the 1911 recapture, the CA coach recapture) is measured once by the HTTP tools; the p4-profile
//           capture pass still names them (capture('p4-profile')).
//   pageId  the data-ds-page value a design presentation of the route carries (plan 8.2 / artefact 3.7), null when none
//   absentPageId  a 404 or redirect route that must NOT carry that id (E5 (c): status 404, design frame present, no body id)
//   expect  the status the capture spec asserts (a number, as the spec requires); expectAny: statuses the HTTP tools accept
//   location  the redirect Location a 308 must answer (compared by path and query, so an absolute URL on loopback also passes)
//   noCapture  true for a redirect: HTTP tools compare it, the capture spec is not given it (it follows the redirect itself)
//   widths  capture widths. Default for a P4 instance is 1440 and 390; `F` marks the ONE instance per route that also runs 834
//           (plan 6: every instance at 1440 and 390, 834 one per route). Instances of the other groups run all three as in P3.
//   onlyDesign  a design-specific recapture: capture(group, design) omits it for the other designs
//   seo     expectations declared for seo-compare (R9-388-06), checked on Classic AND on each design: jsonLd 'absent' means no
//           ItemList object; robots 'noindex' means the robots meta contains noindex. Everything else is compared to Classic.
// Statuses of the compare states and the redirects are the instance lookup's expectation, confirmed by S4a on the base build
// (an unexpected status is reported by every HTTP tool as an error naming the route, never silently accepted).
const F = { full: true };
const NI = { seo: { jsonLd: 'absent', robots: 'noindex' } };
const NOLD = { seo: { jsonLd: 'absent' } };
const nf = (pageId) => ({ expect: 404, absentPageId: pageId });
const redirect = (location) => ({ expect: 308, expectAny: [308], noCapture: true, location });
const P4 = [
  // /records
  ['records-index', '/records', 'records-index', F],
  // /records/[category]: career, single-match (round column), season, filtered with rows, empty filter, unknown (404)
  ['record-most-goals', '/records/most-goals', 'record-category', F],
  ['record-most-brownlow-votes', '/records/most-brownlow-votes', 'record-category'],
  ['record-most-goals-in-a-game', '/records/most-goals-in-a-game', 'record-category', NOLD],
  ['record-most-disposals-in-a-game', '/records/most-disposals-in-a-game', 'record-category', NOLD],
  ['record-most-goals-in-a-season', '/records/most-goals-in-a-season', 'record-category'],
  ['record-most-goals-club', '/records/most-goals?club=collingwood', 'record-category', NI],
  ['record-most-goals-empty', '/records/most-goals?q=zzzzqx', 'record-category'],
  ['record-unknown', '/records/not-a-record-zz', null, nf('record-category')],
  // the four static record pages
  ['records-after-siren', '/records/after-the-siren', 'records-after-siren', F],
  ['records-coaches', '/records/coaches', 'records-coaches', F],
  ['records-family', '/records/family', 'records-family', F],
  ['records-father-son', '/records/father-son', 'records-father-son', F],
  // /records/first-kick-goal: default (asides, highlight tiles), a filter with rows, an empty filter
  ['records-first-kick-goal', '/records/first-kick-goal', 'records-first-kick-goal', F],
  ['records-first-kick-goal-geelong', '/records/first-kick-goal?club=geelong', 'records-first-kick-goal'],
  ['records-first-kick-goal-empty', '/records/first-kick-goal?q=zzzzqx', 'records-first-kick-goal'],
  // /awards and /awards/[slug]
  ['awards-index', '/awards', 'awards-index', F],
  ['award-rising-star', '/awards/rising-star', 'award', F],
  ['award-coleman', '/awards/coleman', 'award'],
  ['award-22-under-22', '/awards/22-under-22', 'award'],
  ['award-rising-star-empty', '/awards/rising-star?q=zzzzqx', 'award'],
  ['award-unknown', '/awards/not-an-award-zz', null, nf('award')],
  ['award-brownlow-medal-redirect', '/awards/brownlow-medal', null, redirect('/brownlow')],
  // /awards/[slug]/[season]
  ['award-season-rising-star-2013', '/awards/rising-star/2013', 'award-season', F],
  ['award-season-rising-star-2026', '/awards/rising-star/2026', 'award-season'],
  ['award-season-22-under-22-2026', '/awards/22-under-22/2026', 'award-season'],
  ['award-season-aflca-best-young-player-2025', '/awards/aflca-best-young-player/2025', 'award-season'],
  ['award-season-brownlow-medal-2003-redirect', '/awards/brownlow-medal/2003', null, redirect('/brownlow/2003')],
  ['award-season-unknown-1900', '/awards/rising-star/1900', null, nf('award-season')],
  // /brownlow (two independent filter forms) and /brownlow/[year]
  ['brownlow-index', '/brownlow', 'brownlow-index', F],
  ['brownlow-index-club', '/brownlow?club=collingwood', 'brownlow-index'],
  ['brownlow-index-leaders-empty', '/brownlow?lq=zzzzqx', 'brownlow-index'],
  ['brownlow-index-winners-empty', '/brownlow?q=zzzzqx', 'brownlow-index'],
  ['brownlow-2003', '/brownlow/2003', 'brownlow-year', F],
  ['brownlow-2026', '/brownlow/2026', 'brownlow-year'],
  ['brownlow-1924', '/brownlow/1924', 'brownlow-year'],
  ['brownlow-1942-no-medal', '/brownlow/1942', null, nf('brownlow-year')],
  // /hall-of-fame
  ['hall-of-fame', '/hall-of-fame', 'hall-of-fame', F],
  ['hall-of-fame-empty', '/hall-of-fame?q=zzzzqx', 'hall-of-fame'],
  // /honour-teams/[slug]
  ['honour-team-afl-vfl-century', '/honour-teams/afl-vfl-team-of-the-century', 'honour-team', F],
  ['honour-team-queensland-20th', '/honour-teams/queensland-team-of-the-20th-century', 'honour-team'],
  ['honour-team-unknown', '/honour-teams/not-a-team-zz', null, nf('honour-team')],
];
// P4-I-1 (d), P4-I-2 cross-route check, P4-I-15 control, R9-388-11 recaptures (plan 15.1). The profile pages are P2 bodies.
const P4_PROFILE = [
  ['profile-dick-reynolds-no-medal', '/players/dick-reynolds-3786', 'player-profile', { widths: [1440, 390] }],
  ['profile-scott-pendlebury-polled-0', '/players/scott-pendlebury-11724', 'player-profile', { widths: [1440, 390] }],
  ['profile-patrick-voss-first-kick-aside', '/players/patrick-voss-10252', 'player-profile', { widths: [1440, 390] }],
  ['control-martin-leslie', '/players/martin-leslie-9175', 'player-profile', { widths: [1440, 834, 390] }],
  ['recapture-sd-season-1911', '/seasons/1911', 'season-year', { widths: [1440, 390], onlyDesign: 'stats-desk' }],
  ['recapture-ca-coach-dan-minogue', '/coaches/dan-minogue-20', 'coach', { widths: [1440], onlyDesign: 'club-archive' }],
];
// The P3 instances (p3/instances.json), kept for E1: Classic must still equal base on them.
const P3 = [
  ['seasons-index', '/seasons', 'seasons-index'],
  ['seasons-year-min', '/seasons?year_min=1990', 'seasons-index'],
  ['seasons-empty', '/seasons?league=AFL&year_max=1950', 'seasons-index'],
  ['seasons-from-redirect', '/seasons?from=1990', null, { expect: 307, expectAny: [307, 308], noCapture: true }],
  ['season-1964', '/seasons/1964', 'season-year'],
  ['season-1911', '/seasons/1911', 'season-year'],
  ['season-1999', '/seasons/1999', 'season-year'],
  ['clubs-index', '/clubs', 'clubs-index'],
  ['club-fitzroy', '/clubs/fitzroy', 'club-hub'],
  ['club-footscray', '/clubs/footscray', 'club-hub'],
  ['club-kangaroos', '/clubs/kangaroos', 'club-hub'],
  ['club-brisbane-lions', '/clubs/brisbane-lions', 'club-hub'],
  ['club-sydney', '/clubs/sydney', 'club-hub'],
  ['club-western-bulldogs', '/clubs/western-bulldogs', 'club-hub'],
  ['club-university', '/clubs/university', 'club-hub'],
  ['club-compare-landing', '/clubs/compare', 'club-compare'],
  ['club-compare-unselected', '/clubs/compare?club1=carlton', 'club-compare'],
  ['club-compare-compared', '/clubs/compare?club1=carlton&club2=collingwood', 'club-compare'],
  ['club-compare-same', '/clubs/compare?club1=carlton&club2=carlton', 'club-compare'],
  ['club-compare-invalid', '/clubs/compare?club1=carlton&club2=not-a-club-zz', 'club-compare'],
  ['venues-index', '/venues', 'venues-index'],
  ['venues-empty', '/venues?q=zzzzqx', 'venues-index'],
  ['venue-mcg', '/venues/melbourne-cricket-ground', 'venue'],
  ['venue-toorak-park', '/venues/toorak-park', 'venue'],
  ['venue-corio-oval', '/venues/corio-oval', 'venue'],
  ['coaches-index', '/coaches', 'coaches-index'],
  ['coach-dan-minogue', '/coaches/dan-minogue-20', 'coach'],
  ['coach-dan-minogue-geelong', '/coaches/dan-minogue-20?opponent=geelong', 'coach'],
  ['coach-dan-minogue-unknown-opponent', '/coaches/dan-minogue-20?opponent=not-a-club-zz', 'coach'],
  ['coach-josh-carr-zero-games', '/coaches/josh-carr-243', 'coach'],
  ['coach-compare-landing', '/coaches/compare', 'coach-compare'],
  ['coach-compare-unselected', '/coaches/compare?a=1', 'coach-compare'],
  ['coach-compare-compared', '/coaches/compare?a=1&b=3', 'coach-compare'],
  ['coach-compare-same', '/coaches/compare?a=1&b=1', 'coach-compare'],
  ['coach-compare-invalid', '/coaches/compare?a=1&b=2147483647', 'coach-compare'],
];
// P2 instances (p2/instances.json; ids 'home' and 'player-profile' are the two the P2 ISR proof asserted).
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
const make = (group) => ([name, p, pageId, extra]) => {
  const { full, ...rest } = extra || {};
  const o = { name, path: p, audience: 'public', expect: 200, group, pageId, ...rest };
  if (group === 'p4' && !full && !o.widths) o.widths = [1440, 390];
  return o;
};
// Order matters for `all` (first path wins): p3 and p2 first so their capture keys (name__WxH__theme) stay the P1.0/P3 names.
const ROUTES = [...P3.map(make('p3')), ...P2.map(make('p2')), ...P4.map(make('p4')), ...P4_PROFILE.map(make('p4-profile'))];
const GROUPS = { p4all: ['p4', 'p4-profile'] };
const dedupe = (rs) => { const seen = new Set(); return rs.filter((r) => (seen.has(r.path) ? false : (seen.add(r.path), true))); };
const pick = (group) => {
  if (group === 'all' || !group) return dedupe(ROUTES);
  const gs = String(group).split(',').flatMap((g) => GROUPS[g] || [g]);
  return ROUTES.filter((r) => gs.includes(r.group));
};
// The shape the Playwright capture spec parses from AFLDB_E2E_CAPTURE_ROUTES (name, path, audience, expect, optional widths).
// group 'banner': the ONE consent-unanswered pass per design, `/brownlow/2003` (a P4 route, an accepted year: P4-I-14) at 1440 and 390 (banner
// placement only). The P4 capture spec carries the same route as a constant (BANNER_ROUTE), so this entry and the spec cannot drift apart.
// group 'unmatched' (E7 item 4): only the P2 `unmatched` route (/afldb-design-check-404), run through the P2 routes pass.
// `design` (optional): drops a recapture that belongs to another design (onlyDesign).
// group 'all-no-route-404' (S4a fix, 11 Dec 2026): `all` without the five route-level 404 instances (absentPageId). Those answers are the framework
// error shell (`<html id="__next_error__">`, no data-theme) on the base build as well, so the P1a/P1b Classic routes test cannot pass them; the
// P4 passes and the HTTP tools still carry them. Used only by the two P1a/P1b invocations of run.sh pw-classic.
const capture = (group, design) => (group === 'banner'
  ? [{ name: 'brownlow-2003', path: '/brownlow/2003', audience: 'public', expect: 200, widths: [1440, 390] }]
  : pick(group === 'unmatched' ? 'p2' : group === 'all-no-route-404' ? 'all' : group)
    .filter((r) => !r.noCapture && (group !== 'unmatched' || r.name === 'unmatched') && (group !== 'all-no-route-404' || !r.absentPageId) && (!design || !r.onlyDesign || r.onlyDesign === design))
    .map((r) => {
      const o = { name: r.name, path: r.path, audience: r.audience, expect: r.expect };
      if (r.widths) o.widths = r.widths;
      return o;
    }));
const accepts = (r) => r.expectAny || [r.expect];
// A redirect route declares its Location; compared by path and query so a relative or a loopback-absolute Location both pass.
const locationOk = (r, loc) => {
  if (!r.location) return true;
  if (!loc) return false;
  try { const u = new URL(loc, 'http://loopback.invalid'); return `${u.pathname}${u.search}` === r.location; } catch { return false; }
};
module.exports = { ROUTES, pick, capture, accepts, locationOk };

if (require.main === module) {
  // node routes.cjs capture|full [p4|p4-profile|p4all|p3|p2|all|banner|unmatched|<a,b>] [design]  -> one JSON line (shell use)
  const [mode, group, design] = process.argv.slice(2);
  if (mode === 'capture') process.stdout.write(JSON.stringify(capture(group || 'p4', design || undefined)));
  else if (mode === 'full') process.stdout.write(JSON.stringify(pick(group || 'all')));
  else { console.error('usage: node routes.cjs capture|full [p4|p4-profile|p4all|p3|p2|all|banner|unmatched] [design]'); process.exit(2); }
}
