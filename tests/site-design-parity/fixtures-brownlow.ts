// tests | Brownlow index and year fixtures for P4 parity
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import type {
  BrownlowLeaderRow, BrownlowSeasonCountRow, BrownlowWinnerRow, MultipleBrownlowWinnerRow,
} from '@/db/queries/brownlow';

import { expectedFrom } from './fixtures-player';
import { setP4 } from './fixtures-records';
import type { Fixture } from './model';

const slug = (name: string): string => name.toLowerCase().replace(/ /g, '-');
const player = (name: string, id: number): string => `/players/${slug(name)}-${id}`;

// --- /brownlow ---------------------------------------------------------------------------------------------------
const leader = (rank: number, id: number, name: string, votes: number, medals: number, games: number): BrownlowLeaderRow => ({
  rank, playerId: id, slug: slug(name), displayName: name, votes, medals, games,
});
/** Raw order is not by rank; Classic sorts by rank ascending. */
const LEADERS: BrownlowLeaderRow[] = [
  leader(2, 12, 'Bea Second', 987, 0, 0),
  leader(1, 11, 'Ada First', 1234, 3, 300),
  leader(3, 13, 'Cal Third', 12, 1, 20),
];
const winner = (season: number, id: number, name: string, votes: number, club: string | null, clubSlug: string | null): BrownlowWinnerRow => ({
  season, playerId: id, slug: slug(name), displayName: name, votes, clubName: club, clubSlug,
});
/** 2003 is shared by three; the first of them has a club name with no slug, so Classic prints a dash. */
const WINNERS: BrownlowWinnerRow[] = [
  winner(1990, 204, 'Dee Winner', 20, 'Carlton', 'carlton'),
  winner(2003, 201, 'Ric Buck', 25, 'Carlton', 'carlton'),
  winner(2003, 202, 'Goo Goodes', 25, 'Sydney', 'sydney'),
  winner(2003, 203, 'Rick Third', 25, 'Old Club', null),
];
const MULTIPLE: MultipleBrownlowWinnerRow[] = [
  { playerId: 13, slug: 'cal-third', displayName: 'Cal Third', medals: 2, seasons: [1960, 1965] },
  { playerId: 11, slug: 'ada-first', displayName: 'Ada First', medals: 3, seasons: [1990, 1995, 2000] },
];

const leaderText = (rows: BrownlowLeaderRow[]): Record<string, string> => Object.fromEntries(rows.flatMap((r) => [
  [`leaders|${r.playerId}|votes`, r.votes.toLocaleString('en-AU')], [`leaders|${r.playerId}|medals`, r.medals > 0 ? String(r.medals) : '—'],
]));
const winnerText = (rows: BrownlowWinnerRow[]): Record<string, string> => Object.fromEntries(rows.map((r) => [`winners|${r.season}-${r.playerId}|votes`, String(r.votes)]));
const indexProps = (query: Record<string, string> = {}) => () => ({ searchParams: Promise.resolve(query) });
const INDEX_ANCHORS = ['leaders', 'winners', 'multiple', 'brownlow-leaders', 'brownlow-winners', 'multiple-winners'];

export const BROWNLOW_INDEX_FULL: Fixture = {
  route: 'brownlow-index', key: 'full', note: 'three leaders (a zero games count, zero medals printed as a dash), a shared 2003 winner with a no-slug club, multiple winners',
  apply: () => setP4({ brownlowLeaders: { rows: LEADERS, total: LEADERS.length }, brownlowWinners: WINNERS, brownlowMultiple: MULTIPLE }),
  props: indexProps(),
  expected: expectedFrom([
    { table: 'leaders', rows: LEADERS.map((r) => ({ id: String(r.playerId), values: r })), cols: ['games'] },
    { table: 'multiple', rows: MULTIPLE.map((r) => ({ id: String(r.playerId), values: r })), cols: ['medals'] },
  ]), countsOnly: true,
  brownlowText: { ...leaderText(LEADERS), ...winnerText(WINNERS) },
  headings: [], anchors: INDEX_ANCHORS,
  notices: ['Awarded to the fairest and best player of the season, first presented in 1924.'],
  expectedOrder: { leaders: ['11', '12', '13'], winners: ['2003-201', '2003-202', '2003-203', '1990-204'], multiple: ['11', '13'] },
  p4: {
    jsonLd: 0, noAflDbRound: true,
    texts: {
      'leaders|11|rank': '1', 'winners|2003-201|club': 'Carlton', 'winners|2003-203|club': '—', 'winners|1990-204|season': '1990',
      'multiple|11|seasons': '1990, 1995, 2000',
    },
    links: {
      'leaders|11': [player('Ada First', 11)], 'winners|2003-203': ['/brownlow/2003', player('Rick Third', 203)],
      'winners|2003-202': ['/brownlow/2003', '/clubs/sydney', player('Goo Goodes', 202)],
      'multiple|11': ['/brownlow/1990', '/brownlow/1995', '/brownlow/2000', player('Ada First', 11)],
    },
  },
};
export const BROWNLOW_INDEX_FILTERED: Fixture = {
  route: 'brownlow-index', key: 'filters-carried', note: 'both filter forms carry applied values; both are described in the subtitle; the winners and multiple-winners tables are empty',
  apply: () => setP4({ brownlowLeaders: { rows: [LEADERS[1], LEADERS[0]], total: 40 }, brownlowWinners: [], brownlowMultiple: [] }),
  props: indexProps({ lq: 'a', lvotes_min: '5', club: 'carlton', season_max: '1990' }),
  expected: expectedFrom([{ table: 'leaders', rows: [LEADERS[1], LEADERS[0]].map((r) => ({ id: String(r.playerId), values: r })), cols: ['games'] }]), countsOnly: true,
  brownlowText: leaderText([LEADERS[1], LEADERS[0]]),
  headings: ['No winners match those filters', 'No multiple winners found'], anchors: INDEX_ANCHORS,
  notices: ['Leaders: Player: “a”', 'Winners: Club: Carlton', 'Try widening the season range or clearing the club.'],
  expectedOrder: { leaders: ['11', '12'] }, p4: { jsonLd: 0, noAflDbRound: true },
};
export const BROWNLOW_INDEX_EMPTY: Fixture = {
  route: 'brownlow-index', key: 'empty', note: 'nothing recorded: every table prints its empty block',
  apply: () => setP4({}), props: indexProps(),
  expected: { nulls: [], zeros: [] }, brownlowText: {}, headings: ['No players match those filters', 'No winners match those filters', 'No multiple winners found'],
  anchors: INDEX_ANCHORS, p4: { jsonLd: 0, noAflDbRound: true },
};

// --- /brownlow/[year] --------------------------------------------------------------------------------------------
const count = (id: number, name: string, votes: number, voteRank: number | null, over: Partial<BrownlowSeasonCountRow> = {}): BrownlowSeasonCountRow => ({
  playerId: id, slug: slug(name), displayName: name, votes, voteRank, isWinner: false, isIneligible: false, games: 18, ...over,
});
const yearProps = (year: string) => () => ({ params: Promise.resolve({ year }) });
const yearText = (rows: BrownlowSeasonCountRow[]): Record<string, string> => Object.fromEntries(rows.flatMap((r) => [
  [`vote-count|${r.playerId}|voteRank`, r.voteRank === null ? '—' : String(r.voteRank)], [`vote-count|${r.playerId}|votes`, String(r.votes)],
]));
const SHARED: BrownlowSeasonCountRow[] = [
  count(204, 'Lee Late', 3, null, { isIneligible: true, games: null }),
  count(201, 'Ric Buck', 25, 1, { isWinner: true, games: 22 }),
  count(205, 'Pat Plain', 10, 4, { games: 0 }),
  count(202, 'Goo Goodes', 25, 1, { isWinner: true, games: null }),
  count(203, 'Rick Third', 25, 1, { isWinner: true }),
];
export const BROWNLOW_YEAR_SHARED: Fixture = {
  route: 'brownlow-year', key: 'shared-2003', note: 'a count shared by three winners, a null vote rank (sorted last), games null and games 0, a recorded-ineligible row',
  apply: () => setP4({ brownlowYearRows: SHARED }), props: yearProps('2003'),
  expected: expectedFrom([{ table: 'vote-count', rows: SHARED.map((r) => ({ id: String(r.playerId), values: r })), cols: ['games'] }]),
  brownlowText: yearText(SHARED), headings: ['Full vote count'],
  expectedOrder: { 'vote-count': ['201', '202', '203', '205', '204'] },
  p4: {
    jsonLd: 2, noAflDbRound: true,
    texts: {
      'vote-count|201|status': 'Winner', 'vote-count|204|status': 'Recorded ineligible', 'vote-count|205|status': '',
    },
    segments: { 'subtitle|winners': ['Shared by Ric Buck, Goo Goodes and Rick Third with 25 votes · 2003 season'] },
    links: { 'vote-count|201': [player('Ric Buck', 201)], 'subtitle|winners': [player('Ric Buck', 201), player('Goo Goodes', 202), player('Rick Third', 203), '/seasons/2003'] },
  },
};
const SINGLE: BrownlowSeasonCountRow[] = [
  count(301, 'Sam Single', 30, 1, { isWinner: true, games: 21 }),
  count(302, 'Tim Second', 28, 2),
];
export const BROWNLOW_YEAR_SINGLE: Fixture = {
  route: 'brownlow-year', key: 'single-winner', note: 'one winner: the subtitle reads "Won by"; no null rank, no null games, no zero',
  apply: () => setP4({ brownlowYearRows: SINGLE }), props: yearProps('2024'),
  expected: expectedFrom([{ table: 'vote-count', rows: SINGLE.map((r) => ({ id: String(r.playerId), values: r })), cols: ['games'] }]), countsOnly: true,
  brownlowText: yearText(SINGLE), headings: ['Full vote count'], expectedOrder: { 'vote-count': ['301', '302'] },
  p4: { jsonLd: 2, noAflDbRound: true, segments: { 'subtitle|winners': ['Won by Sam Single with 30 votes · 2024 season'] }, links: { 'subtitle|winners': [player('Sam Single', 301), '/seasons/2024'] } },
};

export const BROWNLOW_FIXTURES: Fixture[] = [
  BROWNLOW_INDEX_FULL, BROWNLOW_INDEX_FILTERED, BROWNLOW_INDEX_EMPTY, BROWNLOW_YEAR_SHARED, BROWNLOW_YEAR_SINGLE,
];
