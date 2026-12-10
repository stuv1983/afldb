// tests | Mutable fixture state read by the parity suite module mocks
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import type { PlayerAfterSirenEvent } from '@/db/queries/after-siren';
import type { ComparisonOrganization } from '@/db/queries/club-comparison';
import type { CoachCareer } from '@/db/queries/coaches';
import type { DraftCategoryCount, DraftPickRow, PlayerDraftHistoryRow } from '@/db/queries/draft';
import type { HomeRecordRow } from '@/db/queries/home-records';
import type { VaultMeeting } from '@/db/queries/matches';
import type {
  PlayerClubStint,
  PlayerFamilyResult,
  PlayerMatchRow,
  PlayerProfile,
  PlayerSeasonRow,
} from '@/db/queries/players';
import type { ClubComparisonRouteState } from '@/app/clubs/compare/state';
import type { CoachCompareRouteState } from '@/app/coaches/compare/state';
import type {
  ClubHubDesignProps, CoachDesignProps, HomeOverview, PlayerBrownlowRow, PlayerHonours,
  SeasonMatchRow, SeasonYearDesignProps, VenueDesignProps, VenuePageRow,
} from '@/components/site-design/pages/types';
import type { ClubSummary, ClubTotals } from '@/db/queries/clubs';
import type { CoachIdentity, CoachIndexRow } from '@/db/queries/coaches';
import type { RoundLadderRow, RoundVoteRow } from '@/db/queries/rounds';
import type { LadderRow, SeasonSummary } from '@/db/queries/seasons';
import type { VenueSummary } from '@/db/queries/venues';
import type { CoachOpponentSelection } from '@/lib/coach-opponent-history';
import type { SiteDesign } from '@/lib/site-design-names';
import type { SiteSettings } from '@/lib/site-settings';

/**
 * What the module mocks of `tests/site-design-parity.test.ts` answer with. The mock factories import this module
 * lazily, so the harness and the mocks share one instance. A fixture's `apply` writes every field it needs; the
 * harness resets nothing between renders because each render applies a complete fixture.
 */
export type ParityState = {
  /** What the mocked `getEffectiveSiteDesign` resolves to. */
  design: SiteDesign;
  settings: SiteSettings;
  overview: HomeOverview;
  vault: VaultMeeting[];
  homeRows: HomeRecordRow[];
  player: PlayerProfile | null;
  clubs: PlayerClubStint[];
  seasons: PlayerSeasonRow[];
  brownlow: PlayerBrownlowRow[];
  matches: { rows: PlayerMatchRow[]; total: number };
  honours: PlayerHonours;
  draftHistory: PlayerDraftHistoryRow[];
  family: PlayerFamilyResult;
  coachingCareer: CoachCareer | null;
  coachOrganizations: ComparisonOrganization[];
  afterSirenEvents: PlayerAfterSirenEvent[];
  draftYears: number[];
  draftCounts: DraftCategoryCount[];
  draftRows: DraftPickRow[];
  draftTotal: number;
};

/**
 * What the P3 module mocks answer with (plan P3 8.1, route-aware mocks). The harness calls `resetP3` before each
 * `apply`, so a P3 fixture never leaks into a P2 render (for example a stale coach into the player profile).
 */
export type P3State = {
  allClubs: ClubSummary[];
  seasonList: SeasonSummary[];
  seasonLeagues: string[];
  season: SeasonYearDesignProps['season'] | null;
  seasonLadder: LadderRow[];
  seasonMatches: SeasonMatchRow[];
  seasonGoalkickers: SeasonYearDesignProps['goalkickers'];
  seasonBrownlow: SeasonYearDesignProps['brownlow'];
  seasonBounds: { min: number; max: number };
  seasonTop: Record<'marks' | 'kicks' | 'handballs' | 'disposals' | 'tackles', SeasonYearDesignProps['topMarks']>;
  roundLadder: RoundLadderRow[];
  roundVotes: RoundVoteRow[];
  allAustralian: SeasonYearDesignProps['allAustralianTeam'];
  /** What `getNominationsBySeason` resolves to (the page keeps the winner). */
  risingStarNominations: NonNullable<SeasonYearDesignProps['risingStarWinner']>[];
  seasonBestAndFairest: SeasonYearDesignProps['bestAndFairest'];
  hallOfFame: SeasonYearDesignProps['hallOfFame'];
  club: ClubHubDesignProps['club'] | null;
  clubTotals: ClubTotals;
  clubEraTotals: ClubTotals;
  clubSeasons: ClubHubDesignProps['seasons'];
  clubLeaders: ClubHubDesignProps['leaders'];
  clubGoalkickers: ClubHubDesignProps['goalkickers'];
  clubLineage: ClubHubDesignProps['lineage'];
  clubRelations: ClubHubDesignProps['relations'];
  clubBestAndFairest: ClubHubDesignProps['bestAndFairest'];
  clubCaptains: ClubHubDesignProps['captains'];
  clubCoachRecords: ClubHubDesignProps['coachRecords'];
  clubPremierships: ClubHubDesignProps['premierships'];
  clubMatchRecords: ClubHubDesignProps['matchRecords'];
  clubCrowdRecords: ClubHubDesignProps['crowdRecords'];
  clubPlayers: ClubHubDesignProps['clubPlayers'];
  clubPremiershipPlayers: ClubHubDesignProps['premiershipPlayers'];
  clubBrownlowMedallists: ClubHubDesignProps['brownlowMedallists'];
  clubHonours: ClubHubDesignProps['honours'];
  clubLeadership: ClubHubDesignProps['currentLeadership'];
  venueList: VenueSummary[];
  venueStates: string[];
  venueRow: VenuePageRow | null;
  venueOverview: VenueDesignProps['overview'];
  venueClubRecords: VenueDesignProps['clubRecords'];
  venueRecords: VenueDesignProps['records'];
  venueLeaders: VenueDesignProps['leaders'];
  venueMatches: VenueDesignProps['preview'];
  coachList: CoachIndexRow[];
  coachIdentity: CoachIdentity | null;
  coachCareer: CoachDesignProps['career'] | null;
  coachSelection: CoachOpponentSelection;
  clubCompare: ClubComparisonRouteState | null;
  coachCompare: CoachCompareRouteState | null;
};

const ZERO_TOTALS: ClubTotals = {
  seasons: 0, played: 0, wins: 0, draws: 0, losses: 0, premierships: 0, woodenSpoons: 0, finalsAppearances: 0,
};

const p3Defaults = (): P3State => ({
  allClubs: [], seasonList: [], seasonLeagues: [], season: null, seasonLadder: [], seasonMatches: [],
  seasonGoalkickers: [], seasonBrownlow: [], seasonBounds: { min: 1897, max: 2026 },
  seasonTop: { marks: [], kicks: [], handballs: [], disposals: [], tackles: [] },
  roundLadder: [], roundVotes: [], allAustralian: [], risingStarNominations: [], seasonBestAndFairest: [], hallOfFame: [],
  club: null, clubTotals: ZERO_TOTALS, clubEraTotals: ZERO_TOTALS, clubSeasons: [], clubLeaders: [], clubGoalkickers: [],
  clubLineage: [], clubRelations: [], clubBestAndFairest: [], clubCaptains: [], clubCoachRecords: [], clubPremierships: [],
  clubMatchRecords: [], clubCrowdRecords: { records: [], top: [] }, clubPlayers: [], clubPremiershipPlayers: [],
  clubBrownlowMedallists: [], clubHonours: [], clubLeadership: null,
  venueList: [], venueStates: [], venueRow: null,
  venueOverview: { matches: 0, matchesWithAttendance: 0, avgAttendance: null, firstMatch: null, latestMatch: null },
  venueClubRecords: [],
  venueRecords: { highestAttendance: null, lowestAttendance: null, highestScore: null, biggestMargin: null },
  venueLeaders: { games: [], goals: [], marks: [], kicks: [], handballs: [] },
  venueMatches: { rows: [], total: 0 },
  coachList: [], coachIdentity: null, coachCareer: null, coachSelection: { kind: 'none' },
  clubCompare: null, coachCompare: null,
});

export const state = {} as ParityState & P3State;

/** Puts every P3 slot back to its empty default; the harness calls this before each fixture's `apply`. */
export function resetP3(): void {
  Object.assign(state, p3Defaults());
}

/** Navigation calls the mocked `next/navigation` recorded. */
export const nav = { notFound: 0, redirects: [] as string[] };
