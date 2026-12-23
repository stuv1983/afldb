// components | Shared prop types for the P2 and P3 site design page presentations
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import type { ReactNode } from 'react';

import type { ClubComparisonRouteState } from '@/app/clubs/compare/state';
import type { CoachCompareRouteState } from '@/app/coaches/compare/state';
import type { Crumb } from '@/components/Breadcrumbs';
import type { PlayerAfterSirenEvent } from '@/db/queries/after-siren';
import type {
  getAwardSeason,
  getClubBestAndFairest,
  getClubBrownlowMedallists,
  getClubCaptains,
  getClubHonours,
  getHallOfFameInductees,
  getNominationsBySeason,
  getPlayerHonours,
  getSeasonBestAndFairest,
} from '@/db/queries/awards';
import type { ComparisonOrganization } from '@/db/queries/club-comparison';
import type { ClubCurrentLeadership } from '@/db/queries/club-leadership';
import type {
  ClubCrowdRecordRow,
  ClubMatchRecordRow,
  ClubPlayerRow,
  ClubPremiershipPlayerRow,
  ClubPremiershipRow,
  ClubLineageRow,
  ClubRelationRow,
  ClubSeasonRow,
  ClubSummary,
  ClubTotals,
  getClub,
  getClubGoalkickers,
  getClubLeaders,
} from '@/db/queries/clubs';
import type {
  ClubCoachRecordRow,
  CoachCareer,
  CoachIdentity,
  CoachIndexRow,
} from '@/db/queries/coaches';
import type { DraftPickRow, PlayerDraftHistoryRow } from '@/db/queries/draft';
import type { HomeRecordResult } from '@/db/queries/home-records';
import type { getSeasonMatches, VaultMeeting } from '@/db/queries/matches';
import type { RoundLadderRow, RoundVoteRow } from '@/db/queries/rounds';
import type {
  getSeason,
  getSeasonBrownlow,
  getSeasonGoalkickers,
  getSeasonTopStats,
  LadderRow,
  SeasonSummary,
} from '@/db/queries/seasons';
import type {
  getVenueMatches,
  VenueClubRecordRow,
  VenueOverview,
  VenuePlayerLeaders,
  VenueRecords,
  VenueSummary,
} from '@/db/queries/venues';
import type {
  getPlayerBrownlow,
  PlayerClubStint,
  PlayerFamilyResult,
  PlayerMatchRow,
  PlayerProfile,
  PlayerSeasonRow,
} from '@/db/queries/players';
import type { CoachOpponentSelection } from '@/lib/coach-opponent-history';
import type { DraftView } from '@/lib/draft-categories';
import type { ClubUpcomingPanel } from '@/lib/fixtures/public';
import type { HomeRecordDefinition } from '@/lib/home-records';
import type { PlayerCareerStatus } from '@/lib/player-career-status';
import type { SiteDesign } from '@/lib/site-design-names';
import type { HomeSectionId, SearchAnimationType } from '@/lib/site-settings';
import type { FilterField, FilterValues } from '@/search/table-filters';

/**
 * Prop contracts for the page presentations (AFLDB-ISSUE-388 P2, plan 12.4).
 *
 * Each type is the page's ALREADY-LOADED data and ALREADY-DERIVED values and
 * nothing else: a presentation runs no query, reads no cookie, header or
 * search parameter, and receives parsed query state only where the page parsed
 * it (`/players/[slug]/matches`, `/draft/[year]`). A value the page does not
 * hand over is a value the design does without (declared in the evidence).
 *
 * `design` is never `classic`: Classic is the page's own JSX, which is not
 * moved into a component (plan I-1).
 */

/** A design that can be handed a presentation. */
export type PageDesign = Exclude<SiteDesign, 'classic'>;

type WithDesign = { design: PageDesign };

/** Query parameters as the page builds them for its links. */
export type PageQueryParams = Record<string, string | string[] | undefined>;

/** The counts `/` shows in its stat strip, from the page's own overview query. */
export type HomeOverview = {
  players: number;
  matches: number;
  playerGames: number;
  clubs: number;
  venues: number;
  seasons: number;
  firstSeason: number;
  lastSeason: number;
};

/** `/`. A design renders only the sections named in `visible`: hidden ones were not loaded. */
export type HomeDesignProps = WithDesign & {
  /** Ordered ids from `visibleHomeSections`. */
  visible: HomeSectionId[];
  /** The record definition chosen in the settings. */
  record: HomeRecordDefinition;
  overview: HomeOverview;
  /** Empty unless `visible` includes `vault`. */
  vault: VaultMeeting[];
  /** Rows empty unless `visible` includes `record`. */
  homeRecord: HomeRecordResult;
  searchPlaceholders: string[];
  searchInterval: number;
  searchAnimation: SearchAnimationType;
  /** The `WebSite` JSON-LD object the Classic page emits. */
  websiteSchema: object;
};

/** One year of the draft index, as the page derives it from the category counts. */
export type DraftYearSummary = {
  year: number;
  /** Selections per draft kind (`''` for a null kind). */
  byKind: Map<string, number>;
  total: number;
  fatherSon: number;
};

/** `/draft`. */
export type DraftIndexDesignProps = WithDesign & {
  /** `settings.pageIntros.draft`; empty means the page's own default sentence. */
  intro: string;
  /** Newest year first. */
  years: DraftYearSummary[];
};

/** A query result list as the plain array its rows form (the driver's row list carries metadata a caller never needs). */
type Plain<T> = T extends readonly (infer U)[] ? U[] : T;
type Honours = Awaited<ReturnType<typeof getPlayerHonours>>;

type PlainHonours = { [K in keyof Honours]: Plain<Honours[K]> };

/** `getPlayerHonours` with each list as a plain array; the hall of fame and first-kick records are absent as `null`. */
export type PlayerHonours = Omit<PlainHonours, 'hallOfFame' | 'firstKickGoal'> & {
  hallOfFame: PlainHonours['hallOfFame'] | null;
  firstKickGoal: PlainHonours['firstKickGoal'] | null;
};
/** One row of `getPlayerBrownlow`. */
export type PlayerBrownlowRow = Awaited<ReturnType<typeof getPlayerBrownlow>>[number];

/** `/players/[slug]`. */
export type PlayerProfileDesignProps = WithDesign & {
  player: PlayerProfile;
  clubs: PlayerClubStint[];
  seasons: PlayerSeasonRow[];
  brownlow: PlayerBrownlowRow[];
  /** The most recent matches only (page size `matchPageSize`); `total` is the whole log. */
  matches: { rows: PlayerMatchRow[]; total: number };
  matchPageSize: number;
  honours: PlayerHonours;
  draftHistory: PlayerDraftHistoryRow[];
  family: PlayerFamilyResult;
  coachingCareer: CoachCareer | null;
  coachOrganizations: ComparisonOrganization[];
  afterSirenEvents: PlayerAfterSirenEvent[];
  /** The page's `careerSentence(player)`, computed in the page and passed as is. */
  lede: string;
  /** Recorded playing years, playing status and the no-match notice: `playerCareerStatus` (AFLDB-ISSUE-410), computed in the page. */
  careerStatus: PlayerCareerStatus;
  partialDisposals: boolean;
  /** Captaincies grouped by club slug. */
  captaincyByClub: Map<string, { name: string; seasons: number[] }>;
  /** The player-linked coach page, or null. */
  coachingCareerPath: string | null;
  /** The `Person` JSON-LD object the Classic page emits. */
  playerSchema: object;
  /** The trail the Classic page renders through `Breadcrumbs`. */
  breadcrumbs: Crumb[];
  /** The page's private draft notes text per draft history row id. */
  draftNotes: Record<number, string>;
};

/** `/players/[slug]/matches`. */
export type PlayerMatchesDesignProps = WithDesign & {
  player: PlayerProfile;
  matches: { rows: PlayerMatchRow[]; total: number };
  page: number;
  pageSize: number;
  /** The parsed `season` filter, or undefined. */
  season: number | undefined;
  /** The raw `sort` and `dir` values the page passed to the query. */
  sort: string | undefined;
  dir: string | undefined;
  profilePath: string;
  breadcrumbs: Crumb[];
};

/** `/draft/[year]`. */
export type DraftYearDesignProps = WithDesign & {
  /** The route segment as given (`'1986'`). */
  year: string;
  yearNumber: number;
  rows: DraftPickRow[];
  total: number;
  page: number;
  pageSize: number;
  view: DraftView;
  sort: string | undefined;
  dir: string | undefined;
  /** Selections per draft kind under the current non-category filters. */
  counts: Map<string, number>;
  fatherSonCount: number;
  allCount: number;
  categoriesPresent: number;
  viewTitle: string;
  /** Group headings are shown only while rows arrive in category order. */
  grouped: boolean;
  basePath: string;
  /** Filter, sort and view parameters for pagination links. */
  listParams: PageQueryParams;
  /** Filter and sort parameters for the category nav links. */
  navParams: PageQueryParams;
  /** Human descriptions of the active filters. */
  described: string[];
  prev: number | null;
  next: number | null;
  fields: FilterField[];
  values: FilterValues;
  /** The page's own `TableFilters` element, already configured. */
  filters: ReactNode;
  /** The page's private Selection cell text per pick id. */
  selectionTexts: Record<number, string>;
  breadcrumbs: Crumb[];
};

// ---- P3 (AFLDB-ISSUE-388, plan P3 8.1-8.3, review 3.2-3.7) ----

/** What a query function resolves to, with each row list as a plain array. */
type Loaded<F extends (...args: never[]) => Promise<unknown>> = Plain<Awaited<ReturnType<F>>>;
type Row<F extends (...args: never[]) => Promise<unknown>> = Loaded<F> extends readonly (infer U)[] ? U : never;

/** `/seasons`. `filters` is the page's own `TableFilters` element; `errors` is `values.errors`. */
export type SeasonsIndexDesignProps = WithDesign & {
  seasons: SeasonSummary[];
  /** Human descriptions of the active filters. */
  described: string[];
  errors: string[];
  filters: ReactNode;
  /**
   * AFLDB-ISSUE-411 (owner decision D): seasons with a recorded fixture but no `seasons` row, each with its fixture page
   * and fixture count; usually empty. Not filtered by the table's filters (it is not a season row).
   */
  fixtureOnlySeasons: { season: number; href: string; count: number }[];
};

/** One match of a season, as `getSeasonMatches` returns it. */
export type SeasonMatchRow = Row<typeof getSeasonMatches>;

/** `/seasons/[year]`. Classic's default section order is Matches first, then Ladder, Goalkickers and Brownlow, Awards. */
export type SeasonYearDesignProps = WithDesign & {
  season: NonNullable<Loaded<typeof getSeason>>;
  ladder: LadderRow[];
  goalkickers: Loaded<typeof getSeasonGoalkickers>;
  /** Empty when no votes are recorded; Classic words the empty block by `season.year`. */
  brownlow: Loaded<typeof getSeasonBrownlow>;
  topMarks: Loaded<typeof getSeasonTopStats>;
  topKicks: Loaded<typeof getSeasonTopStats>;
  topHandballs: Loaded<typeof getSeasonTopStats>;
  topDisposals: Loaded<typeof getSeasonTopStats>;
  topTackles: Loaded<typeof getSeasonTopStats>;
  allAustralianTeam: Loaded<typeof getAwardSeason>;
  bestAndFairest: Loaded<typeof getSeasonBestAndFairest>;
  risingStarWinner: Row<typeof getNominationsBySeason> | null;
  hallOfFame: Loaded<typeof getHallOfFameInductees>;
  /** Matches grouped by `formatRound(...)` in chronological order (Classic's round blocks). */
  rounds: Map<string, SeasonMatchRow[]>;
  roundLadderByRound: Map<number, RoundLadderRow[]>;
  roundVotesByRound: Map<number, RoundVoteRow[]>;
  /** The adjacent seasons, or null at either end of the record. */
  prev: number | null;
  next: number | null;
  /** AFLDB-ISSUE-411: the season's fixture page and its non-void fixture count, or null when none is recorded. */
  fixtures: { href: string; count: number } | null;
  breadcrumbs: Crumb[];
};

/** `/clubs`. `intro` is `settings.pageIntros.clubs`; empty means none. */
export type ClubsIndexDesignProps = WithDesign & {
  clubs: ClubSummary[];
  intro: string;
};

/**
 * `/clubs/[slug]`: the club (era) hub. `isContinuing`, `showsCurrentLeadership`, `winRate`,
 * `otherEras`, `hasLineage` and `clubRecordName` are the page's own derived values. A design
 * says what the page rows say: lineage and relations are never inferred from name or year.
 */
export type ClubHubDesignProps = WithDesign & {
  club: NonNullable<Loaded<typeof getClub>>;
  isContinuing: boolean;
  showsCurrentLeadership: boolean;
  /** Percentage 0-100, or null with no matches played (never 0). */
  winRate: number | null;
  /** The lineage rows other than this identity. */
  otherEras: ClubLineageRow[];
  hasLineage: boolean;
  /** The whole club is named for its present identity, whichever era the reader arrived at. */
  clubRecordName: string;
  totals: ClubTotals;
  eraTotals: ClubTotals;
  seasons: ClubSeasonRow[];
  leaders: Loaded<typeof getClubLeaders>;
  goalkickers: Loaded<typeof getClubGoalkickers>;
  lineage: ClubLineageRow[];
  relations: ClubRelationRow[];
  bestAndFairest: Loaded<typeof getClubBestAndFairest>;
  captains: Loaded<typeof getClubCaptains>;
  coachRecords: ClubCoachRecordRow[];
  premierships: ClubPremiershipRow[];
  matchRecords: ClubMatchRecordRow[];
  crowdRecords: { records: ClubCrowdRecordRow[]; top: ClubCrowdRecordRow[] };
  clubPlayers: ClubPlayerRow[];
  premiershipPlayers: ClubPremiershipPlayerRow[];
  brownlowMedallists: Loaded<typeof getClubBrownlowMedallists>;
  honours: Loaded<typeof getClubHonours>;
  /** Null unless `showsCurrentLeadership`. */
  currentLeadership: ClubCurrentLeadership | null;
  /** AFLDB-ISSUE-411: null unless `showsCurrentLeadership` and the club has at least one upcoming fixture. */
  upcomingFixtures: ClubUpcomingPanel | null;
  /** The `SportsTeam` JSON-LD object Classic builds inside its JSX, built by the page's design branch from the same inputs. */
  clubSchema: object;
  breadcrumbs: Crumb[];
};

/** `/clubs/compare`. The page resolves state on the server; the design wraps the same view (review 3.5). */
export type ClubCompareDesignProps = WithDesign & {
  state: ClubComparisonRouteState;
};

/** `/venues`. */
export type VenuesIndexDesignProps = WithDesign & {
  venues: VenueSummary[];
  described: string[];
  errors: string[];
  filters: ReactNode;
};

/** The venue row the page loads inline (`getVenue` in the page). */
export type VenuePageRow = {
  id: number;
  slug: string;
  canonicalName: string;
  legacyName: string | null;
  firstSeason: number | null;
  lastSeason: number | null;
};

/** `/venues/[slug]`. */
export type VenueDesignProps = WithDesign & {
  venue: VenuePageRow;
  overview: VenueOverview;
  clubRecords: VenueClubRecordRow[];
  records: VenueRecords;
  leaders: VenuePlayerLeaders;
  /** The most recent matches (`PREVIEW_MATCHES` of them); `total` is the whole log. */
  preview: Awaited<ReturnType<typeof getVenueMatches>>;
  /** The page's `PREVIEW_MATCHES` constant. */
  previewMatches: number;
  /** The full match history path, `/venues/<slug>/matches`. */
  matchesPath: string;
  breadcrumbs: Crumb[];
};

/** `/coaches`. */
export type CoachesIndexDesignProps = WithDesign & {
  coaches: CoachIndexRow[];
};

/** `/coaches/[slug]`: the page's already-parsed `?opponent=` state, never a new read. */
export type CoachDesignProps = WithDesign & {
  coach: CoachIdentity;
  career: CoachCareer;
  /** The raw `opponent` value the page parsed, or undefined. */
  opponent: string | undefined;
  /** Empty for a zero-game coach (the page does not load them). */
  organizations: ComparisonOrganization[];
  selection: CoachOpponentSelection;
  /** The canonical coach path, the opponent selector's base path. */
  path: string;
  /** The player-linked page, or null. */
  playingCareerPath: string | null;
  /** The page's `coachDescription(...)` text, computed in the page and passed as is. */
  description: string;
  /** The `Person` JSON-LD object Classic builds inside its JSX, built by the page's design branch from the same inputs. */
  coachSchema: object;
  breadcrumbs: Crumb[];
};

/** `/coaches/compare`. */
export type CoachCompareDesignProps = WithDesign & {
  state: CoachCompareRouteState;
};
