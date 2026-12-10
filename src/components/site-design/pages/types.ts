// components | Shared prop types for the five P2 site design page presentations
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import type { ReactNode } from 'react';

import type { Crumb } from '@/components/Breadcrumbs';
import type { PlayerAfterSirenEvent } from '@/db/queries/after-siren';
import type { getPlayerHonours } from '@/db/queries/awards';
import type { ComparisonOrganization } from '@/db/queries/club-comparison';
import type { CoachCareer } from '@/db/queries/coaches';
import type { DraftPickRow, PlayerDraftHistoryRow } from '@/db/queries/draft';
import type { HomeRecordResult } from '@/db/queries/home-records';
import type { VaultMeeting } from '@/db/queries/matches';
import type {
  getPlayerBrownlow,
  PlayerClubStint,
  PlayerFamilyResult,
  PlayerMatchRow,
  PlayerProfile,
  PlayerSeasonRow,
} from '@/db/queries/players';
import type { DraftView } from '@/lib/draft-categories';
import type { HomeRecordDefinition } from '@/lib/home-records';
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
  stillPlaying: boolean;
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
