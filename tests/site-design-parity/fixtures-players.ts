// tests | Match search players index and compare fixtures for P5 parity
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import type { MatchSearchResultRow } from '@/db/queries/match-search';
import type { BestSingleGame, HeadToHeadMatch } from '@/db/queries/player-compare';
import type { PlayerListRow, PlayerProfile } from '@/db/queries/players';
import type { PlayerHonours } from '@/components/site-design/pages/types';

import { setP5 } from './fixtures-search';
import { expectedFrom } from './fixtures-player';
import type { Fixture } from './model';

const none = { nulls: [], zeros: [] };
const d = (iso: string): Date => new Date(`${iso}T00:00:00Z`);
const slugOf = (name: string): string => name.toLowerCase().replace(/ /g, '-');
const TOO_MANY = 'Too many searches';

// --- /match-search ----------------------------------------------------------------------------------------------
const msProps = (q: Record<string, string> = {}) => () => ({ searchParams: Promise.resolve(q) });
const mrow = (id: number, over: Partial<MatchSearchResultRow>): MatchSearchResultRow => ({
  id, season: 1990, roundType: 'home_and_away', roundNumber: 5, matchDate: d('1990-05-05'), homeName: 'Carlton', homeSlug: 'carlton',
  awayName: 'Essendon', awaySlug: 'essendon', homeGoals: 10, homeBehinds: 10, homeScore: 110, awayGoals: 10, awayBehinds: 10, awayScore: 110,
  lowScore: 110, highScore: 110, totalScore: 220, result: 'draw', margin: 0, venueName: 'MCG', ...over,
});
const MS_ROWS = [
  mrow(101, {}),
  mrow(102, { homeGoals: null, homeBehinds: null, awayGoals: null, awayBehinds: null, homeScore: 95, awayScore: 73, result: 'home_win', margin: 22 }),
  mrow(103, { season: 1991, homeScore: 80, awayScore: 85, homeGoals: 12, homeBehinds: 8, awayGoals: 13, awayBehinds: 7, result: 'away_win', margin: 5, venueName: 'Princes Park' }),
];
const MS_ROW_FACTS = {
  texts: {
    'results|101|margin': 'Draw', 'results|101|score': '10.10 (110)–10.10 (110)', 'results|102|score': '95–73', 'results|103|margin': '5 pts',
    'results|103|home': 'Carlton', 'results|103|venue': 'Princes Park',
  },
  links: { 'results|101': ['/matches/101', '/seasons/1990', '/clubs/carlton', '/clubs/essendon'], 'results|103': ['/matches/103', '/seasons/1991', '/clubs/carlton', '/clubs/essendon'] },
};
const MS_ROW_101 = {
  texts: { 'results|101|margin': 'Draw', 'results|101|score': '10.10 (110)–10.10 (110)' }, links: { 'results|101': MS_ROW_FACTS.links['results|101'] },
};
const msBase = { expected: none, brownlowText: {} };
export const MS_EXAMPLES: Fixture = {
  route: 'match-search', key: 'examples', note: 'no search: the four example links and the form with its defaults', apply: () => setP5({}),
  props: msProps(), ...msBase, headings: ['Example searches'], p5: { form: true, absent: [TOO_MANY] },
  p4: {
    jsonLd: 0, links: { 'examples|/match-search?search=1&outcome=draw&total_score_min=200&sort=total_desc': ['/match-search?search=1&outcome=draw&total_score_min=200&sort=total_desc'] },
    texts: { 'examples|/match-search?search=1&outcome=draw&total_score_min=200&sort=total_desc|title': 'Draws with 200 or more combined points' },
  },
};
export const MS_ROWS_FIXTURE: Fixture = {
  route: 'match-search', key: 'rows', note: 'a search with a draw, a no-goal-breakdown score and an away win; filters described in the section note; the pager',
  apply: () => setP5({ matchSearch: { rows: MS_ROWS, total: 250 } }), props: msProps({ search: '1', margin_min: '0', margin_max: '30' }),
  ...msBase, headings: ['Results'], notices: ['250 matches'], p5: { form: true, absent: [TOO_MANY] }, p4: { jsonLd: 0, ...MS_ROW_FACTS },
};
export const MS_CLUBS: Fixture = {
  route: 'match-search', key: 'two-clubs-head-to-head', note: 'two clubs combined as head-to-head: the section note names them, the select keeps both',
  apply: () => setP5({
    matchSearch: { rows: [MS_ROWS[0]], total: 1 },
    clubOptions: [{ slug: 'carlton', name: 'Carlton', isCurrent: true }, { slug: 'essendon', name: 'Essendon', isCurrent: true }, { slug: 'fitzroy', name: 'Fitzroy', isCurrent: false }],
  }),
  props: msProps({ search: '1', club: 'carlton,essendon', club_match: 'both', outcome: 'draw' }), ...msBase, headings: ['Results'],
  notices: ['Clubs (head-to-head): Carlton v Essendon'], p5: { form: true, absent: [TOO_MANY] }, p4: { jsonLd: 0, ...MS_ROW_101 },
};
export const MS_NONE: Fixture = {
  route: 'match-search', key: 'no-result', note: 'a search nothing satisfies: the empty block', apply: () => setP5({}),
  props: msProps({ search: '1', margin_min: '90' }), ...msBase, headings: ['Results', 'No matches meet those criteria'],
  notices: ['No matches meet those criteria', 'Try increasing a maximum or removing a filter.'], p5: { form: true, absent: [TOO_MANY] }, p4: { jsonLd: 0 },
};
export const MS_ERROR: Fixture = {
  route: 'match-search', key: 'error', note: 'an inverted range: the alert notice replaces the results and the examples are not shown', apply: () => setP5({}),
  props: msProps({ search: '1', margin_min: '40', margin_max: '10' }), ...msBase, headings: [],
  notices: ['Margin (points)'], p5: { form: true, absent: [TOO_MANY, 'Example searches'] }, p4: { jsonLd: 0 },
};
export const MS_NOTICE: Fixture = {
  route: 'match-search', key: 'adjusted-notice', note: 'an out-of-range minimum is clamped: the notice prints with the results',
  apply: () => setP5({ matchSearch: { rows: [MS_ROWS[1]], total: 1 } }), props: msProps({ search: '1', season_min: '1800' }), ...msBase, headings: ['Results'],
  notices: ['Season is limited to 1897'], p5: { form: true, absent: [TOO_MANY] }, p4: { jsonLd: 0 },
};

// --- /players ---------------------------------------------------------------------------------------------------
const prow = (id: number, name: string, over: Partial<PlayerListRow> = {}): PlayerListRow => ({
  id, slug: slugOf(name), displayName: name, debutSeason: 1990, finalSeason: 2002, games: 150, goals: 40, finals: 6, premierships: 1,
  brownlowVotes: 17, clubsPlayed: 2, clubNames: 'Carlton, Essendon', ...over,
});
export const PLAYER_ROWS: PlayerListRow[] = [
  prow(11, 'Ada First'),
  prow(12, 'Bea Second', { debutSeason: null, finalSeason: null, games: 0, goals: 0, finals: 0, premierships: 0, brownlowVotes: 0, clubsPlayed: 0, clubNames: null }),
  prow(13, 'Cal Third', { games: 1234, goals: 0, finals: 0, premierships: 0, brownlowVotes: 1234, clubNames: 'Geelong' }),
];
export const playersProps = (q: Record<string, string> = {}) => () => ({ searchParams: Promise.resolve(q) });
const playerFacts = {
  texts: {
    'players|11|span': '1990–2002', 'players|11|clubs': 'Carlton, Essendon', 'players|12|clubs': '—', 'players|12|span': '–',
    'players|13|clubs': 'Geelong',
  },
  links: { 'players|11': ['/players/ada-first-11'], 'players|12': ['/players/bea-second-12'] },
};
const playersExpected = expectedFrom([{ table: 'players', rows: PLAYER_ROWS.map((r) => ({ id: String(r.id), values: r })), cols: ['games', 'goals', 'finals', 'premierships'] }]);
const playersBrownlow = Object.fromEntries(PLAYER_ROWS.map((r) => [`players|${r.id}|brownlow`, r.brownlowVotes.toLocaleString('en-AU')]));
export const PLAYERS_ROWS: Fixture = {
  route: 'players-index', key: 'rows', note: 'a player with no career row and no club names, zero counts, Brownlow 0 and 1,234; sorted by games desc by default; the pager',
  apply: () => setP5({ playerList: { rows: PLAYER_ROWS, total: 3 } }), props: playersProps(), expected: playersExpected, countsOnly: true,
  brownlowText: playersBrownlow, headings: [], anchors: ['players'], notices: [],
  p5: { form: true, absent: [TOO_MANY], shows: ['Career totals. Brownlow votes are season totals from 1924.', 'Compare two players →'] },
  p4: { jsonLd: 0, texts: playerFacts.texts, links: playerFacts.links },
};
export const PLAYERS_PAGED: Fixture = {
  route: 'players-index', key: 'paged-sorted', note: 'page 2 of 3 sorted by name ascending: the subtitle count and the pager', apply: () => setP5({ playerList: { rows: PLAYER_ROWS, total: 150 } }),
  props: playersProps({ page: '2', sort: 'name', dir: 'asc' }), expected: playersExpected, countsOnly: true, brownlowText: playersBrownlow, headings: [], anchors: ['players'],
  p5: { form: true, absent: [TOO_MANY] }, p4: { jsonLd: 0, texts: playerFacts.texts },
};
export const PLAYERS_ERROR: Fixture = {
  route: 'players-index', key: 'filter-error', note: 'an inverted range: the filter error and the empty block', apply: () => setP5({ playerList: { rows: [], total: 0 } }),
  props: playersProps({ games_min: '100', games_max: '50' }), expected: none, brownlowText: {}, headings: ['No players match those filters'], anchors: ['players'],
  notices: ['No players match those filters', 'Games'], p5: { form: true, absent: [TOO_MANY] }, p4: { jsonLd: 0 },
};

// --- /players/compare -------------------------------------------------------------------------------------------
const profile = (id: number, name: string, over: Partial<PlayerProfile>): PlayerProfile => ({
  id, slug: slugOf(name), displayName: name, givenName: name.split(' ')[0], surname: name.split(' ')[1], heightCm: 185, weightKg: null, notes: null,
  dob: null, dobConfidence: null, dobDisputed: false, birthYear: 1970, birthYearConfidence: 'exact',
  games: 300, goals: 85, behinds: 400, behindsRecordedGames: 300, kicks: 2000, kicksRecordedGames: 300, handballs: 1500, handballsRecordedGames: 300,
  disposals: 3500, disposalsRecordedGames: 300, marks: 800, marksRecordedGames: 300, tackles: 500, tacklesRecordedGames: 300, hitouts: 0, hitoutsRecordedGames: 300,
  finals: 12, premierships: 2, wins: 170, draws: 3, losses: 127, brownlowVotes: 17, brownlowMedals: 0, clubsPlayed: 2, seasonsPlayed: 14,
  debutSeason: 1990, finalSeason: 2003, debutDate: d('1990-04-07'), lastMatchDate: d('2003-08-30'), bestGoalsGame: 6, bestDisposalsGame: 40, ...over,
} as PlayerProfile);
const A = profile(1, 'Ada First', {});
const B = profile(2, 'Ben Early', {
  games: 180, goals: 300, finals: 0, premierships: 0, brownlowVotes: 0, seasonsPlayed: 9, clubsPlayed: 1, debutSeason: 1948, finalSeason: 1957,
  behinds: 300, kicks: 1800, marks: 700, handballs: null, disposals: null, tackles: null, hitouts: 0,
});
const NO_STATS = (id: number, name: string) => profile(id, name, { behinds: null, kicks: null, handballs: null, disposals: null, marks: null, tackles: null, hitouts: null });
const A_NO_STATS = NO_STATS(1, 'Ada First');
const B_NO_STATS = NO_STATS(2, 'Ben Early');
const best = (over: Partial<BestSingleGame>): BestSingleGame => ({
  goals: 6, behinds: 4, kicks: 30, handballs: 20, disposals: 40, marks: 12, tackles: 9, hitouts: 5, ...over,
} as BestSingleGame);
const NO_HONOURS = { awards: [], nominations: [], allAustralian: [], captaincies: [], hallOfFame: null, honourTeams: [], firstKickGoal: null, total: 0 } as PlayerHonours;
const HONOURS_A = {
  ...NO_HONOURS, total: 3, allAustralian: [{ season: 1993, position: null, isCaptain: false }],
  hallOfFame: { inductedYear: 2010, isLegend: false, legendYear: null, category: null }, honourTeams: [{ teamName: 'Team of the Century', position: 'Wing' }],
} as PlayerHonours;
const h2h = (id: number, over: Partial<HeadToHeadMatch>): HeadToHeadMatch => ({
  matchId: id, season: 1995, roundType: 'home_and_away', roundNumber: 4, matchDate: d('1995-05-06'), venueName: 'MCG', relationship: 'opponents',
  aClubName: 'Carlton', aClubSlug: 'carlton', bClubName: 'Essendon', bClubSlug: 'essendon', homeClubId: 1, homeScore: 100, awayScore: 90,
  aGoals: null, aKicks: 10, aMarks: 4, aDisposals: 0, bGoals: 3, bKicks: 12, bMarks: 5, bDisposals: null, ...over,
} as HeadToHeadMatch);
const H2H = [h2h(501, {}), h2h(502, { relationship: 'teammates', bClubName: 'Carlton', bClubSlug: 'carlton', aGoals: 0, aDisposals: 22, bGoals: 0, bDisposals: 18, matchDate: d('1996-06-01') })];
const OVERLAP = { together: 1, togetherFrom: 1996, togetherTo: 1996, against: 1, againstFrom: 1995, againstTo: 1995 };
const cmpProps = (q: Record<string, string>) => () => ({ searchParams: Promise.resolve(q) });
const compareState = (over: object = {}) => setP5({
  playerPool: { 1: A, 2: B }, honoursById: { 1: HONOURS_A, 2: NO_HONOURS }, compareBest: { 1: best({}), 2: best({ kicks: null, marks: 0 }) },
  compareOverlap: OVERLAP, compareH2H: H2H, ...over,
});
const careerRowsFor = (a: PlayerProfile, b: PlayerProfile) => [
  ['Games', a.games, b.games], ['Goals', a.goals, b.goals], ['Finals', a.finals, b.finals], ['Premierships', a.premierships, b.premierships],
  ['Seasons', a.seasonsPlayed, b.seasonsPlayed], ['Clubs', a.clubsPlayed, b.clubsPlayed],
] as const;
const compareExpected = (
  stats: [string, number | null, number | null][], h2hRows: HeadToHeadMatch[], strip?: { together: number; against: number },
  b: PlayerProfile = B, a: PlayerProfile = A,
) => expectedFrom([
  { table: 'career', rows: careerRowsFor(a, b).map(([id, a, b]) => ({ id, values: { a, b } })), cols: ['a', 'b'] },
  { table: 'statistics', rows: stats.map(([id, a, b]) => ({ id, values: { a, b } })), cols: ['a', 'b'] },
  { table: 'match-by-match', rows: h2hRows.map((m) => ({ id: String(m.matchId), values: m })), cols: ['aGoals', 'aDisposals', 'bGoals', 'bDisposals'] },
  ...(strip ? [{ table: 'shared', rows: [{ id: 'summary', values: { together: strip.together, against: strip.against } }], cols: ['together', 'against'] }] : []),
]);
const hrefFor = (rel: string, basis: string): string => `/players/compare?a=1&b=2&rel=${rel}&basis=${basis}`;
const cmpBrownlow = { 'career|Brownlow votes|a': '17', 'career|Brownlow votes|b': '0' };
const cmpFacts = (extra: object = {}) => ({
  jsonLd: 0, texts: { 'career|Games|leader': 'Ada First', 'career|Finals|leader': 'Ada First', 'career|Clubs|leader': 'Ada First', 'career|Brownlow votes|leader': 'Ada First' },
  links: { 'match-by-match|501': ['/matches/501', '/clubs/carlton', '/clubs/essendon'] }, ...extra,
});
const CMP_P5 = { form: true, absent: [TOO_MANY] };
export const CMP_PICK: Fixture = {
  route: 'players-compare', key: 'pick-none', note: 'no player on either side: the form and the one-line prompt', apply: () => setP5({}), props: cmpProps({}),
  expected: none, brownlowText: {}, headings: [], p5: { ...CMP_P5, shows: ['Pick a player on each side to compare them.'] }, p4: { jsonLd: 0 },
};
export const CMP_PICK_ONE: Fixture = {
  route: 'players-compare', key: 'pick-one-side', note: 'only the first player is resolved: still the pick state, the picker keeps the chosen player', apply: () => compareState(),
  props: cmpProps({ a: '1' }), expected: none, brownlowText: {}, headings: [], p5: { ...CMP_P5, shows: ['Pick a player on each side to compare them.'] }, p4: { jsonLd: 0 },
};
export const CMP_SAME: Fixture = {
  route: 'players-compare', key: 'same-player', note: 'the same player on both sides: the notice', apply: () => compareState(), props: cmpProps({ a: '1', b: '1' }),
  expected: none, brownlowText: {}, headings: [], notices: ['Pick two different players.'], p5: { ...CMP_P5, shows: ['Pick two different players.'] }, p4: { jsonLd: 0 },
};
const TOTAL_STATS: [string, number | null, number | null][] = [['Behinds', 400, 300], ['Kicks', 2000, 1800], ['Marks', 800, 700], ['Hitouts', 0, 0]];
export const CMP_TOTAL: Fixture = {
  route: 'players-compare', key: 'comparison-total', note: 'era-limited totals (handballs, disposals, tackles only one player has), a zero hitouts total, Brownlow 17 against 0, null and zero head-to-head figures',
  apply: () => compareState(), props: cmpProps({ a: '1', b: '2', rel: 'all', basis: 'total' }),
  expected: compareExpected(TOTAL_STATS, H2H, OVERLAP),
  brownlowText: cmpBrownlow, headings: ['Career', 'Statistics', 'Honours', 'Shared matches'],
  p5: { ...CMP_P5, current: [hrefFor('all', 'total'), hrefFor('all', 'total')], shows: ['Ada First', '3 statistics not comparable across these eras'] },
  p4: cmpFacts(),
};
export const CMP_BEST: Fixture = {
  route: 'players-compare', key: 'comparison-best', note: 'best single game: a null best kicks figure (not recorded) beside a zero best marks figure, opponents only',
  apply: () => compareState(), props: cmpProps({ a: '1', b: '2', rel: 'opponents', basis: 'best' }),
  expected: compareExpected([['Behinds', 4, 4], ['Kicks', 30, null], ['Marks', 12, 0], ['Hitouts', 5, 5]], H2H, OVERLAP),
  brownlowText: cmpBrownlow, headings: ['Career', 'Statistics', 'Honours', 'Shared matches'],
  p5: { ...CMP_P5, current: [hrefFor('opponents', 'best'), hrefFor('opponents', 'best')] }, p4: cmpFacts(),
};
export const CMP_PER_GAME: Fixture = {
  route: 'players-compare', key: 'comparison-per-game', note: 'per game: a player with no games has no average, so every one of that column prints not recorded',
  apply: () => compareState({ playerPool: { 1: A, 2: { ...B, games: 0 } } }), props: cmpProps({ a: '1', b: '2', basis: 'per_game' }),
  expected: compareExpected([['Behinds', 1, null], ['Kicks', 1, null], ['Marks', 1, null], ['Hitouts', 1, null]], H2H, undefined, { ...B, games: 0 }),
  brownlowText: cmpBrownlow, headings: ['Career', 'Statistics'], p5: { ...CMP_P5, current: [hrefFor('all', 'per_game'), hrefFor('all', 'per_game')] }, p4: cmpFacts({ texts: {} }),
};
export const CMP_NO_STATS: Fixture = {
  route: 'players-compare', key: 'comparison-no-stats-no-shared', note: 'neither player has era statistics and they never met: no Statistics section, the never-played line, no honours on either side',
  apply: () => compareState({ playerPool: { 1: A_NO_STATS, 2: B_NO_STATS }, honoursById: { 1: NO_HONOURS, 2: NO_HONOURS }, compareOverlap: { together: 0, togetherFrom: null, togetherTo: null, against: 0, againstFrom: null, againstTo: null }, compareH2H: [] }),
  props: cmpProps({ a: '1', b: '2' }), countsOnly: true, expected: compareExpected([], [], undefined, B_NO_STATS, A_NO_STATS),
  brownlowText: { 'career|Brownlow votes|a': '17', 'career|Brownlow votes|b': '17' }, headings: ['Career', 'Honours', 'Shared matches'],
  p5: { ...CMP_P5, absent: [TOO_MANY, 'Statistics', 'not comparable'], shows: ['These two never played in the same match.', 'No linked award or selection rows.'] }, p4: { jsonLd: 0 },
};
export const CMP_ONLY_OPPONENTS: Fixture = {
  route: 'players-compare', key: 'comparison-zero-teammates', note: 'zero shared games as teammates is a zero, not a missing figure',
  apply: () => compareState({ compareOverlap: { together: 0, togetherFrom: null, togetherTo: null, against: 2, againstFrom: 1995, againstTo: 1996 }, compareH2H: [H2H[0]] }),
  props: cmpProps({ a: '1', b: '2', rel: 'opponents' }), expected: compareExpected(TOTAL_STATS, [H2H[0]], { together: 0, against: 2 }),
  brownlowText: cmpBrownlow, headings: ['Career', 'Shared matches'], p5: { ...CMP_P5, current: [hrefFor('opponents', 'total'), hrefFor('opponents', 'total')] }, p4: cmpFacts(),
};

export const PLAYER_ROUTE_FIXTURES: Fixture[] = [
  MS_EXAMPLES, MS_ROWS_FIXTURE, MS_CLUBS, MS_NONE, MS_ERROR, MS_NOTICE, PLAYERS_ROWS, PLAYERS_PAGED, PLAYERS_ERROR,
  CMP_PICK, CMP_PICK_ONE, CMP_SAME, CMP_TOTAL, CMP_BEST, CMP_PER_GAME, CMP_NO_STATS, CMP_ONLY_OPPONENTS,
];
