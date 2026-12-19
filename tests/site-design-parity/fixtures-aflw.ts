// tests | AFLW route fixtures for P6 parity self tests
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import type {
  AflwClubRow, AflwClubSeasonRow, AflwLadderRow, AflwMatchPlayerRow, AflwMatchRow, AflwPlayerListRow, AflwPlayerMatchRow,
  AflwPlayerProfile, AflwPlayerSeasonRow, AflwScoringEventRow, AflwSeasonSummary, AflwVaultMeeting, AflwVenueRow,
} from '@/db/queries/aflw';
import { DEFAULT_SITE_SETTINGS } from '@/lib/site-settings';

import type { Fixture, P6Expect, P6RouteId } from './model';
import { state } from './state';

/**
 * The AFLW fixtures of P6 S1b. Every row is typed against the exports of `src/db/queries/aflw.ts`. Between them they hold
 * the cases the parity table names: a null ladder row, a non-2020 conference (2017), 2020 (conferences A and B, no premier,
 * abandoned), a null club name (ladder, scoring event, match search, player season), a post-2021 match (no scorer column),
 * a 2017-2021 match with a not-recorded scorer, negative metres gained and fantasy points, an unplayed and cancelled
 * fixture context (Season Six 88 of 90, 2026 in progress), two 2022 seasons labelled from `season_key`, a long player
 * name, and an empty filter result on every filtered route. `zs` derives each fixture's zero set from the same row values.
 */
const D = (iso: string): Date => new Date(`${iso}T00:00:00Z`);
const query = (q: Record<string, string> = {}) => () => ({ searchParams: Promise.resolve(q) });
const withParams = (params: Record<string, string>, q: Record<string, string> = {}) => () => ({ params: Promise.resolve(params), searchParams: Promise.resolve(q) });
/** `table|row|col` of every statistic whose value is 0 (Classic prints `0`; `aflw-zero`). */
const zs = (table: string, row: string, values: Record<string, number>): string[] => Object.entries(values)
  .filter(([, value]) => value === 0).map(([col]) => `${table}|${row}|${col}`);
const done = (zeros: unknown[], nulls: string[] = []): Fixture['expected'] => ({ nulls: [...nulls].sort(), zeros: (zeros.flat(Infinity) as string[]).sort() });
const base = (p6: P6Expect = {}): Pick<Fixture, 'brownlowText' | 'p6'> => ({ brownlowText: {}, p6 });
const fx = (route: P6RouteId, key: string, note: string, parts: Omit<Fixture, 'route' | 'key' | 'note'>): Fixture => ({ route, key, note, ...parts });

// --- Seasons (`season_key` is the identity; the label is the season's own) ---------------------------------------
const season = (over: Partial<AflwSeasonSummary>): AflwSeasonSummary => ({
  seasonKey: '7', ordinal: 7, calendarYear: 2022, displayLabel: 'Season Seven', firstFixtureDate: D('2022-08-25'), lastFixtureDate: D('2022-11-26'),
  fixtureCount: 77, playedCount: 77, ladderGroupCount: 1, hasGrandFinal: true, isComplete: true, status: 'complete',
  premierCode: 'mel', premierName: 'Melbourne', playerCount: 330, clubCount: 18, ...over,
});
const S2017 = season({ seasonKey: '1', ordinal: 1, calendarYear: 2017, displayLabel: '2017', firstFixtureDate: D('2017-02-03'), lastFixtureDate: D('2017-03-25'), fixtureCount: 29, playedCount: 29, ladderGroupCount: 2, premierCode: 'brl', premierName: 'Brisbane', playerCount: 150, clubCount: 8 });
// Synthetic: a Grand Final was played but the premier is unresolved (the type allows it; proves the seasons-index dash branch).
const S2019 = season({ seasonKey: '3', ordinal: 3, calendarYear: 2019, displayLabel: '2019', premierCode: null, premierName: null });
const S2020 = season({ seasonKey: '4', ordinal: 4, calendarYear: 2020, displayLabel: '2020', firstFixtureDate: D('2020-01-31'), lastFixtureDate: D('2020-03-15'), fixtureCount: 34, playedCount: 34, ladderGroupCount: 2, hasGrandFinal: false, premierCode: null, premierName: null, clubCount: 14 });
const SIX = season({ seasonKey: '6', ordinal: 6, displayLabel: 'Season Six', firstFixtureDate: D('2022-01-07'), lastFixtureDate: D('2022-04-02'), fixtureCount: 90, playedCount: 88, premierCode: 'ade', premierName: 'Kuwarna' });
const SEVEN = season({});
const S2026 = season({ seasonKey: '11', ordinal: 11, calendarYear: 2026, displayLabel: '2026', firstFixtureDate: D('2026-08-27'), lastFixtureDate: D('2026-11-28'), fixtureCount: 124, playedCount: 18, hasGrandFinal: false, isComplete: false, status: 'in_progress', premierCode: null, premierName: null });
const S2027 = season({ seasonKey: '12', ordinal: 12, calendarYear: 2027, displayLabel: '2027', firstFixtureDate: null, lastFixtureDate: null, fixtureCount: 0, playedCount: 0, hasGrandFinal: false, isComplete: false, status: 'in_progress', premierCode: null, premierName: null, playerCount: 0, clubCount: 0 });
const SEASON_OPTIONS = [S2026, SEVEN, SIX, S2020, S2017].map((s) => ({ key: s.seasonKey, label: s.displayLabel }));

// --- Clubs (`team_code` is the identity; current names apply retroactively) ---------------------------------------
const club = (over: Partial<AflwClubRow>): AflwClubRow => ({
  code: 'ade', name: 'Kuwarna', firstSeasonOrdinal: 1, lastSeasonOrdinal: 11, seasonsContested: 11, matches: 150, wins: 80, draws: 3, losses: 67,
  finals: 9, premierships: 2, pointsFor: 7400, pointsAgainst: 6900, ...over,
});
const ADE = club({});
const BRL = club({ code: 'brl', name: 'Brisbane', premierships: 3, wins: 90, losses: 57 });
const ESS = club({ code: 'ess', name: 'Essendon', firstSeasonOrdinal: 7, seasonsContested: 5, matches: 52, wins: 20, draws: 0, losses: 32, finals: 0, premierships: 0, pointsFor: 2600, pointsAgainst: 3100 });
const NEW = club({ code: 'new', name: 'Newcomers', firstSeasonOrdinal: 11, seasonsContested: 1, matches: 0, wins: 0, draws: 0, losses: 0, finals: 0, premierships: 0, pointsFor: 0, pointsAgainst: 0 });
const clubZeros = (c: AflwClubRow): string[] => zs('clubs', c.code, { seasons: c.seasonsContested, played: c.matches, finals: c.finals, for: c.pointsFor, against: c.pointsAgainst });
const clubStrip = (c: AflwClubRow): string[] => zs('club-summary', 'summary', { matches: c.matches, wins: c.wins, finals: c.finals, premierships: c.premierships });
const clubSeason = (over: Partial<AflwClubSeasonRow>): AflwClubSeasonRow => ({
  seasonKey: '7', seasonLabel: 'Season Seven', ordinal: 7, conference: '', ladderRank: 3, played: 11, wins: 7, draws: 0, losses: 4, percentage: '131.20', isPremier: false, ...over,
});

// --- Players ---------------------------------------------------------------------------------------------------------
const LONG_NAME = 'Annabelle-Marguerite Featherstonehaugh-Cholmondeley-Wetherby';
const LONG_SLUG = 'Annabelle-Marguerite_Featherstonehaugh-Cholmondeley-Wetherby';
/** F-S4a-01: Classic's data holds slugs with a literal `%27` (an escaped apostrophe); its row identity is `encodeURIComponent(slug)`, i.e. `%2527`. */
const APOS_SLUG = 'Orla_O%27Dwyer';
const prow = (over: Partial<AflwPlayerListRow>): AflwPlayerListRow => ({
  slug: 'Alex_Example', displayName: 'Alex Example', clubNames: 'Brisbane', debutSeasonLabel: '2017', finalSeasonLabel: '2026',
  games: 120, goals: 12, disposals: 2500, marks: 300, tackles: 400, premierships: 2, ...over,
});
const PLAYER_ROWS = [
  prow({}),
  prow({ slug: LONG_SLUG, displayName: LONG_NAME, clubNames: 'Brisbane, Kuwarna', goals: 0, marks: 0 }),
  prow({ slug: 'Bianca_Sample', displayName: 'Bianca Sample', clubNames: null, debutSeasonLabel: null, finalSeasonLabel: null, games: 1, goals: 0, disposals: 3, marks: 0, tackles: 0, premierships: 0 }),
  prow({ slug: 'Cara_Fixture', displayName: 'Cara Fixture', debutSeasonLabel: 'Season Six', finalSeasonLabel: 'Season Six', games: 9, premierships: 0 }),
  prow({ slug: APOS_SLUG, displayName: 'Orla O’Dwyer', tackles: 0 }),
];
const listZeros = (table: string, rows: AflwPlayerListRow[], cols: (r: AflwPlayerListRow) => Record<string, number>): string[][] => rows
  .map((r) => zs(table, encodeURIComponent(r.slug), cols(r)));
const playerIdx = (r: AflwPlayerListRow) => ({ games: r.games, goals: r.goals, disposals: r.disposals, marks: r.marks, tackles: r.tackles });

// --- Matches ---------------------------------------------------------------------------------------------------------
const match = (over: Partial<AflwMatchRow>): AflwMatchRow => ({
  matchKey: '2017-gf-brl-ade', seasonKey: '1', seasonLabel: '2017', calendarYear: 2017, roundCode: 'GF', roundNumber: null, roundType: 'grand_final',
  isFinal: true, matchDate: D('2017-03-25'), matchTime: '15:05', venueName: 'Metricon Stadium', weatherRaw: 'Fine',
  homeTeamCode: 'brl', homeClubName: 'Brisbane', awayTeamCode: 'ade', awayClubName: 'Kuwarna',
  homeGoals: 6, homeBehinds: 11, homeScore: 47, awayGoals: 5, awayBehinds: 7, awayScore: 37, margin: 10, totalScore: 84, highScore: 47, lowScore: 37,
  result: 'home', winnerTeamCode: 'brl', ...over,
});
const GF2017 = match({});
const DRAW2025 = match({
  matchKey: '2025-r05-ess-haw', seasonKey: '10', seasonLabel: '2025', calendarYear: 2025, roundCode: 'R5', roundNumber: 5, roundType: 'home_and_away', isFinal: false,
  matchDate: D('2025-09-14'), matchTime: null, venueName: 'Ikon Park', weatherRaw: '', homeTeamCode: 'ess', homeClubName: 'Essendon',
  awayTeamCode: 'haw', awayClubName: 'Hawthorn', homeGoals: 8, homeBehinds: 6, homeScore: 54, awayGoals: 7, awayBehinds: 12, awayScore: 54,
  margin: 0, totalScore: 108, highScore: 54, lowScore: 54, result: 'draw', winnerTeamCode: null,
});
const NULLNAME = match({ matchKey: '2023-r02-ade-brl', seasonKey: '8', seasonLabel: '2023', calendarYear: 2023, roundCode: 'R2', roundNumber: 2, roundType: 'home_and_away', isFinal: false, homeClubName: null, homeTeamCode: 'ade', awayTeamCode: 'brl', awayClubName: 'Brisbane', homeGoals: 2, homeBehinds: 3, homeScore: 15, awayGoals: 9, awayBehinds: 4, awayScore: 58, margin: 43, totalScore: 73, highScore: 58, lowScore: 15, result: 'away', winnerTeamCode: 'brl' });
const mrow = (over: Partial<AflwMatchPlayerRow>): AflwMatchPlayerRow => ({
  playerSlug: 'Alex_Example', playerName: 'Alex Example', teamCode: 'brl', jumperNumber: '23', position: 'FWD', goals: 2, behinds: 1, kicks: 9, handballs: 5,
  disposals: 14, contested: 6, marks: 4, tackles: 0, hitouts: 0, metresGained: 312, fantasyPoints: 41, ...over,
});
const sheetZeros = (rows: AflwMatchPlayerRow[]): string[][] => rows.map((r) => zs(`team-sheet-${r.teamCode}`, encodeURIComponent(r.playerSlug), {
  goals: r.goals, behinds: r.behinds, kicks: r.kicks, handballs: r.handballs, disposals: r.disposals, contested: r.contested, marks: r.marks, tackles: r.tackles, hitouts: r.hitouts,
}));
const ev = (eventSeq: number, period: number, clock: string, teamCode: string, clubName: string | null, eventType: string, playerName: string, points: number, hg: number, hb: number, ag: number, ab: number): AflwScoringEventRow => ({
  eventSeq, period, clock, teamCode, clubName, eventType, playerName, points, homeGoals: hg, homeBehinds: hb, awayGoals: ag, awayBehinds: ab,
});
const venue = (over: Partial<AflwVenueRow>): AflwVenueRow => ({ slug: 'metricon-stadium', name: 'Metricon Stadium', matches: 40, firstSeasonLabel: '2017', lastSeasonLabel: '2026', ...over });

// --- /aflw ------------------------------------------------------------------------------------------------------------
const OVERVIEW = { seasons: 11, clubs: 18, players: 960, matches: 800, playerMatchRows: 24000, scoringEvents: 5351, firstDate: D('2017-02-03'), lastDate: D('2026-08-30') };
const homeApply = (hidden: ('vault' | 'record')[], seasons: AflwSeasonSummary[]): void => {
  Object.assign(state, {
    settings: { ...DEFAULT_SITE_SETTINGS, homeLayout: { ...DEFAULT_SITE_SETTINGS.homeLayout, hidden } },
    aflwOverview: OVERVIEW, aflwSeasons: seasons,
    aflwVault: hidden.includes('vault') ? [] : [{ ...GF2017, meetings: 9, latestKey: '2026-r04-ess-haw', latestDate: D('2026-09-20') } as AflwVaultMeeting],
    aflwLeaders: hidden.includes('record') ? [] : [
      { slug: 'Alex_Example', displayName: 'Alex Example', clubNames: 'Brisbane', value: 120 },
      { slug: 'Bianca_Sample', displayName: 'Bianca Sample', clubNames: null, value: 0 },
    ],
  });
};
const homeParts = (hidden: ('vault' | 'record')[], seasons: AflwSeasonSummary[], notices: string[], headings: string[], zeros: string[]): Omit<Fixture, 'route' | 'key' | 'note'> => ({
  apply: () => homeApply(hidden, seasons), props: () => ({}), expected: done([zeros]), ...base({ seasonLabels: seasons.length ? [seasons[0].displayLabel] : [] }),
  headings, notices, countsOnly: true, p4: { jsonLd: 0 },
});
const HOME_FULL = fx('aflw-home', 'full', 'every home section visible, 2026 in progress (the current-season sentence), a zero leader',
  homeParts([], [S2026, SEVEN, SIX, S2020, S2017], [
    'Two seasons were played in calendar 2022 — Season Six from January to April and Season Seven from August to November',
    'The 2026 season is still being played: 18 of 124 fixtures have been completed.',
  ], ['From the vault', 'Record of the week', 'Browse the record'], ['leaders|Bianca_Sample|value']));
const HOME_HIDDEN = fx('aflw-home', 'hidden-sections', 'vault and record hidden: neither is loaded, no season is in progress (no current-season sentence)',
  homeParts(['vault', 'record'], [SEVEN, SIX], ['Two seasons were played in calendar 2022'], ['Browse the record'], []));

// --- /aflw/clubs ------------------------------------------------------------------------------------------------------
const CLUBS_FULL = fx('aflw-clubs', 'full', 'four clubs: a premier, a club with no premiership, a club first seen in Season Seven, a club with no matches', {
  apply: () => Object.assign(state, { aflwClubs: [ADE, BRL, ESS, NEW], aflwSeasons: [S2026, SEVEN, S2017] }), props: query(),
  expected: done([ADE, BRL, ESS, NEW].map(clubZeros)), countsOnly: true, headings: ['Club records'], notices: ['4 clubs'], p4: { jsonLd: 0 },
  ...base({ form: true, absent: { 'clubs|ess|prem': '—', 'clubs|new|prem': '—', 'clubs|new|winPct': '—' } }),
});
const CLUBS_EMPTY = fx('aflw-clubs', 'empty', 'a name filter nothing matches: the empty state', {
  apply: () => Object.assign(state, { aflwClubs: [], aflwSeasons: [S2026] }), props: query({ q: 'zzqxv' }), expected: done([]), countsOnly: true,
  headings: ['No clubs match those filters'], notices: ['Try widening a range or clearing the name.'], p4: { jsonLd: 0 }, ...base({ form: true }),
});

// --- /aflw/clubs/[code] -----------------------------------------------------------------------------------------------
const CLUB_SEASONS = [
  clubSeason({ seasonKey: '11', seasonLabel: '2026', ordinal: 11, ladderRank: null, played: null, wins: null, draws: null, losses: null, percentage: null }),
  clubSeason({ ladderRank: 1, isPremier: true }),
  clubSeason({ seasonKey: '6', seasonLabel: 'Season Six', ordinal: 6, ladderRank: 4, wins: 6, draws: 1, losses: 4 }),
  clubSeason({ seasonKey: '4', seasonLabel: '2020', ordinal: 4, conference: 'A', ladderRank: 2, played: 7, wins: 5, losses: 2, percentage: '150.10' }),
  clubSeason({ seasonKey: '1', seasonLabel: '2017', ordinal: 1, conference: 'B', ladderRank: 1, played: 8, wins: 7, losses: 1, isPremier: true }),
];
const CLUB_PLAYERS = [PLAYER_ROWS[0], PLAYER_ROWS[1], prow({ slug: 'Cara_Fixture', displayName: 'Cara Fixture', clubNames: null, tackles: 0 }), PLAYER_ROWS[4]];
const clubApply = (c: AflwClubRow, seasons: AflwClubSeasonRow[], rows: AflwPlayerListRow[], total: number): void => {
  Object.assign(state, { aflwClub: c, aflwClubSeasons: seasons, aflwSeasonOptions: SEASON_OPTIONS, aflwPlayers: { rows, total } });
};
const CLUB_FULL = fx('aflw-club', 'full', 'Brisbane: a null ladder row (2026), 2020 conference A, 2017 conference B, two premiers, a long player name, a null club list', {
  apply: () => clubApply(BRL, CLUB_SEASONS, CLUB_PLAYERS, 4), props: withParams({ code: 'brl' }),
  expected: done([clubStrip(BRL), ...listZeros('players', CLUB_PLAYERS, playerIdx)]), countsOnly: true,
  headings: ['Season by season', 'Players'], notices: ['Ladder positions are the home-and-away finish.'], anchors: ['players'], p4: { jsonLd: 1 },
  ...base({
    form: true, designAnchors: ['season-by-season'], seasonLabels: ['2026', 'Season Seven', 'Season Six', '2020', '2017'],
    absent: {
      'season-by-season|11|conference': '—', 'season-by-season|11|ladder': '—', 'season-by-season|11|played': '—', 'season-by-season|11|wdl': '––', 'season-by-season|11|pct': '—', 'season-by-season|11|premier': '',
      'players|Cara_Fixture|clubs': '—',
    },
  }),
});
const CLUB_ESS = fx('aflw-club', 'first-seen-season-seven', 'Essendon: first seen in Season Seven, no premiership, no finals, the player filter returns nothing', {
  apply: () => clubApply(ESS, [CLUB_SEASONS[1], CLUB_SEASONS[0]], [], 0), props: withParams({ code: 'ess' }, { season: '6' }),
  expected: done([clubStrip(ESS)]), countsOnly: true, headings: ['No players match those filters'], notices: ['Try clearing the season or widening a range.'], p4: { jsonLd: 1 },
  ...base({ form: true, designAnchors: ['players'] }),
});

// --- /aflw/match-search -----------------------------------------------------------------------------------------------
const SEARCH_ROWS = [GF2017, DRAW2025, NULLNAME];
const MATCH_SEARCH_RESULTS = fx('aflw-match-search', 'results', 'a Grand Final, a draw, and a result whose home club name is null', {
  apply: () => Object.assign(state, { aflwMatchSearch: { rows: SEARCH_ROWS, total: 3 }, aflwSeasonOptions: SEASON_OPTIONS, aflwVenues: [venue({})] }),
  props: query({ sort: 'date_desc' }), expected: done([]), countsOnly: true, headings: ['Matches', 'Example searches'], notices: ['Find AFLW games by scoreline, club, season and venue.'], p4: { jsonLd: 0 },
  ...base({ form: true, absent: { 'results|2023-r02-ade-brl|home': '' }, seasonLabels: ['2017', '2025', '2023'] }),
});
const MATCH_SEARCH_EMPTY = fx('aflw-match-search', 'empty', 'a score filter nothing meets: the empty state and the filter description', {
  apply: () => Object.assign(state, { aflwMatchSearch: { rows: [], total: 0 }, aflwSeasonOptions: SEASON_OPTIONS, aflwVenues: [venue({})] }),
  props: query({ high_score_min: '300' }), expected: done([]), countsOnly: true, headings: ['No matches meet those criteria'],
  notices: ['Try increasing a maximum or removing a filter.'], p4: { jsonLd: 0 }, ...base({ form: true }),
});

// --- /aflw/matches/[key] ----------------------------------------------------------------------------------------------
const GF_PLAYERS = [
  mrow({}),
  mrow({ playerSlug: 'Bianca_Sample', playerName: 'Bianca Sample', jumperNumber: '3', position: '', goals: 0, behinds: 0, kicks: 3, handballs: 1, disposals: 4, contested: 1, marks: 0, tackles: 2, metresGained: -12, fantasyPoints: -3 }),
  mrow({ playerSlug: 'Cara_Fixture', playerName: 'Cara Fixture', teamCode: 'ade', jumperNumber: '9', goals: 1, behinds: 0, kicks: 11, handballs: 8, disposals: 19, contested: 9, marks: 5, tackles: 3, hitouts: 0, metresGained: 0, fantasyPoints: 32 }),
  mrow({ playerSlug: APOS_SLUG, playerName: 'Orla O’Dwyer', jumperNumber: '11', position: 'MID' }),
];
const GF_SCORING = [
  ev(1, 1, '12:03', 'ade', 'Kuwarna', 'Goal', 'Cara Fixture', 6, 0, 0, 1, 0),
  ev(2, 1, '18:44', 'brl', 'Brisbane', 'Behind', '', 1, 0, 1, 1, 0),
  ev(3, 2, '05:10', 'brl', null, 'Goal', 'Alex Example', 6, 1, 1, 1, 0),
  ev(4, 3, '10:00', 'brl', 'Brisbane', 'Goal', 'Alex Example', 6, 2, 1, 1, 0),
  ev(5, 4, '20:11', 'ade', 'Kuwarna', 'Goal', 'Cara Fixture', 6, 2, 1, 2, 0),
];
const DRAW_PLAYERS = [
  mrow({ playerSlug: 'Dana_Testcase', playerName: 'Dana Testcase', teamCode: 'ess', goals: 0, behinds: 0, tackles: 0, hitouts: 0, metresGained: -5, fantasyPoints: 12 }),
  mrow({ playerSlug: 'Erin_Sampler', playerName: 'Erin Sampler', teamCode: 'haw', jumperNumber: '7', goals: 3, behinds: 2, metresGained: 150, fantasyPoints: 50 }),
];
const DRAW_SCORING = [
  ev(1, 1, '04:10', 'ess', 'Essendon', 'Goal', '', 6, 1, 0, 0, 0),
  ev(2, 2, '09:30', 'haw', 'Hawthorn', 'Goal', '', 6, 1, 0, 1, 0),
  ev(3, 4, '19:59', 'haw', 'Hawthorn', 'Behind', '', 1, 8, 6, 7, 12),
];
const matchApply = (m: AflwMatchRow, players: AflwMatchPlayerRow[], scoring: AflwScoringEventRow[]): void => {
  Object.assign(state, { aflwMatch: m, aflwMatchPlayers: players, aflwScoring: scoring });
};
const MATCH_GF = fx('aflw-match', '2017-gf', '2017 Grand Final: scorers named (one blank is not recorded), negative metres and fantasy points, a null scoring club name', {
  apply: () => matchApply(GF2017, GF_PLAYERS, GF_SCORING), props: withParams({ key: '2017-gf-brl-ade' }),
  expected: done([sheetZeros(GF_PLAYERS)], ['scoring-progression|2|scorer']),
  headings: ['Brisbane — team sheet', 'Kuwarna — team sheet', 'Scoring progression'], p4: { jsonLd: 1, rowIds: { 'scoring-progression': ['1', '2', '3', '4', '5'] } },
  notices: ['Attendance and umpires are not published by this source, so they are absent rather than recorded as zero.', 'Every score in order, as published.'],
  ...base({
    // ISSUE-400: a null scoring club name no longer prints an empty link; the side it belongs to (by team code) is named.
    notRecorded: ['scoring-progression|2|scorer'], absent: { 'team-sheet-brl|Bianca_Sample|pos': '' },
    signed: { 'team-sheet-brl|Bianca_Sample|metres': '-12', 'team-sheet-brl|Bianca_Sample|fantasy': '-3' }, seasonLabels: ['2017'],
    designAnchors: ['team-sheet-brl', 'team-sheet-ade', 'scoring-progression'],
  }),
});
// ISSUE-400: both club names null on the match page (the controlled fixture the owner asked for, since DEV holds no such row).
// Codes and links are untouched; a missing name reads "Home team" / "Away team", never "null" or an empty heading.
const NULL_NAMES_MATCH = match({ homeClubName: null, awayClubName: null });
const NULL_NAMES_SCORING = GF_SCORING.map((e) => ({ ...e, clubName: null }));
const MATCH_NULL_NAMES = fx('aflw-match', 'null-club-names', 'both club names null: the contextual fallback labels, no "null" or empty club text (ISSUE-400)', {
  apply: () => matchApply(NULL_NAMES_MATCH, GF_PLAYERS, NULL_NAMES_SCORING), props: withParams({ key: '2017-gf-brl-ade' }),
  expected: done([sheetZeros(GF_PLAYERS)], ['scoring-progression|2|scorer']),
  headings: ['Home team — team sheet', 'Away team — team sheet', 'Scoring progression'], p4: {
    jsonLd: 1, rowIds: { 'scoring-progression': ['1', '2', '3', '4', '5'] },
    texts: { 'scoring-progression|1|club': 'Away team', 'scoring-progression|3|club': 'Home team' },
  },
  notices: ['Attendance and umpires are not published by this source, so they are absent rather than recorded as zero.', 'Every score in order, as published.'],
  ...base({
    notRecorded: ['scoring-progression|2|scorer'],
    signed: { 'team-sheet-brl|Bianca_Sample|metres': '-12', 'team-sheet-brl|Bianca_Sample|fantasy': '-3' }, seasonLabels: ['2017'],
    designAnchors: ['team-sheet-brl', 'team-sheet-ade', 'scoring-progression'],
  }),
});
const MATCH_DRAW = fx('aflw-match', 'post-2021-draw', 'a 2025 draw: no scorer column (omitted, explained), the Result tile, no kick-off time or weather', {
  apply: () => matchApply(DRAW2025, DRAW_PLAYERS, DRAW_SCORING), props: withParams({ key: '2025-r05-ess-haw' }),
  expected: done([sheetZeros(DRAW_PLAYERS)]), countsOnly: true, headings: ['Essendon — team sheet', 'Hawthorn — team sheet', 'Scoring progression'],
  p4: { jsonLd: 1, rowIds: { 'scoring-progression': ['1', '2', '3'] } },
  notices: ['Every score in order. This source stops naming its scorers after 2021 and names only the club, so the scorer column is empty by omission rather than unrecorded.'],
  ...base({ omitted: ['scoring-progression|scorer'], signed: { 'team-sheet-ess|Dana_Testcase|metres': '-5' }, seasonLabels: ['2025'] }),
});

// --- /aflw/players ----------------------------------------------------------------------------------------------------
const PLAYERS_FULL = fx('aflw-players', 'full', 'five players: a long name, a null club list, null debut and final seasons, zero premierships, zero goals and marks, an escaped-apostrophe slug (F-S4a-01)', {
  apply: () => Object.assign(state, { aflwPlayers: { rows: PLAYER_ROWS, total: 5 }, aflwClubOptions: [{ value: 'brl', label: 'Brisbane' }], aflwSeasonOptions: SEASON_OPTIONS }),
  props: query({ sort: 'games' }), expected: done(listZeros('players', PLAYER_ROWS, playerIdx)), countsOnly: true, headings: ['Players'], p4: { jsonLd: 0 },
  notices: ['A player who did not score in a match is recorded as nought, which is what the source means by an empty scoring cell.'],
  ...base({
    form: true, current: ['/aflw/players?sort=games'], seasonLabels: [],
    absent: { 'players|Bianca_Sample|clubs': '—', 'players|Bianca_Sample|span': '—', 'players|Bianca_Sample|prem': '—', 'players|Cara_Fixture|prem': '—' },
  }),
});
const PLAYERS_EMPTY = fx('aflw-players', 'empty', 'a name nobody has: the empty state', {
  apply: () => Object.assign(state, { aflwPlayers: { rows: [], total: 0 }, aflwClubOptions: [{ value: 'brl', label: 'Brisbane' }], aflwSeasonOptions: SEASON_OPTIONS }),
  props: query({ name: 'zzqxv', sort: 'goals' }), expected: done([]), countsOnly: true, headings: ['No players match those filters'],
  notices: ['Try widening a range or clearing the club and season.'], p4: { jsonLd: 0 }, ...base({ form: true, current: ['/aflw/players?name=zzqxv&sort=goals'] }),
});

// --- /aflw/players/[slug] ---------------------------------------------------------------------------------------------
const profile = (over: Partial<AflwPlayerProfile>): AflwPlayerProfile => ({
  slug: 'Alex_Example', displayName: 'Alex Example', currentClubName: 'Brisbane', currentTeamCode: 'brl', games: 3, finals: 0, wins: 2, draws: 0, losses: 1,
  premierships: 0, seasonsPlayed: 2, clubsPlayed: 2, clubNames: 'Brisbane, Kuwarna', debutSeasonLabel: 'Season Six', finalSeasonLabel: 'Season Seven',
  debutDate: D('2022-01-07'), lastMatchDate: D('2022-10-09'), goals: 3, behinds: 2, scorePoints: 20, kicks: 40, handballs: 30, disposals: 70, contested: 25,
  metresGained: -45, marks: 12, tackles: 0, hitouts: 0, fantasyPoints: -8, bestGoalsGame: 2, bestDisposalsGame: 31, ...over,
});
const pseason = (over: Partial<AflwPlayerSeasonRow>): AflwPlayerSeasonRow => ({
  seasonKey: '6', seasonLabel: 'Season Six', clubName: 'Brisbane', teamCode: 'brl', games: 2, finals: 0, wins: 1, draws: 0, losses: 1, goals: 1, behinds: 0,
  disposals: 40, marks: 6, tackles: 0, hitouts: 0, metresGained: -20, fantasyPoints: 10, ...over,
});
const pmatch = (over: Partial<AflwPlayerMatchRow>): AflwPlayerMatchRow => ({
  matchKey: '2022-r01-brl-ade', seasonKey: '6', seasonLabel: 'Season Six', matchDate: D('2022-01-07'), roundCode: 'R1', roundNumber: 1, roundType: 'home_and_away',
  clubName: 'Brisbane', opponentCode: 'ade', opponentName: 'Kuwarna', venueName: 'Gabba', outcome: 'W', pointsFor: 45, pointsAgainst: 30, goals: 1, behinds: 0,
  kicks: 8, handballs: 5, disposals: 13, marks: 2, tackles: 0, hitouts: 0, contested: 4, metresGained: -12, fantasyPoints: 20, position: 'MID', ...over,
});
const PSEASONS = [pseason({}), pseason({ seasonKey: '7', seasonLabel: 'Season Seven', clubName: null, teamCode: 'ade', games: 1, wins: 1, losses: 0, goals: 2, disposals: 30, marks: 6, tackles: 2, finals: 0 })];
const PMATCHES = [
  pmatch({ matchKey: '2022-gf-mel-ade', seasonKey: '7', seasonLabel: 'Season Seven', roundCode: 'GF', roundNumber: null, roundType: 'grand_final', opponentName: null, opponentCode: 'mel', goals: 0, behinds: 0, kicks: 5, handballs: 0, disposals: 5, marks: 0, tackles: 0, metresGained: 30 }),
  pmatch({ matchKey: '2022-r09-brl-ess', roundCode: 'R9', roundNumber: 9, outcome: 'D', pointsFor: 40, pointsAgainst: 40, goals: 0, behinds: 1, disposals: 10, marks: 1, tackles: 1, metresGained: 0 }),
  pmatch({}),
];
const playerApply = (p: AflwPlayerProfile, seasons: AflwPlayerSeasonRow[], rows: AflwPlayerMatchRow[]): void => {
  Object.assign(state, { aflwPlayer: p, aflwPlayerSeasons: seasons, aflwSeasonOptions: SEASON_OPTIONS, aflwPlayerMatches: { rows, total: rows.length } });
};
const matchLogZeros = (rows: AflwPlayerMatchRow[]): string[][] => rows.map((r) => zs('match-log', r.matchKey, {
  goals: r.goals, behinds: r.behinds, kicks: r.kicks, handballs: r.handballs, disposals: r.disposals, marks: r.marks, tackles: r.tackles,
}));
const PLAYER_FULL = fx('aflw-player', 'full', 'a short career: negative career metres gained and fantasy points, negative per-game averages, a null season club and opponent, a final with no round number', {
  apply: () => playerApply(profile({}), PSEASONS, PMATCHES), props: withParams({ slug: 'Alex_Example' }),
  expected: done([
    zs('player-summary', 'summary', { games: 3, goals: 3, disposals: 70, premierships: 0 }),
    PSEASONS.flatMap((r) => zs('season-by-season', r.seasonKey, { games: r.games, goals: r.goals, disposals: r.disposals, marks: r.marks, tackles: r.tackles, finals: r.finals })),
    ...matchLogZeros(PMATCHES),
  ]),
  countsOnly: true, headings: ['Career totals', 'Playing record', 'Season by season', 'Match log'], anchors: ['match-log'], p4: { jsonLd: 1 },
  notices: ['Metres gained is signed: a single match can finish below zero.', 'AFLW records are kept separate from the AFL side of the database and are not combined with it.'],
  ...base({
    form: true, designAnchors: ['career-totals', 'playing-record', 'season-by-season', 'match-log'], seasonLabels: ['Season Six', 'Season Seven'],
    absent: { 'season-by-season|7|club': '', 'match-log|2022-gf-mel-ade|opponent': '' },
    signed: { 'career-totals|Metres gained|total': '-45', 'career-totals|Metres gained|perGame': '-15.0', 'career-totals|Fantasy points|total': '-8', 'career-totals|Fantasy points|perGame': '-2.7', 'match-log|2022-r01-brl-ade|metres': '-12' },
  }),
});
const PLAYER_SPARSE = fx('aflw-player', 'sparse', 'a player with no club list, no debut or last-match date, no seasons and no matches: dashes, the AFLW subtitle, the empty match log', {
  apply: () => playerApply(profile({ clubNames: null, currentClubName: null, currentTeamCode: null, debutSeasonLabel: null, finalSeasonLabel: null, debutDate: null, lastMatchDate: null, games: 0, wins: 0, losses: 0, goals: 0, disposals: 0, kicks: 0, handballs: 0, metresGained: 0, fantasyPoints: 0, contested: 0, marks: 0, behinds: 0, scorePoints: 0, seasonsPlayed: 0, clubsPlayed: 0, bestGoalsGame: 0, bestDisposalsGame: 0 }), [], []),
  props: withParams({ slug: 'Alex_Example' }),
  expected: done([zs('player-summary', 'summary', { games: 0, goals: 0, disposals: 0, premierships: 0 })]), countsOnly: true,
  headings: ['No matches in that season'], notices: ['Choose another season, or clear the filter.'], p4: { jsonLd: 1 },
  ...base({ form: true, absent: { 'playing-record|Debut|value': '—', 'playing-record|Most recent match|value': '—', 'player-summary|summary|perGame': '—', 'career-totals|Kicks|perGame': '—' } }),
});

// --- /aflw/seasons ----------------------------------------------------------------------------------------------------
const SEASONS_ALL = [S2027, S2026, SEVEN, SIX, S2020, S2019, S2017];
const SEASONS_FULL = fx('aflw-seasons', 'full', 'every season shape: 2017, an unresolved premier, 2020 (no premiership), Season Six (88 of 90), Season Seven, 2026 in progress, a season with no fixtures', {
  apply: () => Object.assign(state, { aflwSeasons: SEASONS_ALL, aflwClubOptions: [{ value: 'brl', label: 'Brisbane' }] }), props: query(),
  expected: done(SEASONS_ALL.map((s) => zs('seasons', s.seasonKey, { ordinal: s.ordinal, clubs: s.clubCount, players: s.playerCount }))), countsOnly: true,
  headings: ['Seasons'], p4: { jsonLd: 0 },
  notices: ['Season Six and Season Seven were both played in 2022, so the calendar year does not identify a season. 2020 was abandoned at the semi-finals and awarded no premiership.'],
  ...base({
    form: true, seasonLabels: ['2027', '2026', 'Season Seven', 'Season Six', '2020', '2019', '2017'],
    // ISSUE-403 (unfinished seasons): an in-progress season with no premier reads "Not yet decided" (2026, and 2027 with no
    // fixtures played), keyed on `status`, never the calendar; "No premiership awarded" is kept for the COMPLETE 2020 season
    // that held no Grand Final. Before ISSUE-403 the in-progress 2026 row read "No premiership awarded".
    absent: {
      'seasons|12|played': '— – —', 'seasons|4|premier': 'No premiership awarded', 'seasons|11|premier': 'Not yet decided',
      'seasons|12|premier': 'Not yet decided', 'seasons|3|premier': '—',
    },
  }),
});
const SEASONS_EMPTY = fx('aflw-seasons', 'empty', 'a calendar-year range no season has: the empty state', {
  apply: () => Object.assign(state, { aflwSeasons: [], aflwClubOptions: [] }), props: query({ year_min: '2100' }), expected: done([]), countsOnly: true,
  headings: ['No seasons match those filters'], notices: ['Try widening the year range or clearing the premier.'], p4: { jsonLd: 0 }, ...base({ form: true }),
});

// --- /aflw/seasons/[key] ----------------------------------------------------------------------------------------------
const lrow = (over: Partial<AflwLadderRow>): AflwLadderRow => ({
  conference: '', teamCode: 'brl', clubName: 'Brisbane', ladderRank: 1, played: 10, premiershipPoints: 36, percentage: '150.00', wins: 9, draws: 0, losses: 1, pointsFor: 600, pointsAgainst: 400, ...over,
});
const ladderZeros = (rows: AflwLadderRow[]): string[][] => rows.map((r) => zs(r.conference ? `ladder-${r.conference}` : 'ladder', r.teamCode, {
  rank: r.ladderRank, played: r.played, wins: r.wins, draws: r.draws, losses: r.losses, for: r.pointsFor, against: r.pointsAgainst, pts: r.premiershipPoints,
}));
const resultRow = (over: Partial<AflwMatchRow>): AflwMatchRow => match({ isFinal: false, roundType: 'home_and_away', roundNumber: 1, roundCode: 'R1', matchKey: '2022-r01-brl-ade', homeClubName: 'Brisbane', ...over });
const SEASON_LEADERS = [PLAYER_ROWS[0], PLAYER_ROWS[1], PLAYER_ROWS[4]];
const seasonApply = (s: AflwSeasonSummary, ladder: AflwLadderRow[], matches: AflwMatchRow[]): void => {
  Object.assign(state, {
    aflwSeason: s, aflwLadder: ladder, aflwSeasonMatches: matches, aflwClubOptions: [{ value: 'brl', label: 'Brisbane' }],
    aflwPlayers: { rows: SEASON_LEADERS, total: 3 },
  });
};
const leaderZeros = (): string[] => SEASON_LEADERS.flatMap((r) => zs('leaders', encodeURIComponent(r.slug), { games: r.games, goals: r.goals }));
const seasonCommon = { countsOnly: true as const, p4: { jsonLd: 1 } };
const LADDER_2020 = [
  lrow({ conference: 'A', teamCode: 'brl', ladderRank: 1, played: 7, premiershipPoints: 24, wins: 6, losses: 1, draws: 0 }),
  lrow({ conference: 'A', teamCode: 'ade', clubName: null, ladderRank: 2, played: 7, premiershipPoints: 20, percentage: null, wins: 5, losses: 2 }),
  lrow({ conference: 'B', teamCode: 'ess', clubName: 'Essendon', ladderRank: 1, played: 7, premiershipPoints: 0, wins: 0, losses: 0, draws: 0, pointsFor: 0, pointsAgainst: 0, percentage: null }),
];
const SEASON_2020 = fx('aflw-season', '2020', '2020: conferences A and B, no premier, the abandoned notice, a null club name and a null percentage', {
  apply: () => seasonApply(S2020, LADDER_2020, [resultRow({ matchKey: '2020-r01-brl-ade', seasonKey: '4', seasonLabel: '2020', matchDate: D('2020-01-31') })]),
  props: withParams({ key: '4' }), expected: done([ladderZeros(LADDER_2020), leaderZeros()]), ...seasonCommon,
  headings: ['Ladder — Conference A', 'Ladder — Conference B', 'Results', 'Leading goalkickers'],
  notices: ['This season was abandoned before a Grand Final was played and awarded no premiership. A ladder leader is not a premier.'],
  ...base({ form: true, designAnchors: ['ladder-A', 'ladder-B', 'results', 'leading-goalkickers'], seasonLabels: ['2020'], absent: { 'ladder-A|ade|club': '', 'ladder-A|ade|pct': '—', 'ladder-B|ess|pct': '—' } }),
});
const LADDER_2017 = [lrow({ conference: 'A', premiershipPoints: 20, ladderRank: 1 }), lrow({ conference: 'B', teamCode: 'ade', clubName: 'Kuwarna', ladderRank: 1, premiershipPoints: 24 })];
const SEASON_2017 = fx('aflw-season', '2017-conferences', '2017 (not 2020) with conferences A and B and a premier on the ladder, no notice', {
  apply: () => seasonApply(S2017, LADDER_2017, [GF2017]), props: withParams({ key: '1' }), expected: done([ladderZeros(LADDER_2017), leaderZeros()]), ...seasonCommon,
  headings: ['Ladder — Conference A', 'Ladder — Conference B', 'Results'], notices: ['Home-and-away ladder at the end of the season.'],
  ...base({ form: true, designAnchors: ['ladder-A', 'ladder-B'], seasonLabels: ['2017'] }),
});
const LADDER_SIX = [lrow({ teamCode: 'ade', clubName: 'Kuwarna', premiershipPoints: 40, draws: 0, losses: 0 }), lrow({ teamCode: 'brl', ladderRank: 2, premiershipPoints: 36 })];
const SEASON_SIX = fx('aflw-season', 'season-six', 'Season Six: two cancelled fixtures (88 of 90 played), the premier on the ladder, a one-ladder season', {
  apply: () => seasonApply(SIX, LADDER_SIX, [resultRow({ matchKey: '2022-r01-brl-ade', seasonKey: '6', seasonLabel: 'Season Six', matchDate: D('2022-01-07') })]),
  props: withParams({ key: '6' }), expected: done([ladderZeros(LADDER_SIX), leaderZeros()]), ...seasonCommon,
  headings: ['Ladder', 'Results', 'Leading goalkickers'], notices: ['88 matches', 'Players who appeared this season, ranked by career goals.'],
  ...base({ form: true, designAnchors: ['ladder', 'results'], seasonLabels: ['Season Six'] }),
});
const SEASON_2026 = fx('aflw-season', '2026-in-progress', '2026: in progress (18 of 124 completed, scheduled fixtures), a margin filter that matches nothing', {
  apply: () => seasonApply(S2026, [lrow({ premiershipPoints: 8, played: 2, wins: 2, draws: 0, losses: 0 })], [resultRow({ matchKey: '2026-r01-brl-ade', seasonKey: '11', seasonLabel: '2026', matchDate: D('2026-08-27') })]),
  props: withParams({ key: '11' }, { margin_min: '300' }), expected: done([ladderZeros([lrow({ premiershipPoints: 8, played: 2, wins: 2, draws: 0, losses: 0 })]), leaderZeros()]), ...seasonCommon,
  headings: ['Ladder', 'No matches match those filters'],
  notices: ['This season is still being played: 18 of 124 fixtures have been completed and no premiership has been awarded.', 'Try clearing the club or widening the margin.'],
  ...base({ form: true, seasonLabels: ['2026'] }),
});

// --- /aflw/venues -----------------------------------------------------------------------------------------------------
const VENUES = [venue({}), venue({ slug: 'ikon-park', name: 'Ikon Park', matches: 12, firstSeasonLabel: null, lastSeasonLabel: null }), venue({ slug: 'one-off', name: 'One Off Oval', matches: 1, firstSeasonLabel: 'Season Six', lastSeasonLabel: 'Season Six' })];
const VENUES_FULL = fx('aflw-venues', 'full', 'three grounds: a span of seasons, a null span, a single season', {
  apply: () => Object.assign(state, { aflwVenues: VENUES }), props: query(), expected: done([]), countsOnly: true, headings: ['Venues'], p4: { jsonLd: 0 },
  notices: ['Venue names are the free-text strings the AFLW source publishes. They have not been reconciled with the AFL venue records, so a ground that hosts both competitions appears in each under its own name.'],
  ...base({ form: true, absent: { 'venues|ikon-park|seasons': '—' }, seasonLabels: [] }),
});
const VENUES_EMPTY = fx('aflw-venues', 'empty', 'a name no ground has: the empty state', {
  apply: () => Object.assign(state, { aflwVenues: [] }), props: query({ q: 'zzqxv' }), expected: done([]), countsOnly: true,
  headings: ['No venues match those filters'], notices: ['Try widening the name or the match count.'], p4: { jsonLd: 0 }, ...base({ form: true }),
});

export const AFLW_FIXTURES: Fixture[] = [
  HOME_FULL, HOME_HIDDEN, CLUBS_FULL, CLUBS_EMPTY, CLUB_FULL, CLUB_ESS, MATCH_SEARCH_RESULTS, MATCH_SEARCH_EMPTY, MATCH_GF, MATCH_DRAW, MATCH_NULL_NAMES,
  PLAYERS_FULL, PLAYERS_EMPTY, PLAYER_FULL, PLAYER_SPARSE, SEASONS_FULL, SEASONS_EMPTY, SEASON_2020, SEASON_2017, SEASON_SIX, SEASON_2026, VENUES_FULL, VENUES_EMPTY,
];
