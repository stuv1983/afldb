// tests | Player profile and match log fixtures for the site design parity suite
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import type { CoachCareer } from '@/db/queries/coaches';
import type { PlayerMatchRow, PlayerProfile, PlayerSeasonRow } from '@/db/queries/players';
import type { CareerStatusInputs } from '@/lib/player-career-status';
import { DEFAULT_SITE_SETTINGS } from '@/lib/site-settings';

import type { Cell, Fixture } from './model';
import { state } from './state';

const THIS_YEAR = new Date().getUTCFullYear();
type Stat = number | null;

export const SEASON_COLS = ['goals', 'behinds', 'disposals', 'marks', 'tackles', 'hitouts'] as const;
/** The profile's match log has no hitouts column and no career game number; the match log page has both. */
export const PROFILE_MATCH_COLS = ['goals', 'behinds', 'kicks', 'handballs', 'disposals', 'marks', 'tackles'] as const;
export const LOG_MATCH_COLS = [...PROFILE_MATCH_COLS, 'hitouts', 'careerGameNo'] as const;

function cellKind(value: Stat | undefined): 'nulls' | 'zeros' | null {
  if (value === null || value === undefined) return 'nulls';
  return value === 0 ? 'zeros' : null;
}

/** Known null and zero cells from raw rows, so the Classic self-test checks the page against the data, not itself. */
export function expectedFrom(
  tables: { table: string; rows: { id: string; values: object }[]; cols: readonly string[] }[],
): { nulls: string[]; zeros: string[] } {
  const out = { nulls: [] as string[], zeros: [] as string[] };
  for (const { table, rows, cols } of tables) {
    for (const row of rows) {
      for (const col of cols) {
        const kind = cellKind((row.values as Record<string, Stat | undefined>)[col]);
        if (kind) out[kind].push(`${table}|${row.id}|${col}`);
      }
    }
  }
  return { nulls: out.nulls.sort(), zeros: out.zeros.sort() };
}

export const cellRef = (c: Pick<Cell, 'table' | 'row' | 'col'>): string => `${c.table}|${c.row}|${c.col}`;

function player(over: Partial<PlayerProfile>): PlayerProfile {
  return {
    id: 900, slug: 'test-player', displayName: 'Test Player',
    givenName: 'Test', surname: 'Player', heightCm: 185, weightKg: null, notes: 'A fixture note.',
    dob: new Date('1968-04-02T00:00:00Z'), dobConfidence: 'exact', dobDisputed: true,
    birthYear: 1968, birthYearConfidence: 'exact',
    games: 120, goals: 85, behinds: null, behindsRecordedGames: 0,
    kicks: null, kicksRecordedGames: 0, handballs: null, handballsRecordedGames: 0,
    disposals: 1500, disposalsRecordedGames: 60, marks: null, marksRecordedGames: 0,
    tackles: null, tacklesRecordedGames: 0, hitouts: null, hitoutsRecordedGames: 0,
    finals: 6, premierships: 1, wins: 70, draws: 2, losses: 48,
    brownlowVotes: 17, brownlowMedals: 0, clubsPlayed: 2, seasonsPlayed: 6,
    debutSeason: 1990, finalSeason: THIS_YEAR,
    debutDate: new Date('1990-04-07T00:00:00Z'), lastMatchDate: new Date(`${THIS_YEAR}-03-20T00:00:00Z`),
    bestGoalsGame: 0, bestDisposalsGame: null,
    ...over,
  };
}

function season(over: Partial<PlayerSeasonRow> & { season: number }): PlayerSeasonRow {
  return {
    clubName: 'Carlton', clubSlug: 'carlton', clubCount: 1, games: 20, finals: 0, wins: 10, draws: 0, losses: 10,
    goals: 30, behinds: 20, disposals: 300, disposalsRecordedGames: 20, marks: 100, tackles: 50, hitouts: 3,
    brownlowVotes: null, brownlowStatus: 'complete', isPremier: false, seasonStatus: 'complete',
    ...over,
  };
}

function match(over: Partial<PlayerMatchRow> & { matchId: number }): PlayerMatchRow {
  return {
    season: 1991, roundType: 'regular', roundNumber: 1, matchDate: new Date('1991-04-06T00:00:00Z'),
    clubName: 'Carlton', opponentName: 'Essendon', opponentSlug: 'essendon', venueName: 'MCG',
    outcome: 'W', pointsFor: 100, pointsAgainst: 80,
    goals: 2, behinds: 1, kicks: 10, handballs: 5, disposals: 15, marks: 3, tackles: 2, hitouts: 1,
    brownlowVotes: null, careerGameNo: 1,
    ...over,
  };
}

/** Every Brownlow state on the season table (plan 12.1): the expected Classic text is spelled out, not derived. */
const SEASONS: PlayerSeasonRow[] = [
  // two clubs, premier, zeros and nulls side by side
  season({
    season: 1990, clubCount: 2, isPremier: true, goals: 0, behinds: 0, disposals: 0, marks: null, tackles: null,
    hitouts: 0, brownlowVotes: 12,
  }),
  season({ season: 1991, goals: 40, behinds: null, disposals: null, marks: null, tackles: null, hitouts: null }),
  season({ season: 1992, brownlowStatus: 'pending', goals: 31, hitouts: 0 }),
  season({ season: 1993, clubName: null, clubSlug: null, brownlowStatus: 'not_applicable', goals: null, marks: 0 }),
  season({ season: 1994, brownlowStatus: 'not_collected', behinds: 0, tackles: null }),
  season({ season: THIS_YEAR, brownlowStatus: 'pending', seasonStatus: 'in_progress', goals: 5, hitouts: 0 }),
];
const SEASON_BROWNLOW: Record<string, string> = {
  [`seasons|1990`]: '12',
  [`seasons|1991`]: '—',
  [`seasons|1992`]: 'Awaiting verification',
  [`seasons|1993`]: 'No medal',
  [`seasons|1994`]: 'Not recorded',
  [`seasons|${THIS_YEAR}`]: 'Not yet available',
};

const MATCHES: PlayerMatchRow[] = [
  match({ matchId: 501, goals: 0, behinds: 0, tackles: 0, hitouts: 0, brownlowVotes: 2 }),
  match({
    matchId: 502, season: 1965, goals: null, behinds: null, kicks: null, handballs: null, disposals: null,
    marks: null, tackles: null, hitouts: null, brownlowVotes: null, careerGameNo: null,
  }),
  match({ matchId: 503, goals: 2, behinds: null, kicks: null, handballs: null, disposals: null, marks: 4, tackles: null, hitouts: 1, careerGameNo: 3 }),
];
const MATCH_BROWNLOW: Record<string, string> = { 'matches|501': '2', 'matches|502': '—', 'matches|503': '—' };

function coachCareer(): CoachCareer {
  const totals = { games: 100, wins: 60, draws: 1, losses: 39, finals: 8, grandFinals: 1, premierships: 1, winPct: 60.5 };
  return {
    coachId: 3, clubs: [{
      clubId: 7, clubName: 'Carlton', clubSlug: 'carlton', firstSeason: 2000, lastSeason: 2003, ...totals,
    }],
    totals, biggestWin: null, biggestLoss: null, venues: [],
  };
}

const FULL_HEADINGS = [
  'Career & Biography', 'Draft & recruitment', 'Honours', 'Clubs', 'Season by season', 'Brownlow Medal',
  'Match log', 'Family', 'Coaching Career', 'After-the-siren',
];

/**
 * The career status inputs a profile fixture renders with unless it sets its own (AFLDB-ISSUE-410): the reference season
 * is the fixture's in-progress `THIS_YEAR` season and no list exists, so the full fixture reads "Played in <year>".
 */
export const DEFAULT_CAREER_STATUS_INPUTS: CareerStatusInputs = {
  referenceSeason: THIS_YEAR, referenceSeasonComplete: false, listSeason: null, listedClub: null,
};

function applyPlayerBase(over: Partial<typeof state>): void {
  Object.assign(state, {
    settings: DEFAULT_SITE_SETTINGS,
    coachOrganizations: [{ id: 7, name: 'Carlton', slug: 'carlton', firstSeason: 1897, lastSeason: null, isActive: true }],
    careerStatusInputs: DEFAULT_CAREER_STATUS_INPUTS,
    ...over,
  });
}

const seasonRows = (rows: PlayerSeasonRow[]) => rows.map((s) => ({ id: String(s.season), values: s }));
const matchRows = (rows: PlayerMatchRow[]) => rows.map((m) => ({ id: String(m.matchId), values: m }));
const careerRow = (p: PlayerProfile) => [{ id: 'career', values: p }];

export const PLAYER_PROFILE_FULL: Fixture = {
  route: 'player-profile',
  key: 'full',
  note: 'every conditional section, two clubs, a two-club season, an in-progress season, every Brownlow state, nulls and zeros',
  apply: () => applyPlayerBase({
    player: player({}),
    clubs: [
      { clubId: 7, clubName: 'Carlton', clubSlug: 'carlton', games: 80, goals: 50, firstSeason: 1990, lastSeason: 1993 },
      { clubId: 11, clubName: 'Sydney', clubSlug: 'sydney', games: 40, goals: 35, firstSeason: 1993, lastSeason: THIS_YEAR },
    ],
    seasons: SEASONS,
    brownlow: [
      { season: 1990, votes: 12, voteRank: 3, isWinner: true, isIneligible: false },
      { season: 1992, votes: 5, voteRank: null, isWinner: false, isIneligible: true },
    ],
    matches: { rows: MATCHES, total: MATCHES.length },
    honours: {
      awards: [{ slug: 'norm-smith-medal', name: 'Norm Smith Medal', category: 'finals', competition: 'AFL', seasons: '1990', wins: 2 }],
      nominations: [{ season: 1992, roundNumber: 5, isWinner: false }],
      allAustralian: [{ season: 1990, position: null, isCaptain: true }],
      captaincies: [{ season: 1992, clubName: 'Carlton', clubSlug: 'carlton', role: 'Captain' }],
      hallOfFame: { inductedYear: 2005, isLegend: true, legendYear: 2010, category: null },
      honourTeams: [{ teamName: 'Team of the Century', position: 'Half Back' }],
      firstKickGoal: {
        season: 1990, roundRaw: '1', clubName: 'Carlton', clubSlug: 'carlton', consecutiveGoalKicks: 2,
        noFurtherCareerGoals: false, noFurtherCareerKicks: false, kicklessMatchesBeforeFirstKick: 0,
        opponentName: 'Essendon', opponentSlug: 'essendon', matchRoundNumber: 1,
      },
      total: 7,
    },
    draftHistory: [
      {
        id: 5, draftYear: 1986, draftType: 'National Draft', draftKind: 'national', pickNumber: 1, signing: null,
        signingKind: null, clubName: 'Carlton', clubSlug: 'carlton', originClub: 'Sandy Bay', heightCm: null,
        weightKg: null, draftAge: 18, detail: null, pickNote: null,
      },
      {
        id: 6, draftYear: 1990, draftType: 'Rookie Draft', draftKind: 'rookie', pickNumber: null, signing: 'Academy (Sydney)',
        signingKind: 'Academy', clubName: null, clubSlug: null, originClub: null, heightCm: null,
        weightKg: null, draftAge: null, detail: 'A detail', pickNote: null,
      },
    ],
    family: {
      relationships: [{
        relationshipType: 'parent_child', relationshipLabel: 'Parent', direction: 'from',
        relatedPlayerId: null, relatedPlayerSlug: null, relatedName: 'A Relative',
      }],
      fatherSonAsSon: [{
        fatherPlayerId: 901, fatherPlayerSlug: 'the-father', fatherName: 'The Father', clubName: 'Carlton',
        draftYear: 1986, competition: 'national', selectionPick: 1,
      }],
      fatherSonAsFather: [],
    },
    coachingCareer: coachCareer(),
    afterSirenEvents: [{
      id: 1, season: 1991, roundRaw: '5', competition: 'VFL', premiershipSeason: false, clubId: 7, clubName: 'Carlton',
      clubSlug: 'carlton', opponentClubId: 9, opponentName: 'Essendon', opponentSlug: 'essendon', matchId: 501,
      kickScored: 'goal', kickEffect: 'won', kickerResult: 'win', siren: 'final', kickerScoreRaw: '10.5.65',
      opponentScoreRaw: '9.10.64', cited: true,
    }],
  }),
  props: () => ({ params: Promise.resolve({ slug: 'test-player-900' }) }),
  expected: expectedFrom([
    { table: 'seasons', rows: seasonRows(SEASONS), cols: SEASON_COLS },
    { table: 'matches', rows: matchRows(MATCHES), cols: PROFILE_MATCH_COLS },
    { table: 'career', rows: careerRow(player({})), cols: ['bestGoalsGame', 'bestDisposalsGame', 'disposals'] },
  ]),
  brownlowText: { ...SEASON_BROWNLOW, ...MATCH_BROWNLOW, 'career|career': '17' },
  headings: FULL_HEADINGS,
};

const ZERO_PLAYER = player({
  games: 0, goals: 0, disposals: 0, disposalsRecordedGames: 0, finals: 0, premierships: 0, wins: 0, draws: 0, losses: 0,
  brownlowVotes: 0, clubsPlayed: 0, seasonsPlayed: 0, debutSeason: null, finalSeason: null, debutDate: null,
  lastMatchDate: null, bestGoalsGame: null, bestDisposalsGame: null, dob: null, dobDisputed: false, heightCm: null,
  notes: null, displayName: 'Zero Games',
});

export const PLAYER_PROFILE_ZERO: Fixture = {
  route: 'player-profile',
  key: 'zero-game',
  note: 'a drafted player with no senior games: empty tables, a zero career disposals figure, no best games',
  apply: () => applyPlayerBase({
    player: ZERO_PLAYER, clubs: [], seasons: [], brownlow: [], matches: { rows: [], total: 0 },
    honours: {
      awards: [], nominations: [], allAustralian: [], captaincies: [], hallOfFame: null, honourTeams: [],
      firstKickGoal: null, total: 0,
    },
    draftHistory: [], family: { relationships: [], fatherSonAsSon: [], fatherSonAsFather: [] },
    coachingCareer: null, afterSirenEvents: [],
  }),
  props: () => ({ params: Promise.resolve({ slug: 'test-player-900' }) }),
  expected: expectedFrom([
    { table: 'career', rows: careerRow(ZERO_PLAYER), cols: ['bestGoalsGame', 'bestDisposalsGame', 'disposals'] },
  ]),
  brownlowText: { 'career|career': '0' },
  headings: ['Career & Biography', 'Season by season', 'Match log'],
};

const LOG_ROWS: PlayerMatchRow[] = [
  match({ matchId: 601, goals: 0, behinds: 0, kicks: 0, handballs: 0, disposals: 0, marks: 0, tackles: 0, hitouts: 0, brownlowVotes: 3 }),
  match({
    matchId: 602, season: 1965, goals: null, behinds: null, kicks: null, handballs: null, disposals: null,
    marks: null, tackles: null, hitouts: null, brownlowVotes: null, careerGameNo: null,
  }),
  match({ matchId: 603, goals: 4, behinds: null, kicks: null, handballs: null, disposals: null, marks: 6, tackles: null, hitouts: 0, careerGameNo: 3 }),
  match({ matchId: 604, outcome: 'D', goals: null, behinds: 2, kicks: 9, handballs: 2, disposals: 11, marks: null, tackles: 1, hitouts: null, brownlowVotes: 1, careerGameNo: 4 }),
];

export const PLAYER_MATCHES_FULL: Fixture = {
  route: 'player-matches',
  key: 'full',
  note: 'a page of a match log with every column holding null and zero cells',
  apply: () => applyPlayerBase({ player: player({}), matches: { rows: LOG_ROWS, total: 104 } }),
  props: () => ({ params: Promise.resolve({ slug: 'test-player-900' }), searchParams: Promise.resolve({}) }),
  expected: expectedFrom([{ table: 'matches', rows: matchRows(LOG_ROWS), cols: LOG_MATCH_COLS }]),
  brownlowText: { 'matches|601': '3', 'matches|602': '—', 'matches|603': '—', 'matches|604': '1' },
  headings: [],
};

export const PLAYER_MATCHES_EMPTY: Fixture = {
  route: 'player-matches',
  key: 'empty',
  note: 'a filtered season with no matches: the empty state and its h2',
  apply: () => applyPlayerBase({ player: ZERO_PLAYER, matches: { rows: [], total: 0 } }),
  props: () => ({ params: Promise.resolve({ slug: 'test-player-900' }), searchParams: Promise.resolve({ season: '1999' }) }),
  expected: { nulls: [], zeros: [] },
  brownlowText: {},
  headings: ['No matches found'],
};
