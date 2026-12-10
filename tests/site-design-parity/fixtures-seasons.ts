// tests | Seasons index and season year parity fixtures
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import type { SeasonMatchRow, SeasonYearDesignProps } from '@/components/site-design/pages/types';
import type { LadderRow, SeasonSummary } from '@/db/queries/seasons';
import type { RoundLadderRow, RoundVoteRow } from '@/db/queries/rounds';
import { DEFAULT_SITE_SETTINGS } from '@/lib/site-settings';

import { ALL_CLUBS } from './fixtures-clubs';
import { expectedFrom } from './fixtures-player';
import type { Fixture } from './model';
import { state, type P3State } from './state';

const summary = (year: number, over: Partial<SeasonSummary> = {}): SeasonSummary => ({
  year, league: year < 1990 ? 'VFL' : 'AFL', isComplete: true, status: 'complete', dataThroughDate: null, lastLoadedRound: null,
  firstMatchDate: null, lastMatchDate: null, matchCount: 207, clubCount: 18, premierName: 'Carlton', premierSlug: 'carlton', ...over,
});
const set = (over: Partial<P3State>): void => { Object.assign(state, { settings: DEFAULT_SITE_SETTINGS, allClubs: ALL_CLUBS, ...over }); };
const rows = (table: string, items: { id: string; values: object }[], cols: string[]) => ({ table, rows: items, cols });

/** Raw order is ascending so Classic's default newest-first sort (`defaultSort="season"` desc) is proved, not assumed. */
const INDEX_ROWS: SeasonSummary[] = [
  summary(1897, { matchCount: 0, clubCount: 0, premierName: 'Essendon', premierSlug: 'essendon' }),
  summary(1911, { matchCount: null, clubCount: null }),
  summary(2025),
  summary(2026, { isComplete: false, status: 'in_progress', premierName: null, premierSlug: null, matchCount: 5 }),
];
const indexExpected = (list: SeasonSummary[]) => expectedFrom([
  rows('seasons', list.map((s) => ({ id: String(s.year), values: s })), ['matchCount', 'clubCount']),
]);

export const SEASONS_INDEX_FULL: Fixture = {
  route: 'seasons-index', key: 'full', note: 'a zero-match season, a season with no recorded counts, an in-progress season with no premier',
  apply: () => set({ seasonList: INDEX_ROWS, seasonLeagues: ['AFL', 'VFL'] }),
  props: () => ({ searchParams: Promise.resolve({ league: 'VFL' }) }),
  expected: indexExpected(INDEX_ROWS), brownlowText: {}, headings: ['Seasons'], anchors: ['seasons'],
  expectedOrder: { seasons: ['2026', '2025', '1911', '1897'] },
};
export const SEASONS_INDEX_EMPTY: Fixture = {
  route: 'seasons-index', key: 'empty', note: 'a filter that matches nothing: the empty state and its h2',
  apply: () => set({ seasonList: [], seasonLeagues: ['AFL', 'VFL'] }),
  props: () => ({ searchParams: Promise.resolve({}) }),
  expected: { nulls: [], zeros: [] }, brownlowText: {}, headings: ['Seasons', 'No seasons match those filters'],
  notices: ['Try widening the season range or clearing the premier.'], anchors: ['seasons'],
};

// ---- /seasons/[year] ----

type Match = SeasonMatchRow;
const match = (id: number, roundType: string, roundNumber: number | null, over: Partial<Match> = {}): Match => ({
  id, season: 1964, roundType, roundNumber, matchDate: new Date('1964-05-02T00:00:00Z'), homeName: 'Carlton', homeSlug: 'carlton',
  awayName: 'Collingwood', awaySlug: 'collingwood', homeScore: 80, awayScore: 70, venueName: 'MCG', attendance: 31000, ...over,
});
const ladder = (clubId: number, slug: string, name: string, over: Partial<LadderRow> = {}): LadderRow => ({
  clubId, clubName: name, clubSlug: slug, played: 18, wins: 10, draws: 0, losses: 8, pointsFor: 1500, pointsAgainst: 1400,
  percentage: '107.1', premiershipPoints: 40, ladderRank: 4, isPremier: false, ...over,
});
const roundLadder = (clubId: number, slug: string, name: string, rank: number, over: Partial<RoundLadderRow> = {}): RoundLadderRow => ({
  roundNumber: 5, clubId, clubName: name, clubSlug: slug, played: 5, wins: 3, draws: 0, losses: 2, pointsFor: 400, pointsAgainst: 380,
  percentage: '105.3', premiershipPoints: 12, ladderRank: rank, ...over,
});
const vote = (id: number, name: string, votes: number, clubSlug: string | null): RoundVoteRow => ({
  roundNumber: 5, id, slug: name.toLowerCase().replace(/ /g, '-'), displayName: name, votes, clubName: clubSlug ? 'Carlton' : null, clubSlug,
});
const top = (id: number, name: string, value: number, clubSlug: string | null) => ({
  id, slug: name.toLowerCase().replace(/ /g, '-'), displayName: name, clubName: clubSlug ? 'Carlton' : null, clubSlug, value, games: 18,
});
const winner = (id: number, name: string, over: object = {}) => ({
  id, season: 1964, playerId: id, playerSlug: name.toLowerCase().replace(/ /g, '-'), playerName: name, linkStatus: 'unique',
  clubId: 1, clubName: 'Carlton', clubSlug: 'carlton', clubNameRaw: null, votes: null, position: null, isCaptain: false,
  isViceCaptain: false, note: null, ...over,
});

const LADDER_1964: LadderRow[] = [
  ladder(19, 'south-melbourne', 'South Melbourne', { ladderRank: null, percentage: null, premiershipPoints: null }),
  ladder(7, 'fitzroy', 'Fitzroy', { ladderRank: 5, percentage: '0.0', pointsFor: 0, wins: 0 }),
  ladder(8, 'footscray', 'Footscray', { ladderRank: 3 }),
  ladder(1, 'carlton', 'Carlton', { ladderRank: 2, isPremier: true }),
];
const MATCHES_1964: Match[] = [
  match(1001, 'home_and_away', 5),
  match(1002, 'home_and_away', 5, { homeName: 'Footscray', homeSlug: 'footscray', awayName: 'South Melbourne', awaySlug: 'south-melbourne', attendance: null }),
  match(1003, 'home_and_away', 6, { homeName: 'Fitzroy', homeSlug: 'fitzroy', awayName: 'Footscray', awaySlug: 'footscray', attendance: 0 }),
  match(1090, 'qualifying_final', null, { attendance: 52000 }),
  match(1099, 'grand_final', null, { attendance: 102000 }),
];
const BROWNLOW_1964 = [
  { id: 912, slug: 'ineligible-player', displayName: 'Ineligible Player', votes: 0, isWinner: false, isIneligible: true },
  { id: 910, slug: 'winner-player', displayName: 'Winner Player', votes: 26, isWinner: true, isIneligible: false },
  { id: 911, slug: 'second-player', displayName: 'Second Player', votes: 20, isWinner: false, isIneligible: false },
];
const GOALKICKERS_1964 = [
  { id: 921, slug: 'low-scorer', displayName: 'Low Scorer', clubName: null, clubSlug: null, goals: 0, games: 18 },
  { id: 920, slug: 'top-scorer', displayName: 'Top Scorer', clubName: 'Carlton', clubSlug: 'carlton', goals: 100, games: 18 },
];

function seasonFull(): Partial<P3State> {
  return {
    season: summary(1964, { premierName: 'Melbourne', premierSlug: 'melbourne' }), seasonLadder: LADDER_1964, seasonMatches: MATCHES_1964,
    seasonGoalkickers: GOALKICKERS_1964, seasonBrownlow: BROWNLOW_1964,
    seasonTop: {
      marks: [top(930, 'Mark Taker', 200, 'carlton'), top(931, 'No Club', 190, null)], kicks: [top(932, 'Kick King', 400, 'carlton')],
      handballs: [top(933, 'Hand Baller', 300, 'carlton')], disposals: [top(934, 'Disposal Dan', 700, 'carlton')],
      tackles: [top(935, 'Tackle Tom', 90, null)],
    },
    roundLadder: [roundLadder(1, 'carlton', 'Carlton', 1), roundLadder(8, 'footscray', 'Footscray', 2, { percentage: null, premiershipPoints: 0 })],
    roundVotes: [vote(910, 'Winner Player', 3, 'carlton'), vote(911, 'Second Player', 0, null)],
    allAustralian: [
      winner(940, 'Linked Back', { position: 'Back pocket', isCaptain: true }), winner(941, 'Unlinked Half', { playerId: null, playerSlug: null, linkStatus: 'unresolved', position: null }),
    ] as SeasonYearDesignProps['allAustralianTeam'],
    seasonBestAndFairest: [{
      id: 950, awardName: 'Charles Sutton Medal', awardSlug: 'charles-sutton-medal', clubName: 'Footscray', clubSlug: 'footscray', playerId: 951,
      playerSlug: 'bf-player', playerName: 'BF Player', linkStatus: 'unique', votes: null,
    }, {
      id: 952, awardName: 'Unclubbed Medal', awardSlug: 'unclubbed-medal', clubName: null, clubSlug: null, playerId: null, playerSlug: null,
      playerName: 'Unmatched BF', linkStatus: 'unresolved', votes: null,
    }],
    risingStarNominations: [{
      id: 960, season: 1964, roundNumber: 3, playerId: 961, playerSlug: 'rising-star', playerName: 'Rising Star', linkStatus: 'unique',
      clubName: 'Carlton', clubSlug: 'carlton', opponentName: null, opponentSlug: null, isWinner: true, isIneligible: false,
      ineligibleReason: null, statLine: null,
    }],
    hallOfFame: [{
      id: 970, name: 'Hall Member', playerId: 971, playerSlug: 'hall-member', aflwPlayerSlug: null, linkStatus: 'unique', category: null,
      inductedYear: 1964, isLegend: true, legendYear: 1990, clubNameRaw: 'Carlton', state: 'VIC', playingCareer: null, removedYear: null,
    }],
  };
}

const keyed = <T extends { id: number }>(list: T[]) => list.map((r) => ({ id: String(r.id), values: r }));
const statTables = (p: Partial<P3State>) => [
  rows('ladder', (p.seasonLadder ?? []).map((l) => ({ id: l.clubSlug, values: l })), ['ladderRank', 'played', 'wins', 'losses', 'draws', 'pointsFor', 'pointsAgainst', 'percentage', 'premiershipPoints']),
  rows('goalkickers', keyed(p.seasonGoalkickers ?? []), ['goals']),
  ...(['marks', 'kicks', 'handballs', 'disposals', 'tackles'] as const).map((s) => rows(`top-${s}`, keyed(p.seasonTop?.[s] ?? []), ['value'])),
];

const FULL = seasonFull();
const ROUND_TABLES = [
  rows('ladder-after-round-5', FULL.roundLadder!.map((l) => ({ id: l.clubSlug, values: l })), ['ladderRank', 'played', 'wins', 'losses', 'draws', 'pointsFor', 'pointsAgainst', 'percentage', 'premiershipPoints']),
  ...[['round-5', 1001, 1002], ['round-6', 1003], ['qualifying-final', 1090], ['grand-final', 1099]].map(([anchor, ...ids]) => rows(
    `matches-${anchor}`, MATCHES_1964.filter((m) => ids.includes(m.id)).map((m) => ({ id: String(m.id), values: { attendance: m.attendance } })), ['attendance'],
  )),
];

export const SEASON_1964: Fixture = {
  route: 'season-year', key: '1964-full', note: 'every section: historical club names, round blocks incl. finals, Brownlow marks, awards, null and 0.0 percentages, null and zero crowds',
  apply: () => set({ ...FULL }), props: () => ({ params: Promise.resolve({ year: '1964' }) }),
  expected: expectedFrom([...statTables(FULL), ...ROUND_TABLES]),
  brownlowText: { 'brownlow|910': '26', 'brownlow|911': '20', 'brownlow|912': '0', 'votes-round-5|910': '3', 'votes-round-5|911': '0' },
  headings: ['Matches', 'Ladder', 'Leading goalkickers', 'Brownlow Medal', 'Top 5 Marks', 'Top 5 Tackles', 'All-Australian team', 'Club best and fairest', 'Rising Star', 'Hall of Fame inductees', 'Round 5', 'Ladder after Round 5', 'Brownlow votes', 'Grand Final'],
  anchors: ['round-5', 'round-6', 'qualifying-final', 'grand-final'],
  expectedOrder: { ladder: ['carlton', 'footscray', 'fitzroy', 'south-melbourne'], goalkickers: ['920', '921'], brownlow: ['910', '911', '912'], 'matches-round-5': ['1001', '1002'] },
};

const OLD = {
  season: summary(1911, { matchCount: null, clubCount: null, premierName: null, premierSlug: null }),
  seasonLadder: [
    ladder(7, 'fitzroy', 'Fitzroy', { ladderRank: 1, percentage: null, premiershipPoints: null, played: 0, wins: 0, losses: 0, pointsFor: 0, pointsAgainst: 0 }),
    ladder(21, 'university', 'University', { ladderRank: null, percentage: '0.0', premiershipPoints: 0 }),
  ],
  seasonMatches: [
    match(2001, 'home_and_away', 1, { season: 1911, attendance: null }), match(2002, 'home_and_away', 1, { season: 1911, attendance: null, homeName: 'University', homeSlug: 'university' }),
    match(2003, 'home_and_away', 2, { season: 1911, attendance: 8000 }),
  ],
};
export const SEASON_1911: Fixture = {
  route: 'season-year', key: '1911-pre-brownlow', note: 'pre-1924: empty Brownlow block, no player statistics, mostly null crowds, a played-zero ladder row, no awards section',
  apply: () => set(OLD), props: () => ({ params: Promise.resolve({ year: '1911' }) }),
  expected: expectedFrom([
    rows('ladder', OLD.seasonLadder.map((l) => ({ id: l.clubSlug, values: l })), ['ladderRank', 'played', 'wins', 'losses', 'draws', 'pointsFor', 'pointsAgainst', 'percentage', 'premiershipPoints']),
    rows('matches-round-1', OLD.seasonMatches.slice(0, 2).map((m) => ({ id: String(m.id), values: m })), ['attendance']),
    rows('matches-round-2', OLD.seasonMatches.slice(2).map((m) => ({ id: String(m.id), values: m })), ['attendance']),
  ]),
  brownlowText: {}, headings: ['Matches', 'Ladder', 'Brownlow Medal'],
  notices: ['No votes recorded for 1911', 'The medal was first awarded in 1924.'], anchors: ['round-1', 'round-2'],
};

const LIVE = { ...OLD, season: summary(2026, { isComplete: false, status: 'in_progress', dataThroughDate: new Date('2026-04-04T00:00:00Z'), lastLoadedRound: '3', premierName: null, premierSlug: null }) };
export const SEASON_IN_PROGRESS: Fixture = {
  route: 'season-year', key: '2026-in-progress', note: 'an in-progress season: the provisional notice and the "not in AFLDB" Brownlow wording (no DEV season is in progress)',
  apply: () => set({ ...LIVE, seasonMatches: [] }), props: () => ({ params: Promise.resolve({ year: '2026' }) }),
  expected: expectedFrom([rows('ladder', LIVE.seasonLadder.map((l) => ({ id: l.clubSlug, values: l })), ['ladderRank', 'played', 'wins', 'losses', 'draws', 'pointsFor', 'pointsAgainst', 'percentage', 'premiershipPoints'])]),
  brownlowText: {}, headings: ['Matches', 'Ladder', 'Brownlow Medal'],
  notices: ['Season in progress.', 'No premier, wooden spoon or Brownlow Medal has been decided.', 'No votes recorded for 2026', 'The season count for this year is not in AFLDB.'],
};

export const SEASON_FIXTURES: Fixture[] = [SEASONS_INDEX_FULL, SEASONS_INDEX_EMPTY, SEASON_1964, SEASON_1911, SEASON_IN_PROGRESS];
