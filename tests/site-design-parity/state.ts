// tests | Mutable fixture state read by the parity suite module mocks
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import type { AfterSirenRecordRow, PlayerAfterSirenEvent } from '@/db/queries/after-siren';
import type {
  AwardSummary, AwardWinnerRow, HallOfFameRow, HonourTeamMemberRow, NominationRow,
} from '@/db/queries/awards';
import type {
  BrownlowLeaderRow, BrownlowSeasonCountRow, BrownlowWinnerRow, MultipleBrownlowWinnerRow,
} from '@/db/queries/brownlow';
import type { CoachRecordRow } from '@/db/queries/coaches';
import type { FamilyRecordRow, FatherSonRecordRow } from '@/db/queries/family-records';
import type { FirstKickGoalDesignProps } from '@/components/site-design/pages/types-p4';
import type { CareerRecordRow, MatchRecordRow, SeasonRecordRow } from '@/db/queries/records';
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
import type { getClubOptions, getClubOrganizationOptions, getVenueOptions } from '@/db/queries/advanced-search';
import type { getAwardOptions } from '@/db/queries/awards';
import type { getCoachOptions } from '@/db/queries/coaches';
import type { GridCellSummary, GridCellRow } from '@/db/queries/grid-solver';
import type { MatchSearchResultRow } from '@/db/queries/match-search';
import type { getMatchPeriods, MatchDetail, MatchPlayerRow } from '@/db/queries/matches';
import type { BestSingleGame, HeadToHeadMatch, OverlapSummary } from '@/db/queries/player-compare';
import type { PlayerListRow } from '@/db/queries/players';
import type { AflwSearchResults, GlobalSearchResults } from '@/db/queries/search';
import type { NlTeamMatchRow } from '@/search/nl/answer-types';
import type {
  AflwClubRow, AflwClubSeasonRow, AflwLadderRow, AflwLeaderRow, AflwMatchPlayerRow, AflwMatchRow, AflwOverview,
  AflwPlayerListRow, AflwPlayerMatchRow, AflwPlayerProfile, AflwPlayerSeasonRow, AflwScoringEventRow, AflwSeasonSummary,
  AflwVaultMeeting, AflwVenueRow,
} from '@/db/queries/aflw';
import type { CareerStatusInputs } from '@/lib/player-career-status';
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
  /** What the mocked `getPlayerCareerStatusInputs` answers (AFLDB-ISSUE-410). */
  careerStatusInputs: CareerStatusInputs;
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

/**
 * What the P4 module mocks answer with (plan P4 section 4). Reset with the P3 slots before every `apply`.
 * `awardRow`, `awardMembers` and `awardNominations` are `null` when the P3 season page owns the shared awards mock.
 */
export type P4State = {
  recordCareer: CareerRecordRow[];
  recordMatch: MatchRecordRow[];
  recordSeason: SeasonRecordRow[];
  sirenRecords: AfterSirenRecordRow[];
  coachByGames: CoachRecordRow[];
  coachByWinPct: CoachRecordRow[];
  familyRows: FamilyRecordRow[];
  familySummary: { families: number; linkedPlayers: number };
  fatherSonRows: FatherSonRecordRow[];
  fatherSonSummary: { total: number; bothLinked: number; oneUnlinked: number };
  fkgSummary: FirstKickGoalDesignProps['summary'];
  fkgHighlights: FirstKickGoalDesignProps['highlights'];
  fkgRows: FirstKickGoalDesignProps['rows'];
  fkgByClub: FirstKickGoalDesignProps['byClub'];
  fkgByDecade: FirstKickGoalDesignProps['byDecade'];
  fkgWithout: FirstKickGoalDesignProps['without'];
  /** The query returns `undefined` when no source row exists; its declared type omits that. */
  fkgProvenance: FirstKickGoalDesignProps['provenance'] | undefined;
  awardList: AwardSummary[];
  awardRow: AwardSummary | null;
  awardWinners: AwardWinnerRow[];
  awardLeaders: { playerId: number | null; slug: string | null; displayName: string; wins: number; seasons: string }[];
  awardSeasons: number[];
  awardMembers: AwardWinnerRow[] | null;
  awardNominations: NominationRow[] | null;
  nominationSeasons: { season: number; nominations: number; winner: string | null }[];
  nominationClubs: { clubId: number; name: string; slug: string; nominations: number; winners: number }[];
  honourTeams: { teamName: string; members: number; linked: number }[];
  honourTeamMembers: HonourTeamMemberRow[];
  hofCategories: string[];
  hofRows: HallOfFameRow[];
  brownlowLeaders: { rows: BrownlowLeaderRow[]; total: number };
  brownlowWinners: BrownlowWinnerRow[];
  brownlowMultiple: MultipleBrownlowWinnerRow[];
  brownlowYearRows: BrownlowSeasonCountRow[];
};

/**
 * What the P5 module mocks answer with (plan P5 section 4). Reset with the P3 and P4 slots before every `apply`.
 * `gridCells` answers `solveCellSummary` by `<row builder>|<col builder>`; `'timeout'` throws a statement timeout.
 */
/** A query's rows as a plain array (the driver's `RowList` metadata is not part of what a mock answers). */
type Plain<T> = T extends readonly (infer E)[] ? E[] : never;

export type P5State = {
  searchResult: GlobalSearchResults | null;
  aflwResult: AflwSearchResults;
  searchRateLimited: boolean;
  qmRows: NlTeamMatchRow[];
  qmTotal: number;
  matchSearch: { rows: MatchSearchResultRow[]; total: number };
  clubOptions: Plain<Awaited<ReturnType<typeof getClubOptions>>>;
  playerList: { rows: PlayerListRow[]; total: number };
  playerPool: Record<number, PlayerProfile>;
  honoursById: Record<number, PlayerHonours>;
  compareBest: Record<number, BestSingleGame>;
  compareOverlap: OverlapSummary;
  compareH2H: HeadToHeadMatch[];
  matchDetail: MatchDetail | null;
  matchPeriods: Plain<Awaited<ReturnType<typeof getMatchPeriods>>>;
  matchPlayers: MatchPlayerRow[];
  gridClubs: Plain<Awaited<ReturnType<typeof getClubOrganizationOptions>>>;
  gridVenues: Plain<Awaited<ReturnType<typeof getVenueOptions>>>;
  gridAwards: Plain<Awaited<ReturnType<typeof getAwardOptions>>>;
  gridCoaches: Plain<Awaited<ReturnType<typeof getCoachOptions>>>;
  gridNames: Map<number, string>;
  gridCells: Record<string, GridCellSummary | 'timeout'>;
  gridRows: { rows: GridCellRow[]; total: number } | 'timeout';
};

/**
 * What the P6 module mock of `@/db/queries/aflw` answers with (plan P6 section 4). Reset with the P3 to P5 slots before every
 * `apply`. One slot per query; a page that asks the same query twice (`listAflwPlayers` on the club page) gets the one answer.
 */
export type P6State = {
  aflwOverview: AflwOverview;
  aflwSeasons: AflwSeasonSummary[];
  aflwSeason: AflwSeasonSummary | null;
  aflwSeasonOptions: { key: string; label: string }[];
  aflwLadder: AflwLadderRow[];
  aflwSeasonMatches: AflwMatchRow[];
  aflwClubs: AflwClubRow[];
  aflwClub: AflwClubRow | null;
  aflwClubOptions: { value: string; label: string }[];
  aflwClubSeasons: AflwClubSeasonRow[];
  aflwPlayers: { rows: AflwPlayerListRow[]; total: number };
  aflwPlayer: AflwPlayerProfile | null;
  aflwPlayerSeasons: AflwPlayerSeasonRow[];
  aflwPlayerMatches: { rows: AflwPlayerMatchRow[]; total: number };
  aflwMatch: AflwMatchRow | null;
  aflwMatchPlayers: AflwMatchPlayerRow[];
  aflwScoring: AflwScoringEventRow[];
  aflwMatchSearch: { rows: AflwMatchRow[]; total: number };
  aflwVenues: AflwVenueRow[];
  aflwVault: AflwVaultMeeting[];
  aflwLeaders: AflwLeaderRow[];
};

const p6Defaults = (): P6State => ({
  aflwOverview: {
    seasons: 0, clubs: 0, players: 0, matches: 0, playerMatchRows: 0, scoringEvents: 0, firstDate: null, lastDate: null,
  },
  aflwSeasons: [], aflwSeason: null, aflwSeasonOptions: [], aflwLadder: [], aflwSeasonMatches: [],
  aflwClubs: [], aflwClub: null, aflwClubOptions: [], aflwClubSeasons: [],
  aflwPlayers: { rows: [], total: 0 }, aflwPlayer: null, aflwPlayerSeasons: [], aflwPlayerMatches: { rows: [], total: 0 },
  aflwMatch: null, aflwMatchPlayers: [], aflwScoring: [], aflwMatchSearch: { rows: [], total: 0 },
  aflwVenues: [], aflwVault: [], aflwLeaders: [],
});

const p5Defaults = (): P5State => ({
  searchResult: null, aflwResult: { players: [], clubs: [], total: 0 }, searchRateLimited: false, qmRows: [], qmTotal: 0,
  matchSearch: { rows: [], total: 0 }, clubOptions: [{ slug: 'carlton', name: 'Carlton', isCurrent: true }],
  playerList: { rows: [], total: 0 }, playerPool: {}, honoursById: {}, compareBest: {},
  compareOverlap: { together: 0, togetherFrom: null, togetherTo: null, against: 0, againstFrom: null, againstTo: null },
  compareH2H: [], matchDetail: null, matchPeriods: [], matchPlayers: [],
  gridClubs: [], gridVenues: [], gridAwards: [], gridCoaches: [], gridNames: new Map(), gridCells: {}, gridRows: { rows: [], total: 0 },
});

const NO_FKG_SUMMARY: P4State['fkgSummary'] = {
  total: 0, linked: 0, unlinked: 0, earliestSeason: null, latestSeason: null, multiKick: 0, onlyCareerGoal: 0, matchesResolved: 0,
};

const p4Defaults = (): P4State => ({
  recordCareer: [], recordMatch: [], recordSeason: [], sirenRecords: [], coachByGames: [], coachByWinPct: [],
  familyRows: [], familySummary: { families: 0, linkedPlayers: 0 }, fatherSonRows: [],
  fatherSonSummary: { total: 0, bothLinked: 0, oneUnlinked: 0 },
  fkgSummary: NO_FKG_SUMMARY, fkgHighlights: { earliest: null, latest: null }, fkgRows: [], fkgByClub: [], fkgByDecade: [],
  fkgWithout: [], fkgProvenance: undefined,
  awardList: [], awardRow: null, awardWinners: [], awardLeaders: [], awardSeasons: [], awardMembers: null, awardNominations: null,
  nominationSeasons: [], nominationClubs: [], honourTeams: [], honourTeamMembers: [], hofCategories: [], hofRows: [],
  brownlowLeaders: { rows: [], total: 0 }, brownlowWinners: [], brownlowMultiple: [], brownlowYearRows: [],
});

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

export const state = {} as ParityState & P3State & P4State & P5State & P6State;

/** Puts every P3 and P4 slot back to its empty default; the harness calls this before each fixture's `apply`. */
export function resetP3(): void {
  Object.assign(state, p3Defaults(), p4Defaults(), p5Defaults(), p6Defaults());
}

/** Navigation calls the mocked `next/navigation` recorded. */
export const nav = { notFound: 0, redirects: [] as string[] };
