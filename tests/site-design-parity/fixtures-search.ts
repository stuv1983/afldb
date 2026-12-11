// tests | Search and qualifying matches fixtures for P5 parity
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import type { GridCellRow } from '@/db/queries/grid-solver';
import type { GlobalSearchResults, SearchResult } from '@/db/queries/search';
import type { NlAnswer, NlAnswerPayload, NlTeamMatchRow } from '@/search/nl/answer-types';
import { DEFAULT_SITE_SETTINGS } from '@/lib/site-settings';

import { expectedFrom } from './fixtures-player';
import type { Fixture, P5Expect } from './model';
import { state } from './state';

type Over = Partial<typeof state>;
/** Writes a P5 slot set over the defaults (the harness already reset every slot before `apply`). */
export const setP5 = (over: Over): void => { Object.assign(state, { settings: DEFAULT_SITE_SETTINGS, ...over }); };

export const CLIENT_REF = '7c1e9b52-3d4a-4f60-8a1b-2c5d6e7f8091';
const TOO_MANY = 'Too many searches';
const MIN_TEXT = 'Enter at least 2 characters to search.';
const searchProps = (q?: string, scope?: string) => () => ({
  searchParams: Promise.resolve({ ...(q === undefined ? {} : { q }), ...(scope ? { scope } : {}) }),
});

const NO_RESULTS: GlobalSearchResults = {
  players: [], coaches: [], clubs: [], venues: [], seasons: [], rounds: [], matches: [], awards: [], records: [],
  aflwPlayers: [], aflwClubs: [], intent: null, playerQuestion: null, clubQuestion: null, nlAnswer: null, total: 0,
};
const hit = (type: SearchResult['type'], id: number, slug: string, title: string, subtitle: string | null): SearchResult => ({
  type, id, slug, title, subtitle, rank: 1,
});
const results = (over: Partial<GlobalSearchResults>): GlobalSearchResults => ({ ...NO_RESULTS, total: 1, ...over });
const base = (p5: P5Expect = {}): Pick<Fixture, 'p5' | 'brownlowText' | 'headings'> => ({
  p5: { absent: [TOO_MANY], ...p5 }, brownlowText: {}, headings: [],
});
const none = { nulls: [], zeros: [] };

// --- /search states ----------------------------------------------------------------------------------------------
export const SEARCH_NO_QUERY: Fixture = {
  route: 'search', key: 'no-query', note: 'no query: the minimum-length sentence, no scope link', apply: () => setP5({}),
  props: searchProps(), expected: none, ...base({ shows: [MIN_TEXT] }), p4: { jsonLd: 0 },
};
export const SEARCH_BELOW_MIN: Fixture = {
  route: 'search', key: 'below-minimum', note: 'one character: the same sentence, the box keeps the typed character', apply: () => setP5({}),
  props: searchProps('a'), expected: none, ...base({ shows: [MIN_TEXT] }), p4: { jsonLd: 0 },
};
export const SEARCH_NO_RESULTS: Fixture = {
  route: 'search', key: 'no-results', note: 'a query nothing answers: the empty block quoting the query',
  apply: () => setP5({ searchResult: results({ total: 0 }) }), props: searchProps('zzqxv'), expected: none,
  ...base({ shows: ['No results for “zzqxv”', 'Check the spelling, or try a surname on its own.', 'Search AFLW only →'] }),
  notices: ['No results for “zzqxv”'], p4: { jsonLd: 0, links: {} },
};
export const SEARCH_RATE_LIMITED: Fixture = {
  route: 'search', key: 'rate-limited', note: 'the limiter answered: the panel is parity-only, never produced live (P5-I-11 struck)',
  apply: () => setP5({ searchRateLimited: true, searchResult: results({}) }), props: searchProps('dusty martin'), expected: none,
  brownlowText: {}, headings: [TOO_MANY], notices: [TOO_MANY], p5: { shows: [TOO_MANY, 'Please try again shortly.'] }, p4: { jsonLd: 0 },
};
export const SEARCH_AFLW_NONE: Fixture = {
  route: 'search', key: 'aflw-no-results', note: 'scope=aflw with no hit: the h1 names AFLW', apply: () => setP5({}),
  props: searchProps('zzqxv', 'aflw'), expected: none,
  ...base({ shows: ['No AFLW results for “zzqxv”', 'Search all AFL history instead →'] }), notices: ['No AFLW results for “zzqxv”'], p4: { jsonLd: 0 },
};
const AFLW_PLAYERS = [hit('aflw_player', 0, 'ebony-marinoff', 'Ebony Marinoff', 'Adelaide · 2017–'), hit('aflw_player', 0, 'q/odd key', 'Odd Key', null)];
export const SEARCH_AFLW_RESULTS: Fixture = {
  route: 'search', key: 'aflw-results', note: 'scope=aflw with players and clubs: the table keyed by the encoded AFLW slug and the club list',
  apply: () => setP5({ aflwResult: { players: AFLW_PLAYERS, clubs: [hit('aflw_club', 0, 'ADEL', 'Adelaide', '2017–')], total: 3 } }),
  props: searchProps('ade', 'aflw'), expected: none, ...base({ shows: ['Search all AFL history instead →'] }),
  headings: ['AFLW clubs'], p4: {
    jsonLd: 0, texts: { 'aflw-players|ebony-marinoff|career': 'Adelaide · 2017–', 'aflw-players|q%2Fodd%20key|career': '' },
    links: { 'aflw-players|ebony-marinoff': ['/aflw/players/ebony-marinoff'], 'aflw-clubs|/aflw/clubs/ADEL': ['/aflw/clubs/ADEL'] },
  },
};

// --- legacy questions, intent and every list ---------------------------------------------------------------------
const gridRow = (id: number, name: string, games: number, goals: number, debut: number | null): GridCellRow => ({
  id, slug: name.toLowerCase().replace(/ /g, '-'), displayName: name, debutSeason: debut, finalSeason: debut === null ? null : debut + 8, games, goals,
});
const PQ_ROWS = [gridRow(11, 'Ada First', 300, 120, 1990), gridRow(12, 'Bea Second', 0, 0, null), gridRow(13, 'Cal Third', 41, 0, 2001)];
const pqText = { 'player-question|11|span': '1990–1998', 'player-question|12|span': '—' };
const pqExpected = expectedFrom([{ table: 'player-question', rows: PQ_ROWS.map((r) => ({ id: String(r.id), values: r })), cols: ['games', 'goals'] }]);
const REFINE = '/grid-solver?g=abc&cell=0-0';
export const SEARCH_LEGACY_PLAYER: Fixture = {
  route: 'search', key: 'legacy-player-refine', note: 'a plain-words player question: rows with a zero count and a no-span player, the truncation note and the anonymous refine link',
  apply: () => setP5({ searchResult: results({ playerQuestion: { label: '2+ draws in one season', rows: PQ_ROWS, total: 40, refineHref: REFINE } }) }),
  props: searchProps('drawn twice or more'), expected: pqExpected, countsOnly: true, ...base({
    shows: ['Showing the 3 with the most games of 40.', 'Open in the grid solver to refine →'],
  }), p4: { jsonLd: 0, texts: pqText, links: { 'player-question|11': ['/players/ada-first-11'] } },
};
export const SEARCH_LEGACY_PLAYER_NO_REFINE: Fixture = {
  route: 'search', key: 'legacy-player-no-refine', note: 'the same answer with no refine link (parity only: DEV audience is public, so no live instance)',
  apply: () => setP5({ searchResult: results({ playerQuestion: { label: '2+ draws in one season', rows: PQ_ROWS, total: 40, refineHref: null } }) }),
  props: searchProps('drawn twice or more'), expected: pqExpected, countsOnly: true, ...base({
    shows: ['Showing the 3 with the most games of 40.'], absent: [TOO_MANY, 'Open in the grid solver to refine'],
  }), p4: { jsonLd: 0, texts: pqText },
};
const CQ_ROWS = [
  { clubId: 1, clubSlug: 'carlton', clubName: 'Carlton', season: 1990, played: 22, wins: 10, draws: 2, losses: 10, ladderRank: 7 },
  { clubId: 2, clubSlug: 'essendon', clubName: 'Essendon', season: 1991, played: 0, wins: 0, draws: 0, losses: 0, ladderRank: null },
];
export const SEARCH_LEGACY_CLUB: Fixture = {
  route: 'search', key: 'legacy-club', note: 'a plain-words club question: a zero season and a null ladder rank printed as a dash, with the truncation note',
  apply: () => setP5({ searchResult: results({ clubQuestion: { label: 'two draws in a season', rows: CQ_ROWS, total: 30 } }) }),
  props: searchProps('teams to draw twice'), countsOnly: true,
  expected: expectedFrom([{ table: 'club-question', rows: CQ_ROWS.map((r) => ({ id: `${r.clubSlug}-${r.season}`, values: r })), cols: ['played', 'wins', 'draws', 'losses'] }]),
  ...base({ shows: ['Showing 2 of 30 seasons.'] }),
  p4: { jsonLd: 0, texts: { 'club-question|carlton-1990|ladder': '7', 'club-question|essendon-1991|ladder': '—' }, links: { 'club-question|carlton-1990': ['/clubs/carlton', '/seasons/1990'] } },
};
export const SEARCH_INTENT: Fixture = {
  route: 'search', key: 'intent', note: 'a recognised intent: the link with its label and detail, no answer above it',
  apply: () => setP5({ searchResult: results({ total: 0, intent: { href: '/match-search?search=1&outcome=draw', label: 'Drawn matches', detail: 'Open the match search' } }) }),
  props: searchProps('draws'), expected: none, ...base(), p4: { jsonLd: 0, segments: { 'intent|link': ['Drawn matches — Open the match search'] }, links: { 'intent|link': ['/match-search?search=1&outcome=draw'] } },
};
export const SEARCH_SECTIONS: Fixture = {
  route: 'search', key: 'every-section', note: 'every plain result section: go-to (match, round, award, record), players, coaches, clubs, venues, seasons and the AFLW pair',
  apply: () => setP5({
    searchResult: results({
      matches: [hit('match', 90, 'm', 'Carlton v Essendon', '1990 Round 1')], rounds: [hit('round', 1, '1990#round-1', '1990 Round 1', null)],
      awards: [hit('award', 1, 'brownlow', 'Brownlow Medal', 'Award')], records: [hit('record', 1, 'games', 'Most games', null)],
      players: [hit('player', 11, 'ada-first', 'Ada First', '1990–1998')], coaches: [hit('coach', 5, 'ron-coach', 'Ron Coach', 'Carlton')],
      clubs: [hit('club', 1, 'carlton', 'Carlton', 'Founded 1864')], venues: [hit('venue', 2, 'mcg', 'MCG', 'Melbourne')],
      seasons: [hit('season', 1990, '1990', '1990', 'Premiers: Collingwood')],
      aflwPlayers: [hit('aflw_player', 0, 'ebony-marinoff', 'Ebony Marinoff', 'Adelaide')], aflwClubs: [hit('aflw_club', 0, 'ADEL', 'Adelaide', '2017–')],
    }),
  }),
  props: searchProps('carlton'), expected: none, ...base({ shows: ['Search AFLW only →'] }),
  headings: ['Go to', 'Coaches', 'Clubs', 'Venues', 'Seasons', 'AFLW clubs'],
  p4: {
    jsonLd: 0, texts: { 'go-to|/matches/90|detail': '1990 Round 1', 'clubs|/clubs/carlton|detail': 'Founded 1864', 'players|11|career': '1990–1998' },
    links: { 'seasons|/seasons/1990': ['/seasons/1990'], 'venues|/venues/mcg': ['/venues/mcg'], 'players|11': ['/players/ada-first-11'] },
  },
};

// --- the NL answer, one fixture per payload kind ----------------------------------------------------------------
const d = (iso: string): Date => new Date(`${iso}T00:00:00Z`);
const answer = (headline: string, payload: NlAnswerPayload, over: Partial<NlAnswer> = {}): NlAnswer => ({
  headline, interpretation: 'How AFLDB read the question.', caveats: ['A caveat line.'], coverageNote: 'Recorded since 1965.',
  explain: ['Step one.', 'Step two.'], planToken: 'plan-token', clientRef: CLIENT_REF, payload, ...over,
});
const career = (id: number, name: string, value: number | null) => ({
  playerId: id, slug: name.toLowerCase().replace(/ /g, '-'), displayName: name, value, games: 200 + id, debutSeason: 1990, finalSeason: 2002, clubNames: 'Carlton',
});
const tm = (matchId: number, club: string): NlTeamMatchRow => ({
  matchId, season: 1990, roundType: 'home_and_away', roundNumber: 3, matchDate: d('1990-04-07'), clubName: club, clubSlug: club.toLowerCase(),
  opponentName: 'Essendon', opponentSlug: 'essendon', value: 40, clubScore: 120, opponentScore: 80, venueName: 'MCG',
});
const pg = (id: number, over: object = {}) => ({
  playerId: id, playerSlug: `p-${id}`, playerName: `Player ${id}`, value: 50 - id, matchId: 900 + id, season: 1995, roundType: 'home_and_away',
  roundNumber: 2, matchDate: d('1995-04-15'), clubName: 'Carlton', opponentName: 'Essendon', venueName: 'MCG', homeScore: 100, awayScore: 90,
  games: null, ...over,
});
const siren = (id: number) => ({
  eventId: id, season: 1980, roundRaw: 'GF', competition: 'VFL', premiershipSeason: true, playerId: id === 1 ? 7 : null, playerSlug: id === 1 ? 'kicker-seven' : null,
  playerName: 'Kicker Seven', clubName: 'Carlton', clubSlug: 'carlton', opponentName: 'Essendon', opponentSlug: null, kickScored: 'goal' as const,
  kickEffect: 'won' as const, kickerResult: 'win' as const, siren: 'final' as const, matchId: id === 1 ? 901 : null, matchDate: id === 1 ? d('1980-09-27') : null,
  roundType: id === 1 ? 'grand_final' : null, cited: true, value: 1,
});
const NL_PAYLOADS: [string, string, NlAnswerPayload, Partial<NlAnswer>?][] = [
  ['player_career', '2 players match', { kind: 'player_career', lead: null, rows: [career(1, 'Ada First', null), career(2, 'Bea Second', null)], total: 5 }],
  ['player_game', 'Most disposals in a game', { kind: 'player_game', lead: pg(1), rows: [pg(1), pg(2)], total: 2 }],
  ['player_season', 'Most goals in a season', { kind: 'player_season', lead: null, rows: [
    { playerId: 1, slug: 'ada-first', displayName: 'Ada First', value: 100, season: 1990, games: 22, clubName: 'Carlton', clubSlug: 'carlton' },
    { playerId: 2, slug: 'bea-second', displayName: 'Bea Second', value: 90, season: 1991, games: 20, clubName: null, clubSlug: null }], total: 2 }],
  ['team_match', 'Biggest wins', { kind: 'team_match', lead: null, rows: [tm(1, 'Carlton'), tm(2, 'Collingwood')], total: 2 }],
  ['team_aggregate', 'Qualifying matches by club', { kind: 'team_aggregate', rows: [
    { organizationId: 1, clubName: 'Carlton', clubSlug: 'carlton', value: 12 }, { organizationId: 2, clubName: 'Essendon', clubSlug: 'essendon', value: 0 }], total: 2 }],
  ['head_to_head', 'Carlton v Essendon', { kind: 'head_to_head', row: {
    clubAId: 1, clubAName: 'Carlton', clubASlug: 'carlton', clubBId: 2, clubBName: 'Essendon', clubBSlug: 'essendon', clubAWins: 10, clubBWins: 9, draws: 1,
    total: 20, lastMatchId: 5, lastMatchDate: d('2001-05-05'), lastMatchSeason: 2001, lastMatchRoundType: 'home_and_away', lastMatchRoundNumber: 8,
    lastDrawMatchId: 6, lastDrawDate: d('1999-06-06'), lastDrawSeason: 1999, lastDrawRoundType: 'home_and_away', lastDrawRoundNumber: 9 } }],
  ['team_streak', 'Longest winning streaks', { kind: 'team_streak', lead: null, rows: [
    { clubId: 1, clubName: 'Carlton', clubSlug: 'carlton', opponentId: 2, opponentName: 'Essendon', opponentSlug: 'essendon', streakLength: 9, startDate: d('1990-01-01'), endDate: null },
    { clubId: 2, clubName: 'Essendon', clubSlug: 'essendon', opponentId: 1, opponentName: 'Carlton', opponentSlug: 'carlton', streakLength: 7, startDate: null, endDate: d('1995-01-01') }], total: 2 }],
  ['club_season', 'Club seasons with the most draws', { kind: 'club_season', lead: null, rows: [
    { clubId: 1, clubSlug: 'carlton', clubName: 'Carlton', season: 1990, played: 22, wins: 10, draws: 2, losses: 10, ladderRank: 7, value: null },
    { clubId: 2, clubSlug: 'essendon', clubName: 'Essendon', season: 1991, played: 22, wins: 9, draws: 2, losses: 11, ladderRank: null, value: null }], total: 2 }],
  ['coach_record', 'Most games as a coach', { kind: 'coach_record', lead: null, rows: [1, 2].map((id) => ({
    coachId: id, slug: `coach-${id}`, displayName: `Coach ${id}`, coachOnly: id === 2, playerId: id === 2 ? null : 9, playerSlug: id === 2 ? null : 'coach-1',
    firstSeason: 1937, lastSeason: 1965, seasons: 3, organizations: 1, games: 100 + id, wins: 50, draws: 2, losses: 48, finals: 4, grandFinals: 1,
    premierships: 1, winPct: '51.0', value: null })), total: 2 }],
  ['after_siren_event', 'Kicks after the siren', { kind: 'after_siren_event', lead: null, rows: [siren(1), siren(2)], total: 2, excluded: { noPlayerLink: 0, noMatchLink: 0 } }],
  ['after_siren_player', 'Most kicks after the siren', { kind: 'after_siren_player', lead: null, rows: [
    { playerId: 7, slug: 'kicker-seven', displayName: 'Kicker Seven', value: 2, firstSeason: 1980, lastSeason: 1984, clubNames: null },
    { playerId: 8, slug: 'kicker-eight', displayName: 'Kicker Eight', value: 1, firstSeason: 1990, lastSeason: 1990, clubNames: 'Carlton' }], total: 2, excluded: { noPlayerLink: 0, noMatchLink: 0 } }],
  ['count', '12 matches', { kind: 'count', value: 12 }],
  ['achievement_summary', 'Players who kicked a goal with their first kick', { kind: 'achievement_summary', groupBy: 'club', achievementLabel: 'First kick goal',
    rows: [{ label: 'Carlton', value: 4, href: '/clubs/carlton' }, { label: 'Essendon', value: 3, href: null }], total: 7 }],
  ['family', 'Families with the most games', { kind: 'family', lead: null, rows: [{
    familyKey: 'k1', familyName: 'Kolodjashnij', linkedMembers: 2, combinedGames: 300,
    members: [{ playerId: 21, slug: 'a-k', name: 'A K', games: 200 }, { playerId: 22, slug: 'b-k', name: 'B K', games: 100 }], value: null }, {
    familyKey: 'k2', familyName: 'Daicos', linkedMembers: 2, combinedGames: 250, members: [{ playerId: 31, slug: 'c-d', name: 'C D', games: 150 }], value: null }], total: 2 }],
  ['unanswerable-a', 'AFLDB can’t answer this question yet', { kind: 'unanswerable', topic: 'coaching', reason: 'AFLDB holds no coaching data for that period.' }, { planToken: null }],
  ['unanswerable-b', 'AFLDB can’t answer this from the data it holds', { kind: 'unanswerable', topic: 'quarters', reason: 'Player-quarter coverage is unavailable.' }, { planToken: null }],
];
export const NL_FIXTURES: Fixture[] = NL_PAYLOADS.map(([key, headline, payload, over]) => ({
  route: 'search' as const, key: `nl-${key}`, note: `an NL answer of kind ${payload.kind} (${headline}): the section subtree is Classic's, reused unchanged (P5-I-1)`,
  apply: () => setP5({ searchResult: results({ nlAnswer: answer(headline, payload, over) }) }),
  props: searchProps('a question'), expected: none, brownlowText: {}, headings: [headline],
  p5: { absent: [TOO_MANY], nlHeadline: headline, shows: [headline] }, p4: { jsonLd: 0 },
}));

export const SEARCH_FIXTURES: Fixture[] = [
  SEARCH_NO_QUERY, SEARCH_BELOW_MIN, SEARCH_NO_RESULTS, SEARCH_RATE_LIMITED, SEARCH_AFLW_NONE, SEARCH_AFLW_RESULTS,
  SEARCH_LEGACY_PLAYER, SEARCH_LEGACY_PLAYER_NO_REFINE, SEARCH_LEGACY_CLUB, SEARCH_INTENT, SEARCH_SECTIONS, ...NL_FIXTURES,
];

// --- /search/qualifying-matches ---------------------------------------------------------------------------------
const qmProps = () => ({ searchParams: Promise.resolve({ plan: 'token', club: 'carlton' }) });
const QM_ROWS: NlTeamMatchRow[] = [tm(11, 'Carlton'), { ...tm(12, 'Collingwood'), matchDate: null, clubScore: 0, opponentScore: 0 }];
export const QM_ROWS_LISTED: Fixture = {
  route: 'search-qualifying-matches', key: 'listed', note: 'more qualifying games than rows: the truncated title and note, one null match date, a 0–0 score kept as text',
  apply: () => setP5({ qmRows: QM_ROWS, qmTotal: 1234 }), props: qmProps, expected: none, brownlowText: {}, headings: [],
  notices: [], p5: { shows: ['Most recent qualifying games', 'Showing the 2 most recent of 1,234 qualifying games.', '1,234 total'] },
  p4: {
    jsonLd: 0, texts: { 'matches|11-carlton|score': '120–80', 'matches|12-collingwood|score': '0–0', 'matches|12-collingwood|match': '1990 R3 —' },
    links: { 'matches|11-carlton': ['/clubs/carlton', '/clubs/essendon', '/matches/11'] },
  },
};
export const QM_ROWS_ALL: Fixture = {
  route: 'search-qualifying-matches', key: 'every-game', note: 'the whole list fits: the "Every qualifying game" title and no truncation note',
  apply: () => setP5({ qmRows: [QM_ROWS[0]], qmTotal: 1 }), props: qmProps, expected: none, brownlowText: {}, headings: [],
  p5: { shows: ['Every qualifying game', '1 total'], absent: ['qualifying games.', TOO_MANY] }, p4: { jsonLd: 0 },
};
export const QM_EMPTY: Fixture = {
  route: 'search-qualifying-matches', key: 'empty', note: 'no rows: Classic prints an empty block and NO h1',
  apply: () => setP5({ qmRows: [], qmTotal: 0 }), props: qmProps, expected: none, brownlowText: {}, headings: ['No qualifying matches'], h1Count: 0,
  notices: ['No qualifying matches', 'No matches match the requested criteria.'], p5: { shows: ['No matches match the requested criteria.'] }, p4: { jsonLd: 0 },
};
export const QUALIFYING_FIXTURES: Fixture[] = [QM_ROWS_LISTED, QM_ROWS_ALL, QM_EMPTY];
