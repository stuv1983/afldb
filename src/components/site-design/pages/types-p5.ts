// components | Shared prop types for the P5 site design page presentations
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import type { Crumb } from '@/components/Breadcrumbs';
import type { PageDesign, PageQueryParams } from '@/components/site-design/pages/types';
import type { getClubOptions, getClubOrganizationOptions, getVenueOptions } from '@/db/queries/advanced-search';
import type { getAwardOptions, getPlayerHonours } from '@/db/queries/awards';
import type { getCoachOptions } from '@/db/queries/coaches';
import type { GridCellOutcome, GridCellRow, GridCellSummary } from '@/db/queries/grid-solver';
import type { MatchSearchResultRow } from '@/db/queries/match-search';
import type { getMatchPeriods, MatchDetail, MatchPlayerRow } from '@/db/queries/matches';
import type { HeadToHeadMatch, HeadToHeadRelationship, OverlapSummary } from '@/db/queries/player-compare';
import type { PlayerListRow, PlayerProfile, PlayerSort, PlayerSortDir } from '@/db/queries/players';
import type { AflwSearchResults, GlobalSearchResults } from '@/db/queries/search';
import type { VenueMatchRow } from '@/db/queries/venues';
import type { EraLimitedStat } from '@/lib/player-compare';
import type { SearchAnimationType } from '@/lib/site-settings';
import type { GridBoardState } from '@/search/grid-solver-spec';
import type { MatchSearchQuery } from '@/search/match-spec';
import type { NlTeamMatchRow } from '@/search/nl/answer-types';
import type { FilterField, FilterValues } from '@/search/table-filters';

/**
 * Prop contracts for the P5 page presentations (AFLDB-ISSUE-388 P5, plan sections 2 and 15).
 *
 * The same rules as `types.ts` and `types-p4.ts`: each type is the page's ALREADY-LOADED data and ALREADY-DERIVED
 * values and nothing else. A presentation runs no query, calls no search and reads no cookie, header, Draft Mode or
 * request parameter (P5-I-6, E4). Where a route filters, the page hands over the parsed filter fields, values, described
 * filters, errors, notices, carried link parameters and built hrefs, and the design reuses `SearchBox`,
 * `NlAnswerSection`, `TableFilters`, `FilterErrors`, `Pagination`, `SortableHeader`, `PlayerPicker` and
 * `GridSolverForm` unchanged. `design` is never `classic`.
 *
 * The branch sits after the page's last data call, so a design build runs each query and the one NL search (and its
 * one log write) exactly once, as the Classic build does (plan 15.4).
 */

type WithDesign = { design: PageDesign };

/**
 * `/search`. `results` is `null` below the minimum length, in `scope=aflw` and when rate limited; `aflwResults` is
 * non-null only for an AFLW-scoped query. The states Classic prints (no query, below minimum, rate limited, no
 * results, AFLW, NL answer, legacy player or club question, intent) follow from these values exactly as Classic's
 * conditional chain reads them.
 */
export type SearchDesignProps = WithDesign & {
  /** The query as the page trimmed it to 100 characters (never trimmed of whitespace). */
  query: string;
  scope: 'aflw' | undefined;
  /** `query.trim().length >= MIN_QUERY_LENGTH`. */
  hasQuery: boolean;
  /** `SearchBox` props, already chosen for the scope. */
  placeholders: string[];
  intervalSeconds: number;
  animation: SearchAnimationType;
  aflwResults: AflwSearchResults | null;
  /** The limiter answered "too many searches"; the render logged nothing. */
  rateLimited: boolean;
  results: GlobalSearchResults | null;
  /** The "Search AFLW only" / "Search all AFL history instead" link. */
  otherScopeHref: string;
};

/** `/search/qualifying-matches`: both states. `rows.length === 0` is the empty state, which has no `h1`. */
export type QualifyingMatchesDesignProps = WithDesign & {
  rows: NlTeamMatchRow[];
  total: number;
  /** `total > rows.length`: Classic then titles the table "Most recent qualifying games" and adds the note. */
  truncated: boolean;
  /** Classic's table title, built from `truncated`. */
  title: string;
};

/** `/match-search`. The filter form is page markup: designs keep every field name, id, the hidden `search=1` and the defaults. */
export type MatchSearchDesignProps = WithDesign & {
  query: MatchSearchQuery;
  errors: string[];
  /** Input that was accepted after adjustment; Classic prints them only when `errors` is empty. */
  notices: string[];
  /** The page's own `hasSearch`, never recomputed. */
  hasSearch: boolean;
  results: { rows: MatchSearchResultRow[]; total: number };
  /** Every club option, in the query's order. */
  clubs: Awaited<ReturnType<typeof getClubOptions>>[number][];
  /** The clubs named by `query.clubSlugs`, in that order. */
  selectedClubs: Awaited<ReturnType<typeof getClubOptions>>[number][];
  descriptions: string[];
  /** The `Pagination` `params` Classic builds from the page-one query string. */
  paginationParams: Record<string, string>;
};

/**
 * `/players`. `sortHrefs` is keyed by sort key (`name`, `debut`, `games`, `goals`, `finals`, `premierships`,
 * `brownlow_votes`) because Classic's `sortHref` is defined after the branch; the page builds the same hrefs from the same inputs.
 */
export type PlayersIndexDesignProps = WithDesign & {
  rows: PlayerListRow[];
  total: number;
  page: number;
  pageSize: number;
  sort: PlayerSort;
  dir: PlayerSortDir;
  /** `TableFilters` props: fields, parsed values and the group labels. */
  fields: FilterField[];
  values: FilterValues;
  groups: Record<string, string>;
  described: string[];
  /** The filter parameters plus `sort` and `dir`, the `Pagination` params and the hidden values of the filter form. */
  linkParams: PageQueryParams;
  sortHrefs: Record<string, string>;
};

/** The three bases of the statistics comparison (Classic's `Basis`). */
export type CompareBasis = 'total' | 'per_game' | 'best';

type PlayersCompareBase = WithDesign & {
  rel: HeadToHeadRelationship;
  basis: CompareBasis;
};

/** One link of a Classic `sort-nav` strip, as the page built it. */
export type CompareLink<T extends string> = { value: T; label: string; href: string; current: boolean };

/** `/players/compare`, pick state: either player missing. Classic's message: "Pick a player on each side to compare them." */
export type PlayersComparePickProps = PlayersCompareBase & {
  state: 'pick';
  aPlayer: PlayerProfile | null;
  bPlayer: PlayerProfile | null;
};

/** `/players/compare`, same player on both sides. Classic's message: "Pick two different players." */
export type PlayersCompareSameProps = PlayersCompareBase & {
  state: 'same';
  aPlayer: PlayerProfile;
  bPlayer: PlayerProfile;
};

/** `/players/compare`, the comparison. Every value is as Classic derived it; nothing here is recomputed. */
export type PlayersCompareComparisonProps = PlayersCompareBase & {
  state: 'comparison';
  aPlayer: PlayerProfile;
  bPlayer: PlayerProfile;
  /** Career rows, each with Classic's `leader` text already chosen (a dash when equal or unknown). */
  careerRows: { label: string; x: number | null; y: number | null; leader: string }[];
  /** Statistic rows for the chosen basis; empty when no statistic is comparable (Classic then shows no section). */
  statRows: { stat: EraLimitedStat; label: string; fmtX: string; fmtY: string; leader: string }[];
  basisLinks: CompareLink<CompareBasis>[];
  relLinks: CompareLink<HeadToHeadRelationship>[];
  /** Statistics only one player could have recorded. */
  gaps: { stat: EraLimitedStat; label: string; have: 'a' | 'b' }[];
  honoursA: Awaited<ReturnType<typeof getPlayerHonours>>;
  honoursB: Awaited<ReturnType<typeof getPlayerHonours>>;
  overlap: OverlapSummary;
  /** `overlap.together + overlap.against`. */
  totalShared: number;
  headToHead: HeadToHeadMatch[];
};

export type PlayersCompareDesignProps =
  | PlayersComparePickProps
  | PlayersCompareSameProps
  | PlayersCompareComparisonProps;

/** One side of a match, as Classic's `sides` array holds it. */
export type MatchSide = {
  clubId: number;
  name: string;
  slug: string;
  goals: number | null;
  behinds: number | null;
  score: number;
};

/** `/matches/[id]`. Classic's section reorder is not offered in a design (P5-I-8); the default order is Classic's. */
export type MatchDesignProps = WithDesign & {
  match: MatchDetail;
  periods: Awaited<ReturnType<typeof getMatchPeriods>>[number][];
  players: MatchPlayerRow[];
  /** `formatRound(match.roundType, match.roundNumber)`. */
  round: string;
  sides: MatchSide[];
  /** The page's own `players.some((p) => p.brownlowVotes !== null)`. */
  hasBrownlow: boolean;
  /** The last period this match has (at least 4). */
  lastPeriod: number;
  periodNumbers: number[];
  /** Classic's `periodLabel` for each of `periodNumbers`, in order (`Q1`..`Q3`, `Final`, `ET1`..). */
  periodLabels: string[];
  /** The `SportsEvent` object Classic emits, built by the page. */
  schema: object;
  breadcrumbs: Crumb[];
};

/** `/venues/[slug]/matches`. */
export type VenueMatchesDesignProps = WithDesign & {
  venue: { id: number; slug: string; canonicalName: string };
  matches: VenueMatchRow[];
  total: number;
  page: number;
  pageSize: number;
  /** The one-based range of this page, as Classic passes it to `VenueMatchHistory`. */
  from: number;
  to: number;
  /** `venuePath(venue.slug)`; the `Pagination` base path is this plus `/matches`. */
  venuePagePath: string;
  breadcrumbs: Crumb[];
};

/** `/grid-solver`, after the page's `requireAudience` gate. `GridSolverForm` is reused with the form props below. */
export type GridSolverDesignProps = WithDesign & {
  state: GridBoardState;
  /** One token per board: the form's key and every link's `g` value. */
  boardToken: string;
  clubs: Awaited<ReturnType<typeof getClubOrganizationOptions>>[number][];
  venues: Awaited<ReturnType<typeof getVenueOptions>>[number][];
  awards: Awaited<ReturnType<typeof getAwardOptions>>[number][];
  coaches: Awaited<ReturnType<typeof getCoachOptions>>[number][];
  /** `GridSolverForm`'s `playerNames` (the page's map as an object). */
  playerNames: Record<string, string>;
  /** `describeAxis` for each row and column axis, in order. */
  rowLabels: string[];
  colLabels: string[];
  /** Per row then column: `null` while either axis is incomplete. */
  cells: (GridCellOutcome<GridCellSummary> | null)[][];
  /** The cell whose players are listed (`[row, column]`), or null. */
  openCell: [number, number] | null;
  /** The drill-down timed out; Classic then shows the "Timed out" panel. */
  drillDownTimedOut: boolean;
  drillDown: { rows: GridCellRow[]; total: number } | null;
  /** Classic's `emptyAxisNote` for the open cell, or null. */
  openEmptyAxis: string | null;
  page: number;
  /** `GRID_LIMITS.defaultRowsPerCell`. */
  pageSize: number;
  /** How many squares are solved (the board note "N of 9 squares solved"). */
  defined: number;
};
