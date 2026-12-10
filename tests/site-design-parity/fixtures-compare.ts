// tests | Club and coach compare parity fixtures
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import type {
  ClubComparisonData, ClubComparisonRouteState, ComparisonEffectiveParams,
} from '@/app/clubs/compare/state';
import type { CoachCompareRouteState } from '@/app/coaches/compare/state';
import type {
  ClubBrownlowHistory, ComparisonOrganization, CrossoverPlayer, H2HMeeting, H2HPeriodRecordEntry, H2HPeriodRecordKind,
  H2HRecordEntry, H2HRecordKind, H2HRecords, MatchType,
} from '@/db/queries/club-comparison';
import { canonicalClubComparePath, clubComparePath } from '@/lib/club-comparison-url';
import { DEFAULT_SITE_SETTINGS } from '@/lib/site-settings';

import { COACH_CAREER, COACH_IDENTITY } from './fixtures-coaches';
import type { Fixture } from './model';
import { state, type P3State } from './state';

const set = (over: Partial<P3State>): void => { Object.assign(state, { settings: DEFAULT_SITE_SETTINGS, ...over }); };

const org = (id: number, slug: string, name: string): ComparisonOrganization => ({ id, name, slug, firstSeason: 1897, lastSeason: 2026, isActive: true });
const CARLTON = org(1, 'carlton', 'Carlton');
const COLLINGWOOD = org(2, 'collingwood', 'Collingwood');
const OPTIONS = { organizations: [CARLTON, COLLINGWOOD] };

const params = (over: Partial<ComparisonEffectiveParams> = {}): ComparisonEffectiveParams => ({
  club1: 'carlton', club2: 'collingwood', matchType: 'all' as MatchType, era: null, page: 1, ...over,
});
const base = (over: Partial<ComparisonEffectiveParams> = {}) => {
  const p = params(over);
  return { params: p, notices: [], options: OPTIONS, canonicalPath: '/clubs/compare', sharePath: clubComparePath(p), noindex: false };
};

const meeting = (): H2HMeeting => ({
  matchId: 14132, season: 2019, matchDate: new Date(Date.UTC(2019, 4, 18)), roundCode: null, roundNumber: 9, roundType: 'home_and_away',
  isFinalsSeries: false, isGrandFinal: false, venueId: 7, venueName: 'MCG', homeClubId: 1, homeClubName: 'Carlton', homeClubSlug: 'carlton',
  homeScore: 90, awayClubId: 2, awayClubName: 'Collingwood', awayClubSlug: 'collingwood', awayScore: 100, aScore: 90, bScore: 100, margin: 10,
  attendance: null, outcome: 'b-win',
});
const records = (): H2HRecords => Object.fromEntries((
  ['biggest-win-a', 'biggest-win-b', 'closest-game', 'highest-score-a', 'highest-score-b', 'lowest-score-a', 'lowest-score-b', 'highest-combined-score'] as H2HRecordKind[]
).map((k) => [k, [] as H2HRecordEntry[]])) as H2HRecords;
const periodRecords = () => Object.fromEntries((
  ['biggest-quarter-time-lead-a', 'biggest-quarter-time-lead-b', 'biggest-half-time-lead-a', 'biggest-half-time-lead-b',
    'biggest-three-quarter-time-lead-a', 'biggest-three-quarter-time-lead-b', 'biggest-comeback-from-quarter-time-a',
    'biggest-comeback-from-quarter-time-b', 'biggest-comeback-from-half-time-a', 'biggest-comeback-from-half-time-b',
    'biggest-comeback-from-three-quarter-time-a', 'biggest-comeback-from-three-quarter-time-b', 'largest-turnaround-a',
    'largest-turnaround-b'] as H2HPeriodRecordKind[]
).map((k) => [k, [] as H2HPeriodRecordEntry[]])) as Record<H2HPeriodRecordKind, H2HPeriodRecordEntry[]>;
const brownlow = (organizationId: number): ClubBrownlowHistory => ({
  organizationId, seasons: [], totalVotes: 0, seasonsCovered: 0, winners: [], voteLeaders: [], unattributed: { rows: 0, votes: 0 }, excludedSeasons: [],
});
const crossover = (): CrossoverPlayer => ({
  playerId: 900, displayName: 'Charlie Cameron', sortName: 'Cameron, Charlie', slug: 'charlie-cameron',
  a: { games: 76, goals: 100, firstMatchId: 1, firstMatchDate: new Date(Date.UTC(2014, 2, 1)), lastMatchId: 2, lastMatchDate: new Date(Date.UTC(2017, 7, 1)) },
  b: { games: 150, goals: 300, firstMatchId: 3, firstMatchDate: new Date(Date.UTC(2018, 2, 1)), lastMatchId: 4, lastMatchDate: new Date(Date.UTC(2025, 7, 1)) },
  combinedGames: 226, combinedGoals: 400, careerGames: 226, careerGoals: 400, direction: 'a-to-b',
  completionDate: new Date(Date.UTC(2018, 2, 1)), completionMatchId: 3, interveningOrganizations: [],
});
const data = (): ClubComparisonData => ({
  summary: {
    meetings: 60, aWins: 28, bWins: 31, draws: 1, aWinPercentage: 47.5, bWinPercentage: 52.5,
    firstMeeting: { matchId: 100, season: 1991, matchDate: new Date(Date.UTC(1991, 3, 6)) },
    latestMeeting: { matchId: 900, season: 2025, matchDate: new Date(Date.UTC(2025, 6, 12)) }, finalsSeriesMeetings: 3, grandFinalMeetings: 0,
  },
  meetings: { meetings: [meeting()], matchType: 'all', era: null, page: 1, pageSize: 25, totalMeetings: 60, totalPages: 3, hasPreviousPage: false, hasNextPage: true },
  venues: [{ venueId: 7, venueName: 'MCG', meetings: 12, aWins: 7, bWins: 5, draws: 0, firstMeeting: new Date(Date.UTC(2014, 3, 1)), latestMeeting: new Date(Date.UTC(2025, 6, 12)) }],
  records: records(), streaks: { longestA: null, longestB: null, current: null },
  crossoverSummary: { players: 1, firstToRepresentBoth: [crossover()], mostRecentToRepresentBoth: [crossover()] },
  crossoverPlayers: [crossover()],
  playerLeaders: {
    games: [], goals: [], singleMatchGoals: { stat: 'goals', recordedRows: 1200, value: 7, holders: [] },
    singleMatchDisposals: { stat: 'disposals', recordedRows: 0, value: null, holders: [] },
  },
  brownlowA: brownlow(1), brownlowB: brownlow(2),
  h2hBrownlow: { eligibleMeetings: 120, evaluableMeetings: 110, coveredMeetings: 100, partiallyPolledMeetings: 4, coverage: 'partial', totalVotes: 300, players: [] },
  decades: [{
    decade: 1990, meetings: 20, aWins: 9, bWins: 11, draws: 0, aWinPercentage: 45, bWinPercentage: 55, scoredMeetings: 20,
    aPointsFor: 1800, aPointsAgainst: 1900, bPointsFor: 1900, bPointsAgainst: 1800,
  }],
  periodRecords: {
    coverage: { meetings: 5, meetingsWithPeriodRows: 4, usableMeetings: 3, incompleteMeetings: 2, state: 'partial' }, records: periodRecords(),
  },
  playerAverages: { meetings: 60, rivalrySeasons: 35, minimumRecordedGames: 5, rankLimit: 10, boards: [] },
});

const clubFixture = (key: string, note: string, route: ClubComparisonRouteState): Fixture => ({
  route: 'club-compare', key, note, apply: () => set({ clubCompare: route }), props: () => ({ searchParams: Promise.resolve({}) }),
  expected: { nulls: [], zeros: [] }, brownlowText: {}, headings: [],
});

const comparison: ClubComparisonRouteState = {
  ...base(), kind: 'comparison', canonicalPath: canonicalClubComparePath('carlton', 'collingwood'), organizationA: CARLTON, organizationB: COLLINGWOOD, data: data(),
};

const coachOptions = { coaches: [{ id: 20, name: 'Dan Minogue (1990–2000)' }, { id: 3, name: 'Alpha Coach (1990–2000)' }] };
const coachBase = (a: number | null, b: number | null) => ({
  params: { a, b }, notices: [], options: coachOptions, canonicalPath: '/coaches/compare', sharePath: '/coaches/compare', noindex: false,
});
const resolved = (id: number, displayName: string) => ({ coach: { ...COACH_IDENTITY, id, displayName }, profilePath: `/coaches/${displayName.toLowerCase().replace(/ /g, '-')}-${id}` });
const coachFixture = (key: string, note: string, route: CoachCompareRouteState): Fixture => ({
  route: 'coach-compare', key, note, apply: () => set({ coachCompare: route }), props: () => ({ searchParams: Promise.resolve({}) }),
  expected: { nulls: [], zeros: [] }, brownlowText: {}, headings: [],
});

export const COMPARE_FIXTURES: Fixture[] = [
  clubFixture('compared', 'a compared pair (the shared view is reused whole)', comparison),
  clubFixture('unselected', 'no club chosen', { ...base({ club1: null, club2: null }), kind: 'unselected' }),
  clubFixture('same', 'the same club twice', { ...base({ club2: 'carlton' }), kind: 'same-organization', organization: CARLTON }),
  clubFixture('invalid', 'an unknown club', { ...base({ club2: 'not-a-club-zz' }), kind: 'invalid-club', invalidSlugs: ['not-a-club-zz'] }),
  clubFixture('busy', 'the pair gate refused the load: the busy answer carries a noindex robots tag', { ...base(), kind: 'busy' }),
  coachFixture('selected', 'two coaches compared (head to head not loaded: the fail-safe state)', {
    ...coachBase(20, 3), kind: 'selected', coachA: resolved(20, 'Dan Minogue'), coachB: resolved(3, 'Alpha Coach'),
    careerA: COACH_CAREER, careerB: { ...COACH_CAREER, coachId: 3 }, headToHead: null,
  }),
  coachFixture('unselected', 'no coach chosen', { ...coachBase(null, null), kind: 'unselected' }),
  coachFixture('same', 'the same coach twice', { ...coachBase(20, 20), kind: 'same-coach', coach: resolved(20, 'Dan Minogue') }),
  coachFixture('invalid', 'an unknown coach id', { ...coachBase(20, 2147483647), kind: 'invalid', invalidRaw: ['2147483647'] }),
];
