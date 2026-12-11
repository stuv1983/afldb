// tests | Records boards fixtures for P4 parity
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import type { AfterSirenOccurrence, AfterSirenRecordRow } from '@/db/queries/after-siren';
import type { CoachRecordRow } from '@/db/queries/coaches';
import type { FamilyRecordRow, FatherSonRecordRow } from '@/db/queries/family-records';
import type { CareerRecordRow, MatchRecordRow, SeasonRecordRow } from '@/db/queries/records';
import { RECORD_CATEGORIES } from '@/lib/home-records';
import { DEFAULT_SITE_SETTINGS } from '@/lib/site-settings';

import { ALL_CLUBS } from './fixtures-clubs';
import { expectedFrom } from './fixtures-player';
import type { Fixture } from './model';
import { state, type ParityState, type P3State, type P4State } from './state';

type Over = Partial<ParityState & P3State & P4State>;
export const setP4 = (over: Over): void => { Object.assign(state, { settings: DEFAULT_SITE_SETTINGS, allClubs: ALL_CLUBS, ...over }); };
const player = (slug: string, id: number): string => `/players/${slug}-${id}`;

// --- /records ---------------------------------------------------------------------------------------------------
const BOARD_ROWS = [...Object.keys(RECORD_CATEGORIES), 'first-kick-goal', 'family', 'father-son', 'coaches', 'after-the-siren'];
export const RECORDS_INDEX: Fixture = {
  route: 'records-index', key: 'full', note: 'the seven catalogued boards then the five hand-listed boards, with the page intro',
  apply: () => setP4({ settings: { ...DEFAULT_SITE_SETTINGS, pageIntros: { ...DEFAULT_SITE_SETTINGS.pageIntros, records: 'A fixture intro for the records page.' } } }),
  props: () => ({}),
  expected: { nulls: [], zeros: [] }, brownlowText: {}, headings: [],
  notices: ['A fixture intro for the records page.'], expectedOrder: { 'record-boards': BOARD_ROWS },
  p4: { jsonLd: 0, links: { 'record-boards|most-games': ['/records/most-games'], 'record-boards|after-the-siren': ['/records/after-the-siren'] } },
};

// --- /records/[category] ------------------------------------------------------------------------------------------
const career = (rank: number, id: number, name: string, value: number, games: number, over: Partial<CareerRecordRow> = {}): CareerRecordRow => ({
  rank, playerId: id, slug: name.toLowerCase().replace(/ /g, '-'), displayName: name, value, games, debutSeason: 1990, finalSeason: 2005, clubNames: 'Carlton, Fitzroy', ...over,
});
/** Raw order is by value; Classic sorts by `rank` ascending (`defaultSort="rank"`), so the display order differs from the raw one. */
const CAREER: CareerRecordRow[] = [
  career(2, 12, 'Bea Second', 380, 0, { clubNames: null, debutSeason: null, finalSeason: null }),
  career(1, 11, 'Ada First', 400, 400, { debutSeason: 1990, finalSeason: 1990 }),
  career(3, 13, 'Cal Third', 350, 349),
];
const careerExpected = (rows: CareerRecordRow[], cols: string[]) => expectedFrom([{ table: 'career', rows: rows.map((r) => ({ id: String(r.playerId), values: r })), cols }]);
const categoryProps = (category: string, query: Record<string, string> = {}) => () => ({ params: Promise.resolve({ category }), searchParams: Promise.resolve(query) });
const careerFixture = (key: string, note: string, category: string, rows: CareerRecordRow[], extra: Partial<Fixture>): Fixture => ({
  route: 'record-category', key, note, apply: () => setP4({ recordCareer: rows }), props: categoryProps(category),
  expected: careerExpected(rows, extra.p4?.valueKind === 'brownlow' ? ['games'] : ['value', 'games']), countsOnly: true,
  brownlowText: {}, headings: ['Career leaders'], anchors: ['records'], ...extra,
});
const careerLinks = { 'career|11': [player('ada-first', 11)], 'career|12': [player('bea-second', 12)] };

export const CATEGORY_CAREER: Fixture = careerFixture('career-goals', 'a career board: a null span and club list, a zero games count, JSON-LD present', 'most-goals', CAREER, {
  notices: ['Goals are recorded for every season from 1897, so this list is complete.'],
  expectedOrder: { career: ['11', '12', '13'] },
  p4: {
    jsonLd: 2, noAflDbRound: true, links: careerLinks,
    texts: { 'career|12|clubs': '—', 'career|12|span': '—', 'career|11|span': '1990', 'career|13|span': '1990–2005', 'career|11|rank': '1' },
  },
});
export const CATEGORY_BROWNLOW: Fixture = careerFixture('brownlow-votes', 'career Brownlow votes: the ranked value is a brownlow cell printed with formatNumber', 'most-brownlow-votes',
  [career(2, 12, 'Bea Second', 1234, 300), career(1, 11, 'Ada First', 87, 0, { clubNames: 'Carlton' })], {
    brownlowText: { 'career|11|value': '87', 'career|12|value': '1,234' }, expectedOrder: { career: ['11', '12'] },
    p4: { valueKind: 'brownlow', jsonLd: 2, noAflDbRound: true, links: { 'career|11': [player('ada-first', 11)] } },
  });
export const CATEGORY_FILTERED: Fixture = {
  ...careerFixture('filtered-rows', 'a club filter with rows keeps its real ranks (4 and 17), is described in the subtitle and emits no ItemList', 'most-goals',
    [career(17, 14, 'Dee Seventeenth', 120, 150), career(4, 15, 'Eve Fourth', 310, 280)], {
      expectedOrder: { career: ['15', '14'] }, p4: { jsonLd: 1, noAflDbRound: true, texts: { 'career|15|rank': '4', 'career|14|rank': '17' } },
    }),
  props: categoryProps('most-goals', { club: 'carlton' }),
};
const matchRow = (id: number, matchId: number, name: string, over: Partial<MatchRecordRow>): MatchRecordRow => ({
  rank: 1, playerId: id, slug: name.toLowerCase().replace(/ /g, '-'), displayName: name, value: 15, matchId, season: 1990, roundType: 'home_and_away', roundNumber: 5,
  matchDate: new Date('1990-05-05T00:00:00Z'), clubName: 'Carlton', opponentName: 'Collingwood', ...over,
});
const MATCH: MatchRecordRow[] = [
  matchRow(12, 502, 'Bea Second', { rank: 2, value: 14, season: 1991, roundNumber: null, matchDate: new Date('1991-04-01T00:00:00Z') }),
  matchRow(13, 503, 'Cal Third', { rank: 3, value: 13, season: 1992, roundType: 'qualifying_final', roundNumber: null, matchDate: new Date('1992-09-12T00:00:00Z') }),
  matchRow(11, 501, 'Ada First', {}),
];
export const CATEGORY_MATCH: Fixture = {
  route: 'record-category', key: 'single-match', note: 'a single-match board: a null round, a non-numeric (final) round, no ItemList',
  apply: () => setP4({ recordMatch: MATCH }), props: categoryProps('most-goals-in-a-game'),
  expected: expectedFrom([{ table: 'match', rows: MATCH.map((m) => ({ id: `${m.playerId}-${m.matchId}`, values: m })), cols: ['value'] }]), countsOnly: true,
  brownlowText: {}, headings: ['Match performances'], anchors: ['records'], expectedOrder: { match: ['11-501', '12-502', '13-503'] },
  p4: {
    jsonLd: 1, noAflDbRound: true,
    texts: { 'match|11-501|round': '1990 R5', 'match|12-502|round': '1991 —', 'match|13-503|round': '1992 QF', 'match|11-501|date': '5 May 1990' },
    links: { 'match|11-501': ['/matches/501', player('ada-first', 11)] },
  },
};
const seasonRow = (id: number, name: string, over: Partial<SeasonRecordRow>): SeasonRecordRow => ({
  rank: 1, playerId: id, slug: name.toLowerCase().replace(/ /g, '-'), displayName: name, value: 130, season: 1990, clubName: 'Carlton', clubSlug: 'carlton', games: 22, ...over,
});
const SEASON: SeasonRecordRow[] = [
  seasonRow(12, 'Bea Second', { rank: 3, value: 100, clubName: null, clubSlug: null, games: 0 }),
  seasonRow(11, 'Ada First', { rank: 2, value: 120, season: 1990, clubName: 'Fitzroy', clubSlug: 'fitzroy', games: 12 }),
  seasonRow(11, 'Ada First', { rank: 1, value: 130 }),
];
export const CATEGORY_SEASON: Fixture = {
  route: 'record-category', key: 'season-board', note: 'a season board: the same player twice in one season (two clubs), a row with no club and a zero games count',
  apply: () => setP4({ recordSeason: SEASON }), props: categoryProps('most-goals-in-a-season'),
  expected: expectedFrom([{ table: 'season', rows: SEASON.map((s) => ({ id: `${s.playerId}-${s.season}-${s.clubSlug ?? 'none'}`, values: s })), cols: ['value', 'games'] }]), countsOnly: true,
  brownlowText: {}, headings: ['Season leaders'], anchors: ['records'],
  expectedOrder: { season: ['11-1990-carlton', '11-1990-fitzroy', '12-1990-none'] },
  p4: {
    jsonLd: 1, noAflDbRound: true, texts: { 'season|12-1990-none|club': '—', 'season|11-1990-fitzroy|club': 'Fitzroy' },
    links: { 'season|12-1990-none': [player('bea-second', 12), '/seasons/1990'] },
  },
};
export const CATEGORY_EMPTY: Fixture = {
  route: 'record-category', key: 'filtered-empty', note: 'a filter with no result: the filter panel stays and the empty block names it',
  apply: () => setP4({}), props: categoryProps('most-games', { q: 'zzzz' }),
  expected: { nulls: [], zeros: [] }, brownlowText: {}, headings: ['No record holders match those filters'],
  notices: ['Try clearing the club or widening a range.'], p4: { jsonLd: 1, noAflDbRound: true },
};

// --- after-the-siren, coaches, family, father-son -----------------------------------------------------------------
const occ = (over: Partial<AfterSirenOccurrence> = {}): AfterSirenOccurrence => ({
  season: 1998, roundRaw: 'R5', matchDate: '1998-05-02', matchId: 701, opponentName: 'Collingwood', opponentSlug: 'collingwood', kickEffect: 'won', ...over,
});
const siren = (id: number, name: string, over: Partial<AfterSirenRecordRow>): AfterSirenRecordRow => ({
  playerId: id, displayName: name, slug: name.toLowerCase().replace(/ /g, '-'), attempts: 3, goals: 2, behinds: 1, misses: 0, goalsToWin: 1, goalsToDraw: 0,
  firstAttempt: occ(), lastAttempt: occ({ season: 2001, roundRaw: 'GF', matchId: 702, kickEffect: 'drew' }), firstGoal: occ(), lastGoal: occ({ season: 2001, roundRaw: 'GF', matchId: 702 }), ...over,
});
const NO_MATCH = occ({ season: 1999, roundRaw: 'Final', matchDate: null, matchId: null, opponentName: null, opponentSlug: null, kickEffect: 'none' });
const SIREN: AfterSirenRecordRow[] = [
  siren(21, 'Ada Siren', {}),
  siren(22, 'Ben After', { attempts: 5, goals: 0, behinds: 2, misses: 3, goalsToWin: 0, firstAttempt: NO_MATCH, lastAttempt: NO_MATCH, firstGoal: null, lastGoal: null }),
  siren(23, 'Cat Late', { attempts: 4, goals: 1, behinds: 3, misses: 0, goalsToWin: 0, goalsToDraw: 0 }),
];
export const SIREN_FULL: Fixture = {
  route: 'records-after-siren', key: 'full', note: 'an occurrence with no linked match, no opponent and no date; a player with no goal; zero counts; no aside anywhere',
  apply: () => setP4({ sirenRecords: SIREN }), props: () => ({}),
  expected: expectedFrom([
    { table: 'most-attempts', rows: SIREN.map((r) => ({ id: String(r.playerId), values: r })), cols: ['attempts', 'goals', 'behinds', 'misses'] },
    { table: 'most-goals', rows: SIREN.filter((r) => r.goals > 0).map((r) => ({ id: String(r.playerId), values: r })), cols: ['goals', 'goalsToWin', 'goalsToDraw'] },
  ]), countsOnly: true,
  brownlowText: {}, headings: ['Most attempts', 'Most goals', 'About this record'], anchors: ['most-attempts', 'most-goals'],
  expectedOrder: { 'most-attempts': ['22', '23', '21'], 'most-goals': ['21', '23'] },
  p4: {
    jsonLd: 1, noAflDbRound: true,
    texts: { 'most-attempts|22|occurrences': 'Final 1999' },
    links: { 'most-attempts|22': [player('ben-after', 22), '/seasons/1999'], 'most-goals|21': [player('ada-siren', 21), '/matches/701', '/matches/702', '/seasons/1998', '/seasons/2001'] },
  },
};

const coach = (rank: number, id: number, name: string, over: Partial<CoachRecordRow> = {}): CoachRecordRow => ({
  rank, coachId: id, displayName: name, coachOnly: false, playerId: null, playerSlug: null, firstSeason: 1990, lastSeason: 2000, games: 100, wins: 50, draws: 2, losses: 48,
  finals: 4, grandFinals: 0, premierships: 0, winPct: '51.0', ...over,
});
const COACH_ROWS: CoachRecordRow[] = [
  coach(2, 32, 'Bo Coach', { winPct: null, firstSeason: null, lastSeason: null, finals: 0, wins: 0, losses: 0, draws: 0 }),
  coach(1, 31, 'Al Coach', { games: 300, winPct: '60.5', finals: 20, grandFinals: 3, premierships: 2 }),
  coach(3, 33, 'Cy Coach', { winPct: '0.0', premierships: 0 }),
];
export const COACH_RECORDS: Fixture = {
  route: 'records-coaches', key: 'full', note: 'a win percentage that is null, one that is 0.0 (recorded), a coach with no seasons, zero finals',
  apply: () => setP4({ coachByGames: COACH_ROWS, coachByWinPct: [COACH_ROWS[1], COACH_ROWS[2]] }), props: () => ({}),
  expected: expectedFrom([
    { table: 'most-games', rows: COACH_ROWS.map((r) => ({ id: String(r.coachId), values: r })), cols: ['games', 'winPct', 'finals', 'grandFinals', 'premierships'] },
    { table: 'best-win-pct', rows: [COACH_ROWS[1], COACH_ROWS[2]].map((r) => ({ id: String(r.coachId), values: r })), cols: ['games', 'winPct', 'premierships'] },
  ]),
  brownlowText: {}, headings: ['Most games coached', 'Best win percentage', 'About this record'], anchors: ['most-games', 'best-win-pct'],
  expectedOrder: { 'most-games': ['31', '32', '33'], 'best-win-pct': ['31', '33'] },
  p4: {
    jsonLd: 1, links: { 'most-games|31': ['/coaches/al-coach-31'] },
    texts: { 'most-games|32|span': '—', 'most-games|31|record': '50–48–2', 'most-games|33|span': '1990–2000' },
  },
};

const fam = (rank: number, key: string, name: string, over: Partial<FamilyRecordRow> = {}): FamilyRecordRow => ({
  rank, familyKey: key, familyName: name, linkedMembers: 2, combinedGames: 500,
  members: [{ playerId: 51, name: 'Ann Smith', slug: 'ann-smith', games: 300 }, { playerId: 52, name: 'Bob Smith', slug: 'bob-smith', games: 200 }], ...over,
});
const FAMILIES: FamilyRecordRow[] = [
  fam(2, 'jones-b', 'Jones', { combinedGames: 0, members: [{ playerId: 53, name: 'Cy Jones', slug: 'cy-jones', games: 0 }, { playerId: 54, name: 'Di Jones', slug: 'di-jones', games: 0 }] }),
  fam(1, 'smith-a', 'Smith'),
];
export const FAMILY_FULL: Fixture = {
  route: 'records-family', key: 'full', note: 'two families (raw order is rank 2 then 1); the second has zero combined games; the summary strip',
  apply: () => setP4({ familyRows: FAMILIES, familySummary: { families: 2, linkedPlayers: 4 } }), props: () => ({}),
  expected: expectedFrom([
    { table: 'families', rows: [{ id: 'smith-a', values: FAMILIES[1] }, { id: 'jones-b', values: FAMILIES[0] }], cols: ['linkedMembers', 'combinedGames'] },
    { table: 'family-summary', rows: [{ id: 'summary', values: { families: 2, linkedPlayers: 4 } }], cols: ['families', 'linkedPlayers'] },
  ]), countsOnly: true,
  brownlowText: {}, headings: ['Family leaderboard', 'About this record'], anchors: ['families'], expectedOrder: { families: ['smith-a', 'jones-b'] },
  p4: { jsonLd: 1, rowIds: { families: ['smith-a', 'jones-b'] }, links: { 'families|smith-a': [player('ann-smith', 51), player('bob-smith', 52)], 'families|jones-b': [player('cy-jones', 53), player('di-jones', 54)] } },
};

const fs = (id: number, over: Partial<FatherSonRecordRow>): FatherSonRecordRow => ({
  id, fatherPlayerId: 61, fatherSlug: 'old-dad', fatherName: 'Old Dad', fatherGames: 200, sonPlayerId: 62, sonSlug: 'young-son', sonName: 'Young Son', sonGames: 100,
  combinedGames: 300, relationshipLabel: 'father', ...over,
});
const FATHER_SON: FatherSonRecordRow[] = [
  fs(2, { fatherPlayerId: null, fatherSlug: null, fatherName: 'Unlinked Dad', fatherGames: null, combinedGames: null }),
  fs(1, {}),
  fs(3, { sonGames: 0, combinedGames: 200, fatherPlayerId: 63, fatherSlug: 'third-dad', fatherName: 'Third Dad', sonPlayerId: 64, sonSlug: 'third-son', sonName: 'Third Son' }),
];
export const FATHER_SON_FULL: Fixture = {
  route: 'records-father-son', key: 'full', note: 'a selection with an unlinked father (no link; games and combined print the Classic dash as text), a son with zero games; displayed by combined games descending',
  apply: () => setP4({ fatherSonRows: FATHER_SON, fatherSonSummary: { total: 3, bothLinked: 2, oneUnlinked: 1 } }), props: () => ({}),
  expected: expectedFrom([
    // Games are text here (orchestrator ruling P4-O-01): NULL means an unlinked side, not a statistic not recorded.
    { table: 'father-son', rows: FATHER_SON.map((r) => ({ id: String(r.id), values: r })), cols: [] },
    { table: 'father-son-summary', rows: [{ id: 'summary', values: { total: 3, bothLinked: 2, oneUnlinked: 1 } }], cols: ['total', 'bothLinked', 'oneUnlinked'] },
  ]),
  brownlowText: {}, headings: ['Father–son selections', 'About this record'], anchors: ['father-son'], expectedOrder: { 'father-son': ['1', '3', '2'] },
  p4: {
    jsonLd: 1, rowIds: { 'father-son': ['1', '3', '2'] },
    links: { 'father-son|2': [player('young-son', 62)], 'father-son|1': [player('old-dad', 61), player('young-son', 62)] },
    texts: {
      'father-son|2|father': 'Unlinked Dad', 'father-son|1|son': 'Young Son',
      'father-son|2|fatherGames': '—', 'father-son|2|combinedGames': '—', 'father-son|3|sonGames': '0', 'father-son|1|combinedGames': '300',
    },
  },
};

// --- /records/first-kick-goal -------------------------------------------------------------------------------------
type FkgRow = P4State['fkgRows'][number];
const kick = (id: number, over: Partial<FkgRow>): FkgRow => ({
  id, playerId: 41, playerSlug: 'zed-first', playerName: 'Zed First', linkStatus: 'unique', season: 2024, roundRaw: '5', clubName: 'Carlton', clubSlug: 'carlton',
  opponentName: 'Collingwood', opponentSlug: 'collingwood', matchId: 801, matchRoundNumber: 5, consecutiveGoalKicks: 1, noFurtherCareerGoals: false,
  noFurtherCareerKicks: false, kicklessMatchesBeforeFirstKick: 0, ...over,
});
/** Raw order is not by season; Classic sorts by season descending, ties keeping the raw order. */
const KICKS: FkgRow[] = [
  kick(103, { playerId: null, playerSlug: null, playerName: 'Unmatched Kicker', linkStatus: 'unmatched', season: 1999, roundRaw: 'Round 3', clubName: null, clubSlug: null, opponentName: null, opponentSlug: null, matchId: null, matchRoundNumber: null, noFurtherCareerKicks: true }),
  kick(101, { matchRoundNumber: 6, consecutiveGoalKicks: 2 }),
  kick(104, { playerId: 43, playerSlug: 'final-kicker', playerName: 'Final Kicker', season: 2025, roundRaw: 'Qualifying Final', matchId: 805, matchRoundNumber: null, kicklessMatchesBeforeFirstKick: 2 }),
  kick(102, { playerId: 44, playerSlug: 'plain-kicker', playerName: 'Plain Kicker', matchId: 802 }),
];
const HIGHLIGHT = { playerId: 41, playerSlug: 'zed-first', playerName: 'Zed First', season: 2025, roundRaw: '5', matchId: 801, matchRoundNumber: 6 };
const fkgSet = (over: Over): void => setP4({
  fkgSummary: { total: 4, linked: 3, unlinked: 1, earliestSeason: 1897, latestSeason: 2025, multiKick: 1, onlyCareerGoal: 1, matchesResolved: 3 },
  fkgHighlights: { earliest: { ...HIGHLIGHT, playerId: 42, playerSlug: 'old-timer', playerName: 'Old Timer', season: 1897, roundRaw: '1', matchId: null, matchRoundNumber: null }, latest: HIGHLIGHT },
  fkgRows: KICKS,
  fkgByClub: [{ name: 'Collingwood', slug: 'collingwood', players: 1, earliest: 1999, latest: 1999 }, { name: 'Carlton', slug: 'carlton', players: 3, earliest: 1897, latest: 2025 }],
  fkgByDecade: [{ decade: 1990, players: 1 }, { decade: 1890, players: 0 }, { decade: 2020, players: 3 }],
  fkgWithout: [{ name: 'Gold Coast', slug: 'gold-coast' }],
  fkgProvenance: { name: 'Source Name', url: 'https://example.com/source', description: null, importedAt: null },
  ...over,
});
const fkgProps = (query: Record<string, string> = {}) => () => ({ searchParams: Promise.resolve(query) });
export const FKG_FULL: Fixture = {
  route: 'records-first-kick-goal', key: 'full', note: 'a round aside on a list row and on the Most recent tile, none where the numbers agree or the match is unlinked, an unmatched kicker',
  apply: () => fkgSet({}), props: fkgProps(),
  expected: expectedFrom([
    { table: 'by-club', rows: [{ id: 'collingwood', values: { players: 1 } }, { id: 'carlton', values: { players: 3 } }], cols: ['players'] },
    { table: 'by-decade', rows: [{ id: '1990', values: { players: 1 } }, { id: '1890', values: { players: 0 } }, { id: '2020', values: { players: 3 } }], cols: ['players'] },
    { table: 'summary', rows: [{ id: 'summary', values: { total: 4, multiKick: 1, onlyCareerGoal: 1 } }], cols: ['total', 'multiKick', 'onlyCareerGoal'] },
  ]), countsOnly: true,
  brownlowText: {}, headings: ['Every recognised player', 'By club', 'By decade', 'About this record'], anchors: ['players', 'by-club', 'by-decade'],
  expectedOrder: { players: ['104', '101', '102', '103'], 'by-club': ['carlton', 'collingwood'], 'by-decade': ['2020', '1990', '1890'], highlights: ['earliest', 'latest'] },
  p4: {
    jsonLd: 1, rowIds: { players: ['104', '101', '102', '103'] },
    texts: {
      'players|101|round': '5 (AFLDB Round 6)', 'players|102|round': '5', 'players|103|round': 'Round 3', 'players|104|round': 'Qualifying Final',
      'players|103|club': '—', 'players|103|opponent': '—', 'players|101|note': 'Goal with each of first 2 kicks',
      'players|104|note': 'No kick in first 2 matches', 'players|103|note': 'Only career kick', 'players|102|note': '—',
      'highlights|latest|round': '5 (AFLDB Round 6)', 'highlights|earliest|round': '1', 'highlights|earliest|season': '1897', 'highlights|latest|season': '2025',
    },
    links: {
      'players|103': ['/seasons/1999'],
      'players|101': ['/clubs/carlton', '/clubs/collingwood', '/matches/801', player('zed-first', 41), '/seasons/2024'],
      'highlights|latest': ['/matches/801', player('zed-first', 41), '/seasons/2025'],
    },
  },
};
export const FKG_EMPTY: Fixture = {
  route: 'records-first-kick-goal', key: 'filtered-empty', note: 'a filter with no rows and no highlights: the tiles print the season fallback or a dash, every count is zero',
  apply: () => fkgSet({
    fkgSummary: { total: 0, linked: 0, unlinked: 0, earliestSeason: null, latestSeason: 2025, multiKick: 0, onlyCareerGoal: 0, matchesResolved: 0 },
    fkgHighlights: { earliest: null, latest: null }, fkgRows: [], fkgByClub: [], fkgByDecade: [], fkgWithout: [], fkgProvenance: undefined,
  }),
  props: fkgProps({ q: 'zzzz' }),
  expected: expectedFrom([{ table: 'summary', rows: [{ id: 'summary', values: { total: 0, multiKick: 0, onlyCareerGoal: 0 } }], cols: ['total', 'multiKick', 'onlyCareerGoal'] }]),
  countsOnly: true, brownlowText: {}, headings: ['Every recognised player', 'By club', 'By decade', 'About this record'], anchors: ['players', 'by-club', 'by-decade'],
  p4: { jsonLd: 1, rowIds: { players: [] }, texts: { 'highlights|earliest|season': '—', 'highlights|latest|season': '2025' } },
};

export const RECORD_FIXTURES: Fixture[] = [
  RECORDS_INDEX, CATEGORY_CAREER, CATEGORY_BROWNLOW, CATEGORY_MATCH, CATEGORY_SEASON, CATEGORY_FILTERED, CATEGORY_EMPTY,
  SIREN_FULL, COACH_RECORDS, FAMILY_FULL, FATHER_SON_FULL, FKG_FULL, FKG_EMPTY,
];
