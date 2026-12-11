// tests | Match page venue match history and grid solver fixtures for P5 parity
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import type { GridCellRow, GridCellSummary } from '@/db/queries/grid-solver';
import type { MatchDetail, MatchPlayerRow } from '@/db/queries/matches';
import type { VenueMatchRow } from '@/db/queries/venues';
import type { VenuePageRow } from '@/components/site-design/pages/types';
import { DEFAULT_SITE_SETTINGS } from '@/lib/site-settings';
import { DEFAULT_BOARD_STATE, serializeBoardState, type GridBoardState } from '@/search/grid-solver-spec';

import { expectedFrom } from './fixtures-player';
import { setP5 } from './fixtures-search';
import type { Fixture } from './model';

const d = (iso: string): Date => new Date(`${iso}T00:00:00Z`);
const TOO_MANY = 'Too many searches';
const kind = (k: 'null' | 'zero' | 'value'): number | null => (k === 'null' ? null : k === 'zero' ? 0 : 1);

// --- /matches/[id] ----------------------------------------------------------------------------------------------
const matchProps = (id: string) => () => ({ params: Promise.resolve({ id }) });
const detail = (over: Partial<MatchDetail>): MatchDetail => ({
  id: 700, season: 1990, roundType: 'home_and_away', roundNumber: 5, roundCode: 'R5', isFinal: false, matchDate: d('1990-05-05'), matchTime: null,
  venueName: 'MCG', venueSlug: 'mcg', homeClubId: 1, homeName: 'Carlton', homeSlug: 'carlton', awayClubId: 2, awayName: 'Essendon', awaySlug: 'essendon',
  homeGoals: 14, homeBehinds: 8, homeScore: 92, awayGoals: 12, awayBehinds: 6, awayScore: 78, result: 'home_win', winnerName: 'Carlton', margin: 14,
  attendance: 45000, matchEvent: null, ...over,
});
const plr = (playerId: number, name: string, clubId: number, over: Partial<MatchPlayerRow> = {}): MatchPlayerRow => ({
  playerId, slug: name.toLowerCase().replace(/ /g, '-'), displayName: name, clubId, goals: 2, behinds: 1, kicks: 12, handballs: 8, disposals: 20, marks: 5, tackles: 3,
  hitouts: 0, brownlowVotes: null, ...over,
});
const FULL_PLAYERS: MatchPlayerRow[] = [
  plr(302, 'Cal Second', 1, { goals: null, behinds: null, kicks: null, handballs: null, disposals: null, marks: null, tackles: null, hitouts: null, brownlowVotes: 0 }),
  plr(301, 'Ada First', 1, { goals: 0, disposals: 30, brownlowVotes: 3 }),
  plr(303, 'Dee Third', 1, { disposals: 12, brownlowVotes: null, hitouts: 4 }),
  plr(401, 'Eve Away', 2, { disposals: 25, goals: 0, brownlowVotes: 2 }),
  plr(402, 'Fay Away', 2, { disposals: 25, tackles: null, brownlowVotes: null }),
];
type PeriodSpec = { clubId: number; period: number; goals: number | null; behinds: number | null; points: number | null };
const FULL_PERIODS: PeriodSpec[] = [
  { clubId: 1, period: 1, goals: 3, behinds: 2, points: 20 }, { clubId: 1, period: 2, goals: 7, behinds: 4, points: 46 },
  { clubId: 1, period: 3, goals: null, behinds: null, points: null }, { clubId: 1, period: 4, goals: 14, behinds: 8, points: 92 },
  { clubId: 2, period: 1, goals: null, behinds: null, points: 0 }, { clubId: 2, period: 2, goals: 5, behinds: 5, points: 35 },
  { clubId: 2, period: 3, goals: 9, behinds: 6, points: 60 },
];
const squadExpected = (slugs: Record<string, MatchPlayerRow[]>) => Object.entries(slugs).map(([slug, rows]) => ({
  table: `squad-${slug}`, rows: rows.map((p) => ({ id: String(p.playerId), values: p })), cols: ['goals', 'behinds', 'kicks', 'handballs', 'disposals', 'marks', 'tackles', 'hitouts'] as const,
}));
const periodExpected = (rows: Record<string, ('null' | 'zero' | 'value')[]>) => ({
  table: 'periods', cols: Array.from({ length: Object.values(rows)[0].length }, (_, i) => `period${i + 1}`),
  rows: Object.entries(rows).map(([id, kinds]) => ({ id, values: Object.fromEntries(kinds.map((k, i) => [`period${i + 1}`, kind(k)])) })),
});
const bvText = (rows: MatchPlayerRow[], slug: string): Record<string, string> => Object.fromEntries(
  rows.map((p) => [`squad-${slug}|${p.playerId}|bv`, p.brownlowVotes === null ? '—' : String(p.brownlowVotes)]),
);
export const MATCH_FULL: Fixture = {
  route: 'match', key: 'full', note: 'four quarters, a null and a zero quarter, per-player null and zero statistics, Brownlow votes 3, 0 and not recorded, a recorded crowd',
  apply: () => setP5({
    matchDetail: detail({}), matchPeriods: FULL_PERIODS, matchPlayers: FULL_PLAYERS,
  }), props: matchProps('700'),
  expected: expectedFrom([
    ...squadExpected({ carlton: FULL_PLAYERS.filter((p) => p.clubId === 1), essendon: FULL_PLAYERS.filter((p) => p.clubId === 2) }),
    periodExpected({ carlton: ['value', 'value', 'null', 'value'], essendon: ['zero', 'value', 'value', 'null'] }),
    { table: 'crowd', rows: [{ id: 'summary', values: { attendance: 45000 } }], cols: ['attendance'] },
  ]),
  brownlowText: { ...bvText(FULL_PLAYERS.filter((p) => p.clubId === 1), 'carlton'), ...bvText(FULL_PLAYERS.filter((p) => p.clubId === 2), 'essendon') },
  headings: ['Quarter by quarter'], expectedOrder: { 'squad-carlton': ['301', '303', '302'], 'squad-essendon': ['401', '402'] },
  p5: {
    absent: [TOO_MANY], designAnchors: ['quarter-by-quarter', 'squad-carlton', 'squad-essendon'],
    shows: ['Cumulative score at each break, as published.', 'Round 5 · 1990', 'Carlton by'],
  },
  p4: { jsonLd: 2, links: { 'periods|carlton': ['/clubs/carlton'], 'squad-carlton|301': ['/players/ada-first-301'] }, texts: { 'periods|carlton|club': 'Carlton' } },
};
const ET_PERIODS: PeriodSpec[] = [1, 2].flatMap((clubId) => [1, 2, 3, 4, 5, 6].map((period) => ({
  clubId, period, goals: period, behinds: 1, points: period * 6 + 1,
})));
export const MATCH_NO_BV: Fixture = {
  route: 'match', key: 'extra-time-draw-no-crowd', note: 'a drawn match with two extra-time periods, an unrecorded crowd, no Brownlow column, one side with no listed players',
  apply: () => setP5({
    matchDetail: detail({
      id: 701, result: 'draw', winnerName: null, margin: 0, attendance: null, homeScore: 37, awayScore: 37, homeGoals: 6, homeBehinds: 1, awayGoals: 6, awayBehinds: 1,
      venueSlug: null, venueName: 'Unlinked Oval', matchEvent: 'Grand Final', roundType: 'grand_final', roundNumber: null,
    }),
    matchPeriods: ET_PERIODS, matchPlayers: FULL_PLAYERS.filter((p) => p.clubId === 1).map((p) => ({ ...p, brownlowVotes: null })),
  }), props: matchProps('701'),
  expected: expectedFrom([
    ...squadExpected({ carlton: FULL_PLAYERS.filter((p) => p.clubId === 1) }),
    periodExpected({ carlton: ['value', 'value', 'value', 'value', 'value', 'value'], essendon: ['value', 'value', 'value', 'value', 'value', 'value'] }),
    { table: 'crowd', rows: [{ id: 'summary', values: { attendance: null } }], cols: ['attendance'] },
  ]),
  brownlowText: {}, headings: ['Quarter by quarter'], expectedOrder: { 'squad-carlton': ['301', '303', '302'] },
  p5: { absent: [TOO_MANY, 'Essendon by'], designAnchors: ['quarter-by-quarter', 'squad-carlton'], shows: ['ET periods are extra time.', 'Draw', 'Unlinked Oval'] },
  p4: { jsonLd: 2, texts: { 'periods|essendon|club': 'Essendon' } },
};

// --- /venues/[slug]/matches -------------------------------------------------------------------------------------
const VENUE: VenuePageRow = { id: 7, slug: 'mcg', canonicalName: 'Melbourne Cricket Ground', legacyName: null, firstSeason: 1897, lastSeason: null };
const vmatch = (id: number, over: Partial<VenueMatchRow> = {}): VenueMatchRow => ({
  id, season: 1990, matchDate: d('1990-05-05'), roundType: 'home_and_away', roundNumber: 5, homeName: 'Carlton', homeSlug: 'carlton', awayName: 'Essendon',
  awaySlug: 'essendon', homeScore: 92, awayScore: 78, attendance: 45000, ...over,
});
const VM_ROWS = [vmatch(801), vmatch(802, { attendance: null }), vmatch(803, { attendance: 0, season: 1989 })];
const venueProps = (page?: string) => () => ({ params: Promise.resolve({ slug: 'mcg' }), searchParams: Promise.resolve(page ? { page } : {}) });
export const VENUE_ROWS: Fixture = {
  route: 'venue-matches', key: 'rows', note: 'one page of 100: a recorded, a never-recorded and a zero crowd; the caption range; the pager',
  apply: () => setP5({ venueRow: VENUE, venueMatches: { rows: VM_ROWS, total: 250 } }), props: venueProps(),
  expected: expectedFrom([{ table: 'match-history', rows: VM_ROWS.map((m) => ({ id: String(m.id), values: { crowd: m.attendance } })), cols: ['crowd'] }]),
  brownlowText: {}, headings: [], expectedOrder: { 'match-history': ['801', '802', '803'] },
  p5: { absent: [TOO_MANY], shows: ['Melbourne Cricket Ground — matches 1–100 of 250, newest first'] },
  p4: { jsonLd: 1, texts: { 'match-history|801|score': '92–78', 'match-history|801|round': '1990 R5' }, links: { 'match-history|801': ['/matches/801', '/clubs/carlton', '/clubs/essendon'] } },
};
export const VENUE_EMPTY: Fixture = {
  route: 'venue-matches', key: 'none-played', note: 'a venue with no recorded match (not on DEV: fixture only): the empty block and the h1 kept',
  apply: () => setP5({ venueRow: VENUE, venueMatches: { rows: [], total: 0 } }), props: venueProps(), expected: { nulls: [], zeros: [] }, brownlowText: {},
  headings: ['No matches found'], notices: ['No matches found'], p5: { absent: [TOO_MANY], shows: ['Back to Melbourne Cricket Ground'] }, p4: { jsonLd: 1 },
};
export const VENUE_FIXTURES: Fixture[] = [VENUE_ROWS, VENUE_EMPTY];
export const MATCH_FIXTURES: Fixture[] = [MATCH_FULL, MATCH_NO_BV];

// --- /grid-solver -----------------------------------------------------------------------------------------------
const board = (over: Partial<GridBoardState> = {}): GridBoardState => ({ ...DEFAULT_BOARD_STATE, ...over });
const INCOMPLETE = board({ rows: [{ builder: 'career_games_min', params: { games: '' } }, DEFAULT_BOARD_STATE.rows[1], DEFAULT_BOARD_STATE.rows[2]] });
const top = (id: number, name: string): GridCellSummary['top'] => ({ id, slug: name.toLowerCase().replace(/ /g, '-'), displayName: name, debutSeason: 1990, finalSeason: 2001, games: 200 });
const solved = (eligible: number, name: string | null, emptyAxis: GridCellSummary['emptyAxis'] = null): GridCellSummary => ({
  eligible, emptyAxis, top: name === null ? null : top(eligible, name),
});
const CELLS: Record<string, GridCellSummary | 'timeout'> = {
  '50x1990': solved(120, 'Ada First'), '50x2000': solved(0, null), '50x2010': 'timeout',
  '150x1990': solved(0, null, 'both'), '150x2000': solved(45, 'Bea Second'), '150x2010': solved(0, null, 'col'),
  '300x1990': solved(3, 'Cal Third'), '300x2000': solved(0, null, 'row'), '300x2010': solved(1, 'Dee Fourth'),
};
const GRID_ROWS: GridCellRow[] = [
  { id: 11, slug: 'ada-first', displayName: 'Ada First', debutSeason: 1990, finalSeason: 2001, games: 301, goals: 0 },
  { id: 12, slug: 'bea-second', displayName: 'Bea Second', debutSeason: null, finalSeason: null, games: 0, goals: 0 },
  { id: 13, slug: 'cal-third', displayName: 'Cal Third', debutSeason: 1995, finalSeason: 1995, games: 55, goals: 120 },
];
const gridState = (over: object = {}) => setP5({
  settings: { ...DEFAULT_SITE_SETTINGS, gridAudience: 'public' }, gridCells: CELLS, gridRows: { rows: GRID_ROWS, total: 45 },
  gridClubs: [{ id: 1, name: 'Carlton', isActive: true }], gridVenues: [{ id: 7, name: 'MCG' }], gridAwards: [{ id: 3, name: 'Brownlow Medal', category: 'competition' }],
  gridCoaches: [{ id: 5, name: 'Ron Coach (1950–1960)' }], gridNames: new Map(), ...over,
});
const gridProps = (state?: GridBoardState, cell?: string, page?: string) => () => ({
  searchParams: Promise.resolve({ ...(state ? { g: serializeBoardState(state) } : {}), ...(cell ? { cell } : {}), ...(page ? { page } : {}) }),
});
const gridExpected = expectedFrom([{ table: 'drill-down', rows: GRID_ROWS.map((r) => ({ id: String(r.id), values: r })), cols: ['games', 'goals'] }]);
const gridFacts = { jsonLd: 0, rowIds: { board: ['0', '1', '2'] }, links: { 'drill-down|11': ['/players/ada-first-11'] }, texts: { 'drill-down|12|span': '—' } };
const GRID_P5 = { absent: [TOO_MANY], designAnchors: ['grid-filters', 'grid-board', 'grid-drill-down'] };
export const GRID_DEFAULT: Fixture = {
  route: 'grid-solver', key: 'default-board', note: 'the default board: a solved, a no-answer, a timed-out and three empty-axis squares; the first solved square opens its drill-down with a zero and a no-span player',
  apply: () => gridState(), props: gridProps(), expected: gridExpected, countsOnly: true, brownlowText: {},
  headings: ['The board'], p5: GRID_P5, p4: gridFacts,
};
export const GRID_INCOMPLETE: Fixture = {
  route: 'grid-solver', key: 'incomplete-axis', note: 'an axis with no value: its squares read "define both axes"; the open square falls to the first solved one',
  apply: () => gridState(), props: gridProps(INCOMPLETE), expected: gridExpected, countsOnly: true, brownlowText: {},
  headings: ['The board'], p5: GRID_P5, p4: gridFacts,
};
export const GRID_EMPTY_AXIS: Fixture = {
  route: 'grid-solver', key: 'open-empty-axis', note: 'the open square has an axis matching nobody: the drill-down prints "No data" and the axis note, not "No answer"',
  apply: () => gridState({ gridRows: { rows: [], total: 0 } }), props: gridProps(undefined, '1-2'), expected: { nulls: [], zeros: [] }, brownlowText: {},
  headings: ['The board', 'No data'], notices: ['No data'], p5: GRID_P5, p4: { jsonLd: 0, rowIds: { board: ['0', '1', '2'] } },
};
export const GRID_TIMEOUT: Fixture = {
  route: 'grid-solver', key: 'drill-down-timeout', note: 'the drill-down query times out: the "Timed out" panel replaces the list', apply: () => gridState({ gridRows: 'timeout' }),
  props: gridProps(), expected: { nulls: [], zeros: [] }, brownlowText: {}, headings: ['The board', 'Timed out'], notices: ['Timed out'],
  p5: GRID_P5, p4: { jsonLd: 0, rowIds: { board: ['0', '1', '2'] } },
};
export const GRID_FIXTURES: Fixture[] = [GRID_DEFAULT, GRID_INCOMPLETE, GRID_EMPTY_AXIS, GRID_TIMEOUT];
