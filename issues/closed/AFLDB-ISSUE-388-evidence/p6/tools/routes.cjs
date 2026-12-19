// deploy | ISSUE-388 P6 route instances shared by every kit tool
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
'use strict';
// ISSUE-388 P6 (plan 5 and 6, from p6/instances.json looked up read-only on afldb_dev 15 Dec 2026; the P5 groups below are kept for E1 and E11): the one list of
// route instances every kit tool reads, so html-compare, seo-compare, body-witness, fr-fit, css-bytes, classic-font-check, probe-overflow and the Playwright capture
// env (AFLDB_E2E_CAPTURE_ROUTES) can never disagree about what a pass covers. Adapted from p5/tools/routes.cjs; the P2-P5 fields keep their meaning.
//   P6 groups (built from p6/instances.json `p6_routes`, never written by hand):
//           p6 = the AFLW (/aflw and its nine children, with filtered, empty, error, redirect and 404 instances), /about, /privacy and the not-found instances;
//           p6-baseline = the two staff pages of the 13 baseline routes that an anonymous GET can compare (/beta, /admin/login; HTML compare only, noCapture);
//           p6all = p6 + p6-baseline;
//           p6e1 = the P6 E1 set: the 13 baseline routes (11 anonymous: home, player, club, season, no-match search, about, privacy, unmatched, /aflw, /beta,
//           /admin/login; /admin and /admin/settings need an admin session and are covered by E10, never by an anonymous GET) plus every P6 instance, one entry per PATH.
//           Select it as `routes.cjs capture|full p6e1`, or as the group argument of html-compare (`run.sh html p6e1`). `all` now also holds the P6 groups.
//   instances.json is read from <tools>/../instances.json (the evidence path), else <tools>/instances.json (the host kit keeps tools flat), else
//   AFLDB_P6_INSTANCES_FILE; none found = the loader refuses (copy p6/instances.json beside the tools on the host, like p5-nl.json).
//   group   p5 = the eight P5 routes' instances that DO NOT write nl_search_log (plus /advanced-search, redirect-only);
//           p5-nl = the instances the orchestrator fills after the logging lookups (see below) plus the one known `no results` instance;
//           p5all = p5 + p5-nl; p4, p4-profile, p3, p2 = kept for E1 (Classic must still equal base on them); banner = the one
//           consent-unanswered pass per design (`/search`, 1440 and 390); unmatched = the P2 unmatched URL (E7 item 4).
//           `all` = every group, one entry per PATH (first wins, order p3, p2, p4, p4-profile, p5, p5-nl); `all-nolog` = `all` without a logging
//           instance (the volume reduction for the tools that do not need an NL page: css-bytes). Any comma list (`p5,p4`) is a union of groups.
//   pageId  the data-ds-page value a design presentation of the route carries, null when none (redirect, 404)
//   absentPageId  a 404 or redirect route that must NOT carry that id (E5 (c): status 404, design frame present, no body id)
//   expect  the status the capture spec asserts; expectAny: statuses the HTTP tools accept; location: the redirect Location a 3xx must answer
//   noCapture  true for a redirect (HTTP tools compare it, the capture spec is not given it)
//   widths  1440 and 390 for every P5 instance; `F` marks the ONE instance per route that also runs 834 (plan 6)
//   state   the EXPECTED /search STATE (search-states.cjs): every reader asserts it before it compares; a /search instance without one fails
//   logging computed by isLoggingSearch(path) (lib-telemetry.cjs), never written by hand: true when a render writes an nl_search_log row
//   seo     expectations for seo-compare: jsonLd 'absent' (no ItemList), robots 'noindex', h1 'none' (the qualifying-matches empty state has no h1)
// p5-nl.json (p5/p5-nl.json, else the kit dir, else AFLDB_P5_NL_FILE; none found = the loader refuses): a JSON array the orchestrator writes after the logging lookups on the base build, each entry
//   { name, path, state: { kind, q?, headline?, refine?, intentText?, headlinePrefix? }, pageId?, full?: true, widths?: [..], expect?, seo? }
//   kinds no-results, unanswerable, nl-answer, legacy-player, legacy-club and intent MUST be logging URLs; none, below-min, aflw-none, aflw-results
//   and qm-* must NOT be. A mismatch throws when the file is loaded (it would break the ledger reconciliation). Reserved cold ids (the two cold
//   matches 12906 and 14154, the cold player slugs) are never listed here: E8 must be their first load.
const fs = require('node:fs');
const path = require('node:path');
const { isLoggingSearch } = require('./lib-telemetry.cjs');
const { KINDS } = require('./search-states.cjs');

const F = { full: true };
const NI = { seo: { jsonLd: 'absent', robots: 'noindex' } };
const NOLD = { seo: { jsonLd: 'absent' } };
const nf = (pageId) => ({ expect: 404, absentPageId: pageId });
const redirect = (location, any = [308]) => ({ expect: any[0], expectAny: any, noCapture: true, ...(location ? { location } : {}) });
const st = (state, extra) => ({ state, ...(extra || {}) });
// Grid Solver boards: the same JSON the P5 lookup recorded (tests/grid-solver-spec.test.ts), as unpadded base64url.
const board = (rows, cols) => Buffer.from(JSON.stringify({ rows: rows.map(([builder, params]) => ({ builder, params })), cols: cols.map(([builder, params]) => ({ builder, params })), order: 'games_asc' })).toString('base64url');
const COLS = [['played_in_decade', { decade: '1990' }], ['played_in_decade', { decade: '2000' }], ['played_in_decade', { decade: '2010' }]];
const GRID_DEFAULT = board([['career_games_min', { games: '50' }], ['career_games_min', { games: '150' }], ['career_games_min', { games: '300' }]], COLS);
const GRID_EMPTY_AXIS = board([['debuted_between', { from: '1', to: '1' }], ['career_games_min', { games: '150' }], ['career_games_min', { games: '300' }]], COLS);
// V4 (13 Dec 2026, review FIX-1/FIX-2 regression coverage): a board whose row 1 is the catalogue's longest row question (src/search/grid-solver-spec.ts:286,
// `single_game_stat_multi_club_min`, parameter keys stat, x, clubs; 69 characters with its parameters). Exported for the capture spec's long-row check; it is
// NOT a route instance (not in P5, so the frame counts, instances.json and the routes self-test are unchanged) and it is not a /search URL (no logging).
const GRID_LONG_ROW = board([['single_game_stat_multi_club_min', { stat: 'goals', x: '1', clubs: '2' }], ['career_games_min', { games: '150' }], ['career_games_min', { games: '300' }]], COLS);
// M1-B (13 Dec 2026, O-6 / R15-388-02): the same catalogue question as COLUMN 3 (rows are the default career-games rows), so the capture spec's long-row check and the
// kit probe P9 can show a long column head wraps beside the pinned row question. Exported beside GRID_LONG_ROW; like it, NOT a route instance and not a /search URL.
const GRID_LONG_COL = board([['career_games_min', { games: '50' }], ['career_games_min', { games: '150' }], ['career_games_min', { games: '300' }]], [COLS[0], COLS[1], ['single_game_stat_multi_club_min', { stat: 'goals', x: '1', clubs: '2' }]]);
const MS = '/match-search?search=1';
const MS_BOTH = `${MS}&club=collingwood,carlton&club_match=both`;
// The reserved cold match ids (never loaded before E8) and the cold slugs live in instances.json; they are NOT route instances.
const RESERVED_COLD_MATCH_IDS = [12906, 14154];

const P5 = [
  // /search (non-logging states only: no q, below the minimum, AFLW with no result)
  ['search-none', '/search', 'search', st({ kind: 'none' }, F)],
  ['search-below-min', '/search?q=a', 'search', st({ kind: 'below-min', q: 'a' })],
  ['search-aflw-empty', '/search?q=zzqxv&scope=aflw', 'search', st({ kind: 'aflw-none' })],
  // /search/qualifying-matches: the two 404 forms need no plan token (a harvested token goes to p5-nl.json)
  ['qm-bare-404', '/search/qualifying-matches', null, nf('search-qualifying-matches')],
  ['qm-malformed-404', '/search/qualifying-matches?plan=not-a-token&club=collingwood', null, nf('search-qualifying-matches')],
  // /advanced-search is redirect-only: no page id, no design body (P5-I-2)
  ['advanced-search-bare', '/advanced-search', null, redirect('/players')],
  ['advanced-search-params', '/advanced-search?games_min=100&games_max=300&club=collingwood,carlton&sort=goals&page=2', null,
    redirect('/players?games_min=100&games_max=300&club=collingwood&sort=goals&page=2')],
  // /match-search: examples, the four example links, rows, none, error, notice, two clubs, past the end
  ['ms-examples', '/match-search', 'match-search', F],
  ['ms-example-1', `${MS}&margin_min=1&margin_max=5&low_score_min=100&outcome=decided&sort=margin_asc`, 'match-search'],
  ['ms-example-2', `${MS}&outcome=draw&total_score_min=200&sort=total_desc`, 'match-search'],
  ['ms-example-3', `${MS}&match_type=finals&margin_max=6&sort=margin_asc`, 'match-search'],
  ['ms-example-4', `${MS}&high_score_min=180&sort=high_score_desc`, 'match-search'],
  ['ms-filtered', `${MS}&season_min=2000&season_max=2005&margin_max=10`, 'match-search'],
  ['ms-no-result', `${MS}&margin_min=300&low_score_min=200`, 'match-search'],
  ['ms-error', `${MS}&margin_min=50&margin_max=10`, 'match-search'],
  ['ms-notice', `${MS}&season_min=1800&season_max=1950&margin_max=5`, 'match-search'],
  ['ms-two-clubs', MS_BOTH, 'match-search'],
  ['ms-past-end', `${MS_BOTH}&page=7`, null, redirect(null, [307, 308])],
  // /players
  ['players-default', '/players', 'players-index', F],
  ['players-page-2', '/players?page=2', 'players-index'],
  ['players-page-268-null-clubs', '/players?page=268', 'players-index'],
  ['players-past-end', '/players?page=269', null, redirect(null, [307, 308])],
  ['players-name-smith', '/players?name=smith', 'players-index'],
  ['players-games-min-300', '/players?games_min=300', 'players-index'],
  ['players-club-season', '/players?club=collingwood&season=2010', 'players-index'],
  ['players-none-name', '/players?name=zzzzqx', 'players-index'],
  ['players-none-games', '/players?games_min=500', 'players-index'],
  ['players-filter-error', '/players?games_min=300&games_max=100', 'players-index'],
  ['players-sort-brownlow-asc', '/players?sort=brownlow_votes&dir=asc', 'players-index'],
  // /players/compare: pick, same player, pre-1965 pair, modern pair (+ rel, basis), cross-era gaps, no linked honours
  ['compare-pick', '/players/compare', 'players-compare', F],
  ['compare-same', '/players/compare?a=6244&b=6244', 'players-compare'],
  ['compare-pre1965', '/players/compare?a=6244&b=3786', 'players-compare'],
  ['compare-modern', '/players/compare?a=2604&b=10244', 'players-compare'],
  ['compare-modern-teammates', '/players/compare?a=2604&b=10244&rel=teammates', 'players-compare'],
  ['compare-modern-opponents', '/players/compare?a=2604&b=10244&rel=opponents', 'players-compare'],
  ['compare-modern-per-game', '/players/compare?a=2604&b=10244&basis=per_game', 'players-compare'],
  ['compare-modern-best', '/players/compare?a=2604&b=10244&basis=best', 'players-compare'],
  ['compare-cross-era', '/players/compare?a=6244&b=11724', 'players-compare'],
  ['compare-no-honours', '/players/compare?a=2604&b=2468', 'players-compare'],
  // /matches/[id]: pre-1965 NULL stats, 1931 BV with NULL stats, E8 witnesses, draw, NULL attendance, five 404 forms
  ['match-4866-pre1965', '/matches/4866', 'match', F],
  ['match-2762-bv-null-stats', '/matches/2762', 'match'],
  ['match-16726-bv-full', '/matches/16726', 'match'],
  ['match-16838-grand-final', '/matches/16838', 'match'],
  ['match-9524-draw', '/matches/9524', 'match'],
  ['match-15973-null-attendance', '/matches/15973', 'match'],
  ['match-leading-zero-404', '/matches/04866', null, nf('match')],
  ['match-zero-404', '/matches/0', null, nf('match')],
  ['match-trailing-text-404', '/matches/4866abc', null, nf('match')],
  ['match-oversized-404', '/matches/2147483648', null, nf('match')],
  ['match-unknown-404', '/matches/18275', null, nf('match')],
  // /venues/[slug]/matches
  ['venue-mcg-p1', '/venues/melbourne-cricket-ground/matches', 'venue-matches', F],
  ['venue-mcg-p2', '/venues/melbourne-cricket-ground/matches?page=2', 'venue-matches'],
  ['venue-mcg-last', '/venues/melbourne-cricket-ground/matches?page=33', 'venue-matches'],
  ['venue-victoria-park-p7', '/venues/victoria-park/matches?page=7', 'venue-matches'],
  ['venue-victoria-park-p8-all-null-crowd', '/venues/victoria-park/matches?page=8', 'venue-matches'],
  ['venue-noncanonical-308', '/venues/Victoria-Park/matches', null, redirect('/venues/victoria-park/matches')],
  ['venue-unknown-404', '/venues/not-a-venue-zz/matches', null, nf('venue-matches')],
  // /grid-solver: the effective audience on afldb_dev is public (plan 15.3); anonymous instances
  ['grid-default', '/grid-solver', 'grid-solver', F],
  ['grid-solved', `/grid-solver?g=${GRID_DEFAULT}`, 'grid-solver'],
  ['grid-empty-axis', `/grid-solver?g=${GRID_EMPTY_AXIS}&cell=0-0`, 'grid-solver'],
  ['grid-drilldown-p2', `/grid-solver?g=${GRID_DEFAULT}&cell=0-0&page=2`, 'grid-solver'],
];

// The p5-nl group: one known instance (q=zzqxv is the P1.0 baseline no-result query) plus the file the orchestrator writes.
const P5_NL_BUILTIN = [['search-no-results', '/search?q=zzqxv', 'search', st({ kind: 'no-results', q: 'zzqxv' })]];
const LOGGING_KINDS = ['no-results', 'unanswerable', 'nl-answer', 'legacy-player', 'legacy-club', 'intent'];
const pageIdOf = (p) => { const x = p.split('?')[0].replace(/\/+$/, ''); return x === '/search' ? 'search' : x === '/search/qualifying-matches' ? 'search-qualifying-matches' : null; };
// E1-early F-006: the evidence path first (p5/p5-nl.json, one level above p5/tools), then the tools directory itself (the host kit keeps tools flat),
// then AFLDB_P5_NL_FILE. When none exists the loader refuses, with the places it looked at, rather than silently returning only the built-in instance.
// P6: the retained P5 NL list (E11 regression replays) is also looked for at <tools>/../../p5/p5-nl.json (the repository layout), after the three P5 places.
const nlFileCandidates = (dir = __dirname) => [path.join(dir, '..', 'p5-nl.json'), path.join(dir, 'p5-nl.json'), ...(process.env.AFLDB_P5_NL_FILE ? [process.env.AFLDB_P5_NL_FILE] : []), path.join(dir, '..', '..', 'p5', 'p5-nl.json')];
function loadNlFile(dir = __dirname) {
  const tried = nlFileCandidates(dir);
  const f = tried.find((x) => fs.existsSync(x));
  if (!f) throw new Error(`REFUSE: p5-nl.json not found; looked at ${tried.join(', ')} (set AFLDB_P5_NL_FILE or copy p5/p5-nl.json beside the tools)`);
  const list = JSON.parse(fs.readFileSync(f, 'utf8'));
  if (!Array.isArray(list)) throw new Error('p5-nl.json must be a JSON array');
  return list.map((e) => {
    if (!e || !e.name || !e.path || !e.state || !KINDS.includes(e.state.kind)) throw new Error(`p5-nl.json: bad entry ${JSON.stringify(e && e.name)}`);
    const logging = isLoggingSearch(e.path);
    if (LOGGING_KINDS.includes(e.state.kind) !== logging && !e.state.kind.startsWith('qm-')) {
      throw new Error(`p5-nl.json: ${e.name} is state ${e.state.kind} but its URL ${logging ? 'WRITES' : 'does not write'} an nl_search_log row`);
    }
    if (e.state.kind.startsWith('qm-') && logging) throw new Error(`p5-nl.json: ${e.name} (qualifying matches) must not be a logging URL`);
    const { name, path: p, pageId, full, ...rest } = e;
    // S4a: a 404 entry (absentPageId) carries no body id, like the built-in qm-bare-404 and qm-malformed-404
    return [name, p, e.absentPageId ? null : (pageId || pageIdOf(p)), { ...(full ? F : {}), ...rest, ...(e.state.kind === 'qm-empty' ? { seo: { h1: 'none', ...(e.seo || {}) } } : {}) }];
  });
}

// ISSUE-388 P6: the P6 instances come from p6/instances.json (`p6_routes`, written by tools/dev-instances.cjs after the read-only DEV lookup). Entry shape:
//   { name, path, pageId, expect, expectAny?, location?, noCapture?, absentPageId?, seo?, widths?, states }  (`proof` stays in instances.json)
const p6FileCandidates = (dir = __dirname) => [path.join(dir, '..', 'instances.json'), path.join(dir, 'instances.json'), ...(process.env.AFLDB_P6_INSTANCES_FILE ? [process.env.AFLDB_P6_INSTANCES_FILE] : [])];
function loadP6File(dir = __dirname) {
  const tried = p6FileCandidates(dir);
  const f = tried.find((x) => fs.existsSync(x));
  if (!f) throw new Error(`REFUSE: instances.json not found; looked at ${tried.join(', ')} (set AFLDB_P6_INSTANCES_FILE or copy p6/instances.json beside the tools)`);
  const doc = JSON.parse(fs.readFileSync(f, 'utf8'));
  if (!doc || !Array.isArray(doc.p6_routes) || doc.p6_routes.length === 0) throw new Error('instances.json: p6_routes must be a non-empty array');
  return doc.p6_routes.map((e) => {
    if (!e || !e.name || !e.path || typeof e.expect !== 'number' || !Array.isArray(e.states)) throw new Error(`instances.json: bad p6 entry ${JSON.stringify(e && e.name)}`);
    if (isLoggingSearch(e.path)) throw new Error(`instances.json: ${e.name} is a logging URL; no P6 route may write nl_search_log (plan P6-I-13)`);
    const { name, path: p, pageId, proof, ...rest } = e; // proof is evidence, not a route field
    return [name, p, pageId || null, rest];
  });
}
// The two staff pages of the 13 baseline routes (plan 5.1) that an anonymous GET can compare. /admin and /admin/settings need a signed-in session (E10, S6c).
const P6_BASELINE = [
  ['beta', '/beta', null, { noCapture: true, expect: 307, location: '/' }], // E1-early: the kit sends a valid beta cookie, so /beta redirects to / (src/app/beta/page.tsx:23)
  ['admin-login', '/admin/login', null, { noCapture: true }],
];
// The 13 baseline routes by instance name (resolved from the other groups); home, player, club, season and the no-match search are P2/P3/P5-nl routes.
const P6_E1_BASELINE_NAMES = ['home', 'player-jack-dyer', 'club-fitzroy', 'season-1964', 'search-no-results', 'about', 'privacy', 'design-check-404', 'aflw-home', 'beta', 'admin-login'];
const P6_PAGE_WIDTHS = [1440, 834, 390, 360];

// P4 instances (p4/instances.json), kept for E1 on the Classic builds.
const P4 = [
  ['records-index', '/records', 'records-index', F],
  ['record-most-goals', '/records/most-goals', 'record-category', F],
  ['record-most-brownlow-votes', '/records/most-brownlow-votes', 'record-category'],
  ['record-most-goals-in-a-game', '/records/most-goals-in-a-game', 'record-category', NOLD],
  ['record-most-disposals-in-a-game', '/records/most-disposals-in-a-game', 'record-category', NOLD],
  ['record-most-goals-in-a-season', '/records/most-goals-in-a-season', 'record-category'],
  ['record-most-goals-club', '/records/most-goals?club=collingwood', 'record-category', NI],
  ['record-most-goals-empty', '/records/most-goals?q=zzzzqx', 'record-category'],
  ['record-unknown', '/records/not-a-record-zz', null, nf('record-category')],
  ['records-after-siren', '/records/after-the-siren', 'records-after-siren', F],
  ['records-coaches', '/records/coaches', 'records-coaches', F],
  ['records-family', '/records/family', 'records-family', F],
  ['records-father-son', '/records/father-son', 'records-father-son', F],
  ['records-first-kick-goal', '/records/first-kick-goal', 'records-first-kick-goal', F],
  ['records-first-kick-goal-geelong', '/records/first-kick-goal?club=geelong', 'records-first-kick-goal'],
  ['records-first-kick-goal-empty', '/records/first-kick-goal?q=zzzzqx', 'records-first-kick-goal'],
  ['awards-index', '/awards', 'awards-index', F],
  ['award-rising-star', '/awards/rising-star', 'award', F],
  ['award-coleman', '/awards/coleman', 'award'],
  ['award-22-under-22', '/awards/22-under-22', 'award'],
  ['award-rising-star-empty', '/awards/rising-star?q=zzzzqx', 'award'],
  ['award-unknown', '/awards/not-an-award-zz', null, nf('award')],
  ['award-brownlow-medal-redirect', '/awards/brownlow-medal', null, redirect('/brownlow')],
  ['award-season-rising-star-2013', '/awards/rising-star/2013', 'award-season', F],
  ['award-season-rising-star-2026', '/awards/rising-star/2026', 'award-season'],
  ['award-season-22-under-22-2026', '/awards/22-under-22/2026', 'award-season'],
  ['award-season-aflca-best-young-player-2025', '/awards/aflca-best-young-player/2025', 'award-season'],
  ['award-season-brownlow-medal-2003-redirect', '/awards/brownlow-medal/2003', null, redirect('/brownlow/2003')],
  ['award-season-unknown-1900', '/awards/rising-star/1900', null, nf('award-season')],
  ['brownlow-index', '/brownlow', 'brownlow-index', F],
  ['brownlow-index-club', '/brownlow?club=collingwood', 'brownlow-index'],
  ['brownlow-index-leaders-empty', '/brownlow?lq=zzzzqx', 'brownlow-index'],
  ['brownlow-index-winners-empty', '/brownlow?q=zzzzqx', 'brownlow-index'],
  ['brownlow-2003', '/brownlow/2003', 'brownlow-year', F],
  ['brownlow-2026', '/brownlow/2026', 'brownlow-year'],
  ['brownlow-1924', '/brownlow/1924', 'brownlow-year'],
  ['brownlow-1942-no-medal', '/brownlow/1942', null, nf('brownlow-year')],
  ['hall-of-fame', '/hall-of-fame', 'hall-of-fame', F],
  ['hall-of-fame-empty', '/hall-of-fame?q=zzzzqx', 'hall-of-fame'],
  ['honour-team-afl-vfl-century', '/honour-teams/afl-vfl-team-of-the-century', 'honour-team', F],
  ['honour-team-queensland-20th', '/honour-teams/queensland-team-of-the-20th-century', 'honour-team'],
  ['honour-team-unknown', '/honour-teams/not-a-team-zz', null, nf('honour-team')],
];
const P4_PROFILE = [
  ['profile-dick-reynolds-no-medal', '/players/dick-reynolds-3786', 'player-profile', { widths: [1440, 390] }],
  ['profile-scott-pendlebury-polled-0', '/players/scott-pendlebury-11724', 'player-profile', { widths: [1440, 390] }],
  ['profile-patrick-voss-first-kick-aside', '/players/patrick-voss-10252', 'player-profile', { widths: [1440, 390] }],
  ['control-martin-leslie', '/players/martin-leslie-9175', 'player-profile', { widths: [1440, 834, 390] }],
  ['recapture-sd-season-1911', '/seasons/1911', 'season-year', { widths: [1440, 390], onlyDesign: 'stats-desk' }],
  ['recapture-ca-coach-dan-minogue', '/coaches/dan-minogue-20', 'coach', { widths: [1440], onlyDesign: 'club-archive' }],
];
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
  o.logging = isLoggingSearch(p);
  if ((group === 'p5' || group === 'p5-nl' || group === 'p4') && !o.widths) o.widths = full ? [1440, 834, 390] : [1440, 390];
  if (group === 'p6' && !o.noCapture && !o.widths) o.widths = P6_PAGE_WIDTHS;
  return o;
};
const nlList = () => [...P5_NL_BUILTIN, ...loadNlFile()];
const buildRoutes = () => {
  const rs = [...P3.map(make('p3')), ...P2.map(make('p2')), ...P4.map(make('p4')), ...P4_PROFILE.map(make('p4-profile')),
    ...P5.map(make('p5')), ...nlList().map(make('p5-nl')), ...P6_BASELINE.map(make('p6-baseline')), ...loadP6File().map(make('p6'))];
  const names = new Set();
  for (const r of rs) { if (names.has(r.name)) throw new Error(`duplicate route name ${r.name}`); names.add(r.name); }
  return rs;
};
const ROUTES = buildRoutes();
const GROUPS = { p5all: ['p5', 'p5-nl'], p4all: ['p4', 'p4-profile'], p6all: ['p6-baseline', 'p6'] };
const dedupe = (rs) => { const seen = new Set(); return rs.filter((r) => (seen.has(r.path) ? false : (seen.add(r.path), true))); };
const pick = (group) => {
  if (group === 'all' || !group) return dedupe(ROUTES);
  // P6 E1: the baseline routes (by name) plus every P6 instance, one entry per path (the baseline's /aflw and the unmatched URL are P6 instances).
  if (group === 'p6e1') return dedupe([...P6_E1_BASELINE_NAMES.map((n) => { const r = ROUTES.find((x) => x.name === n); if (!r) throw new Error(`p6e1: baseline route ${n} is not in routes.cjs`); return r; }), ...ROUTES.filter((r) => r.group === 'p6')]);
  if (group === 'all-nolog') return dedupe(ROUTES).filter((r) => !r.logging);
  const gs = String(group).split(',').flatMap((g) => GROUPS[g] || [g]);
  return ROUTES.filter((r) => gs.includes(r.group));
};
// The one consent-unanswered pass per design (P5: `/search` at 1440 and 390; a non-logging URL).
const BANNER = [{ name: 'search-none', path: '/search', audience: 'public', expect: 200, widths: [1440, 390] }];
// The shape the Playwright capture spec parses from AFLDB_E2E_CAPTURE_ROUTES (name, path, audience, expect, optional widths), plus `state` and
// `logging`, which the spec needs to assert the expected /search state and to pace logging loads.
// group 'unmatched' (E7 item 4): only the P2 `unmatched` route. group 'all-no-route-404': `all` without the route-level 404 instances (absentPageId;
// the P1a/P1b Classic routes test cannot pass the framework error shell). `design` drops a recapture that belongs to another design (onlyDesign).
// S4a part A: both NO404 groups also drop `aflw-unmatched-segment` (/aflw/zz-not-a-page): the global not-found shell carries no html data-theme, which the generic P1a
// routes test asserts on every route (first pw-classic run, 15 Dec: 6 failures, all that route). The route stays in [p6:classic] notFound and in the HTML compare.
// S4a: group 'all-no-route-404-nolog' = 'all-no-route-404' without the logging NL instances. The generic (P1a) Classic capture makes its contexts with newCtx, not the kit's
// telemetry factory, so a logging /search?q= load there would be tagged by the header but neither paced nor ledgered (the reconciliation would read db-above).
const NO404 = new Set(['all-no-route-404', 'all-no-route-404-nolog']);
const capture = (group, design) => (group === 'banner'
  ? BANNER
  : pick(group === 'unmatched' ? 'p2' : NO404.has(group) ? 'all' : group)
    .filter((r) => !r.noCapture && (group !== 'unmatched' || r.name === 'unmatched') && (!NO404.has(group) || (!r.absentPageId && r.name !== 'aflw-unmatched-segment')) && (group !== 'all-no-route-404-nolog' || !r.logging) && (!design || !r.onlyDesign || r.onlyDesign === design))
    .map((r) => {
      const o = { name: r.name, path: r.path, audience: r.audience, expect: r.expect, logging: r.logging };
      if (r.widths) o.widths = r.widths;
      if (r.state) o.state = r.state;
      // P6 S3: the p6 group's entries also carry the page id, the absent page id (a route-level 404) and the declared states: the capture spec selects P6 instances by `states`
      if (r.group === 'p6') { o.pageId = r.pageId || null; if (r.absentPageId) o.absentPageId = r.absentPageId; o.states = r.states || []; }
      return o;
    }));
// P6 S3 (R22-388-01): the boundary control frames. The NL no-answer frame is the baseline no-result query (a LOGGING load, paced and ledgered, two per design pass);
// the compare empty states are non-logging; the Footy Record player profile is the P2 control instance. All at 1440 and 390, light, saved under stable names.
const P6_CONTROL_NL = { name: 'search-no-results', path: '/search?q=zzqxv', state: { kind: 'no-results', q: 'zzqxv' } };
const P6_CONTROL_FRAMES = [
  { name: 'clubs-compare-empty', path: '/clubs/compare' },
  { name: 'coaches-compare-empty', path: '/coaches/compare' },
  { name: 'player-profile-jack-dyer', path: '/players/jack-dyer-6244', only: 'footy-record' },
];
const accepts = (r) => r.expectAny || [r.expect];
// A redirect route declares its Location; compared by path and query so a relative or a loopback-absolute Location both pass.
const locationOk = (r, loc) => {
  if (!r.location) return true;
  if (!loc) return false;
  try { const u = new URL(loc, 'http://loopback.invalid'); return `${u.pathname}${u.search}` === r.location; } catch { return false; }
};
module.exports = { P6_CONTROL_NL, P6_CONTROL_FRAMES, loadNlFile, nlFileCandidates, loadP6File, p6FileCandidates, P6_E1_BASELINE_NAMES, ROUTES, pick, capture, accepts, locationOk, isLoggingSearch, RESERVED_COLD_MATCH_IDS, GRID_DEFAULT, GRID_EMPTY_AXIS, GRID_LONG_ROW, GRID_LONG_COL };

if (require.main === module) {
  // node routes.cjs capture|full [group] [design]  -> one JSON line (shell use);  count-logging [group]  -> the number of logging instances
  const [mode, group, design] = process.argv.slice(2);
  if (mode === 'capture') process.stdout.write(JSON.stringify(capture(group || 'p5all', design || undefined))); // P6: `capture p6` or `capture p6e1`
  else if (mode === 'full') process.stdout.write(JSON.stringify(pick(group || 'all')));
  else if (mode === 'ph-routes') { // P6 S3: the first capturable 200 instance of each P6 page id (the pages ph-probe measures: SearchBox and TableFilters placeholders), comma separated
    const seen = new Set(); const out = [];
    for (const r of pick('p6')) { if (r.noCapture || r.expect !== 200 || !r.pageId || seen.has(r.pageId)) continue; seen.add(r.pageId); out.push(r.path); }
    process.stdout.write(out.join(','));
  } else if (mode === 'count-logging') process.stdout.write(String(pick(group || 'all').filter((r) => r.logging).length));
  else if (mode === 'self-test') {
    const assert = require('node:assert/strict');
    const ids = new Set(pick('p5all').map((r) => r.pageId).filter(Boolean));
    for (const id of ['search', 'match-search', 'players-index', 'players-compare', 'match', 'venue-matches', 'grid-solver']) assert.ok(ids.has(id), `page id ${id}`);
    assert.ok(pick('p5').some((r) => r.absentPageId === 'search-qualifying-matches'), 'qualifying-matches covered (404 forms)');
    assert.equal(pick('p5').filter((r) => r.logging).length, 0, 'group p5 holds no logging instance');
    assert.ok(capture('all-no-route-404').some((r) => r.logging) && !capture('all-no-route-404-nolog').some((r) => r.logging), 'the generic-capture group without logging has none');
    assert.equal(capture('all-no-route-404-nolog').length, capture('all-no-route-404').filter((r) => !r.logging).length, 'nolog drops only the logging instances');
    assert.ok(pick('p5-nl').every((r) => r.logging === isLoggingSearch(r.path)));
    for (const r of pick('p5').filter((x) => x.pageId && !x.noCapture)) assert.ok(r.widths.includes(1440) && r.widths.includes(390), r.name);
    for (const id of ids) assert.equal(pick('p5all').filter((r) => r.pageId === id && r.widths && r.widths.includes(834)).length >= 1, true, `834 for ${id}`);
    const longCol = JSON.parse(Buffer.from(GRID_LONG_COL, 'base64url').toString());
    const longRow = JSON.parse(Buffer.from(GRID_LONG_ROW, 'base64url').toString());
    assert.equal(longCol.cols[2].builder, 'single_game_stat_multi_club_min', 'GRID_LONG_COL: the longest catalogue question is column 3');
    assert.deepEqual(longCol.cols[2].params, longRow.rows[0].params, 'GRID_LONG_COL carries GRID_LONG_ROW\'s question and parameters');
    assert.ok(!pick('all').some((r) => r.path.includes(GRID_LONG_COL) || r.path.includes(GRID_LONG_ROW)), 'the long-row and long-column boards are not route instances');
    assert.ok(!pick('all').some((r) => RESERVED_COLD_MATCH_IDS.some((id) => r.path.startsWith(`/matches/${id}`))), 'reserved cold match ids are not instances');
    // ISSUE-388 P6: the P6 groups match instances.json and cover every page id the plan names (section 1 and 6)
    const instFile = p6FileCandidates().find((x) => fs.existsSync(x)) || path.join(__dirname, '..', 'instances.json'); // E1-early: flat host kit layout
    const inst = fs.existsSync(instFile) ? JSON.parse(fs.readFileSync(instFile, 'utf8')) : {};
    const p6 = pick('p6');
    assert.equal(p6.length, (inst.p6_routes || []).length, 'group p6 holds every instances.json p6_routes entry');
    const p6Ids = new Set(p6.map((r) => r.pageId).filter(Boolean));
    for (const id of ['aflw-home', 'aflw-clubs', 'aflw-club', 'aflw-match-search', 'aflw-match', 'aflw-players', 'aflw-player', 'aflw-seasons', 'aflw-season', 'aflw-venues', 'about', 'privacy']) assert.ok(p6Ids.has(id), `P6 page id ${id}`);
    for (const id of ['aflw-club', 'aflw-season', 'aflw-match', 'aflw-player']) assert.ok(p6.some((r) => r.absentPageId === id && r.expect === 404), `P6 route-level 404 for ${id}`);
    assert.ok(p6.some((r) => r.path === '/afldb-design-check-404' && r.expect === 404) && p6.some((r) => r.path.startsWith('/aflw/') && r.expect === 404 && !r.absentPageId), 'both unmatched 404 instances');
    assert.equal(p6.filter((r) => r.logging).length, 0, 'group p6 holds no logging instance');
    assert.ok(p6.filter((r) => r.noCapture).every((r) => r.location && accepts(r).every((c) => c === 307 || c === 308)), 'every P6 redirect declares its Location');
    for (const r of p6.filter((x) => !x.noCapture)) {
      for (const w of [1440, 834, 390, 360]) assert.ok(r.widths.includes(w), `${r.name} width ${w}`);
      assert.equal(r.widths.includes(760), r.widths.includes(761), `${r.name}: 760 and 761 go together`);
    }
    assert.ok(p6.filter((r) => r.pageId && r.pageId !== 'about' && !r.noCapture).every((r) => r.widths.includes(760) && r.widths.includes(761)), 'every P6 page with a table, filter or search field runs 760 and 761');
    const e1 = pick('p6e1');
    assert.equal(new Set(e1.map((r) => r.path)).size, e1.length, 'p6e1: one entry per path');
    for (const p of ['/', '/players/jack-dyer-6244', '/clubs/fitzroy', '/seasons/1964', '/search?q=zzqxv', '/about', '/privacy', '/afldb-design-check-404', '/aflw', '/beta', '/admin/login']) assert.ok(e1.some((r) => r.path === p), `p6e1 baseline route ${p}`);
    assert.ok(p6.every((r) => e1.some((x) => x.path === r.path)), 'p6e1 holds every P6 instance');
    assert.equal(e1.length, 11 + p6.length - 4, 'p6e1 = 11 anonymous baseline routes + P6 instances, less the four the two sets share (/about, /privacy, /aflw, the unmatched URL)');
    assert.ok(capture('p6e1').length > 0 && capture('p6e1').every((r) => !p6.some((x) => x.name === r.name && x.noCapture)), 'capture(p6e1) drops redirects');
    assert.ok(isLoggingSearch(P6_CONTROL_NL.path) && P6_CONTROL_FRAMES.every((c) => !isLoggingSearch(c.path)), 'P6 control frames: only the NL no-answer frame is a logging URL');
    assert.ok(capture('p6all').filter((r) => r.pageId !== undefined && Array.isArray(r.states)).length === capture('p6all').length, 'capture(p6all) entries carry pageId and states');
    assert.ok(capture('p6all').some((r) => r.absentPageId === 'aflw-club'), 'capture(p6all) carries absentPageId on the route-level 404s');
    for (const c of inst.cold_assignment || []) assert.ok(!pick('all').some((r) => r.path.includes(c.route)), `cold men's slug ${c.route} is not a route instance`);
    assert.equal((inst.cold_assignment || []).length, 16, '16 cold men\'s player slugs assigned');
    assert.deepEqual((inst.summary && inst.summary.missing) || [], [], 'instances.json records no missing instance');
    if (inst.grid_solver) { assert.equal(GRID_DEFAULT, inst.grid_solver.default_board_token, 'default board token'); assert.equal(GRID_EMPTY_AXIS, inst.grid_solver.empty_axis_board_token, 'empty-axis board token'); }
    // F-006: the loader looks at <tools>/../p5-nl.json first, then <tools>/p5-nl.json, then AFLDB_P5_NL_FILE, and refuses when none exists
    const os = require('node:os');
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'p5-routes-selftest-'));
    const savedEnv = process.env.AFLDB_P5_NL_FILE;
    try {
      delete process.env.AFLDB_P5_NL_FILE;
      const tools = path.join(root, 'tools'); fs.mkdirSync(tools);
      const entry = (name) => JSON.stringify([{ name, path: '/search?q=zzqxv', state: { kind: 'no-results', q: 'zzqxv' } }]);
      assert.throws(() => loadNlFile(tools), /REFUSE: p5-nl\.json not found; looked at .*AFLDB_P5_NL_FILE/);
      fs.writeFileSync(path.join(tools, 'p5-nl.json'), entry('from-tools-dir'));
      assert.equal(loadNlFile(tools)[0][0], 'from-tools-dir', 'the tools directory is used when the evidence path has none');
      fs.writeFileSync(path.join(root, 'p5-nl.json'), entry('from-evidence-path'));
      assert.equal(loadNlFile(tools)[0][0], 'from-evidence-path', '../p5-nl.json (the evidence path) wins over the tools directory');
      fs.rmSync(path.join(root, 'p5-nl.json')); fs.rmSync(path.join(tools, 'p5-nl.json'));
      fs.writeFileSync(path.join(root, 'env.json'), entry('from-env')); process.env.AFLDB_P5_NL_FILE = path.join(root, 'env.json');
      assert.equal(loadNlFile(tools)[0][0], 'from-env', 'AFLDB_P5_NL_FILE is the last resort');
    } finally { if (savedEnv === undefined) delete process.env.AFLDB_P5_NL_FILE; else process.env.AFLDB_P5_NL_FILE = savedEnv; fs.rmSync(root, { recursive: true, force: true }); }
    console.log(`routes self-test: p5 ${pick('p5').length}, p5-nl ${pick('p5-nl').length}, p6 ${pick('p6').length}, p6e1 ${pick('p6e1').length}, all ${pick('all').length} instances; page ids ${[...ids, ...p6Ids].join(',')}`);
  } else { console.error('usage: node routes.cjs capture|full|count-logging|ph-routes|self-test [group] [design]   (P6 groups: p6, p6-baseline, p6all, p6e1)'); process.exit(2); }
}
