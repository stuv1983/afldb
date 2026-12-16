// components | Shared prop types for the P6 site design page presentations
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import type { Crumb } from '@/components/Breadcrumbs';
import type { PageDesign, PageQueryParams } from '@/components/site-design/pages/types';
import type {
  AflwClubRow,
  AflwClubSeasonRow,
  AflwLadderRow,
  AflwLeaderRow,
  AflwMatchPlayerRow,
  AflwMatchRow,
  AflwOverview,
  AflwPlayerListRow,
  AflwPlayerMatchRow,
  AflwPlayerProfile,
  AflwPlayerSeasonRow,
  AflwScoringEventRow,
  AflwSeasonSummary,
  AflwVaultMeeting,
  AflwVenueRow,
} from '@/db/queries/aflw';
import type { aflwLeaderCategory, HomeSectionId, SearchAnimationType } from '@/lib/site-settings';
import type { AflwMatchSort, AflwPlayerSort } from '@/search/aflw-filters';
import type { FilterField, FilterValues, SelectOption } from '@/search/table-filters';

/**
 * Prop contracts for the P6 page presentations (AFLDB-ISSUE-388 P6, plan sections 1, 2 and 4).
 *
 * The same rules as `types.ts`, `types-p4.ts` and `types-p5.ts`: each type is the page's ALREADY-LOADED data and
 * ALREADY-DERIVED values and nothing else. A presentation runs no query, reads no cookie, header, Draft Mode or request
 * parameter, and reuses `SearchBox`, `TableFilters`, `FilterErrors`, `CollapsibleTable` and `Pagination` unchanged.
 * `design` is never `classic`.
 *
 * AFLW is a separate competition (P6-I-4, `docs/aflw.md`). Every AFLW prop is an AFLW row type, an AFLW season or club
 * key, or a string the page already derived; nothing here is an AFL type, and an AFLW presentation never imports an AFL
 * identity, path, colour or Brownlow helper. A `| null` field keeps Classic's rendering (`not-recorded`, `absent`,
 * `aflw-zero`, `signed` or `omitted`, classified at `documentation/plans/PLAN-issue388-p6-parity.md`); a design never
 * turns an absent statistic into zero, and never turns a real zero into "not recorded".
 *
 * Each branch sits after the page's last `notFound()` / `redirectPastEnd()` and its data calls, so a design build runs
 * every query exactly once, as the Classic build does.
 */

type WithDesign = { design: PageDesign };

/**
 * `/aflw`. Classic's section order and visibility come from `visible` (one setting drives the AFL and AFLW fronts);
 * `vault` and `leaders` are empty unless their section is `visible`. `leaderCategory` is the chosen "Record of the week"
 * category (its `value` is the `?sort=` the "All" link carries, its `label` the lede).
 */
export type AflwHomeDesignProps = WithDesign & {
  visible: HomeSectionId[];
  leaderCategory: ReturnType<typeof aflwLeaderCategory>;
  overview: AflwOverview;
  /** Newest season first (`listAflwSeasons` orders by ordinal descending). */
  seasons: AflwSeasonSummary[];
  vault: AflwVaultMeeting[];
  leaders: AflwLeaderRow[];
  /** The season whose status is `in_progress`, if any. */
  current: AflwSeasonSummary | undefined;
  /** `seasons[0]`. */
  latest: AflwSeasonSummary | undefined;
  /** The first fixture's calendar year, or 2017. */
  firstYear: number;
  /** The leaders' largest value, or 0 (the width basis of Classic's meters). */
  top: number;
  /** `SearchBox` props for `scope="aflw"`. */
  searchPlaceholders: string[];
  searchInterval: number;
  searchAnimation: SearchAnimationType;
};

/** `/aflw/clubs`. `seasonLabels` maps a season ordinal to its display label (Classic's `byOrdinal`). */
export type AflwClubsDesignProps = WithDesign & {
  clubs: AflwClubRow[];
  seasonLabels: Map<number, string>;
  fields: FilterField[];
  values: FilterValues;
  described: string[];
};

/** `/aflw/clubs/[code]`. Classic's section reorder is not offered in a design (P6-I-7); the default order is Classic's. */
export type AflwClubDesignProps = WithDesign & {
  club: AflwClubRow;
  /** The club's season-by-season rows (`conference` is the empty string outside 2020). */
  seasons: AflwClubSeasonRow[];
  players: { rows: AflwPlayerListRow[]; total: number };
  /** The page's own cap on the player list (Classic's `PLAYER_LIMIT`). */
  playerLimit: number;
  /** `TableFilters` props for the player filter. */
  playerFields: FilterField[];
  values: FilterValues;
  /** The route key (`aflwClubPath(code)` is its link). */
  code: string;
  breadcrumbs: Crumb[];
};

/** `/aflw/match-search`. The page parsed the filters; `sort` is validated and `linkParams` is Classic's `Pagination` params. */
export type AflwMatchSearchDesignProps = WithDesign & {
  rows: AflwMatchRow[];
  total: number;
  page: number;
  pageSize: number;
  sort: AflwMatchSort;
  sortOptions: SelectOption[];
  fields: FilterField[];
  values: FilterValues;
  groups: Record<string, string>;
  described: string[];
  /** The filter parameters plus `sort`, as `Pagination` and the redirect carry them. */
  linkParams: PageQueryParams;
};

/** `/aflw/matches/[key]`. */
export type AflwMatchDesignProps = WithDesign & {
  match: AflwMatchRow;
  players: AflwMatchPlayerRow[];
  scoring: AflwScoringEventRow[];
  /** The home then the away side (`code`, `name`, `score`), as Classic's `teams`. */
  teams: { code: string; name: string | null; score: number }[];
  /** The distinct scoring periods, ascending. */
  periods: number[];
  /** Whether any scoring event names its scorer (the source stops naming scorers after 2021). */
  namesScorers: boolean;
  /** Classic's `PERIOD_LABELS`: the four quarter names; a later period reads `Period N`. */
  periodLabels: readonly string[];
  breadcrumbs: Crumb[];
};

/** `/aflw/players`. `sortHrefs` is keyed by sort value (`AFLW_PLAYER_SORT_OPTIONS`), built as Classic's `sortHref` builds it. */
export type AflwPlayersDesignProps = WithDesign & {
  rows: AflwPlayerListRow[];
  total: number;
  page: number;
  pageSize: number;
  sort: AflwPlayerSort;
  sortOptions: SelectOption[];
  fields: FilterField[];
  values: FilterValues;
  groups: Record<string, string>;
  described: string[];
  linkParams: PageQueryParams;
  sortHrefs: Record<string, string>;
};

/** `/aflw/players/[slug]`. Classic's section reorder is not offered in a design (P6-I-7). */
export type AflwPlayerDesignProps = WithDesign & {
  player: AflwPlayerProfile;
  seasons: AflwPlayerSeasonRow[];
  matches: { rows: AflwPlayerMatchRow[]; total: number };
  matchFields: FilterField[];
  values: FilterValues;
  page: number;
  /** Classic's `MATCHES_PER_PAGE`. */
  pageSize: number;
  /** The route slug (`aflwPlayerPath(slug)` is its link). */
  slug: string;
  breadcrumbs: Crumb[];
};

/** `/aflw/seasons`. */
export type AflwSeasonsDesignProps = WithDesign & {
  seasons: AflwSeasonSummary[];
  fields: FilterField[];
  values: FilterValues;
  described: string[];
};

/**
 * `/aflw/seasons/[key]`. `matches` is the page's already-filtered result list and `allMatches` the season's full list
 * (Classic's note is "`matches.length` of `allMatches.length` matches"). A 2020-style season has one ladder per
 * conference: `conferences` is the distinct `conference` values in ladder order (the empty string is the single ladder).
 */
export type AflwSeasonDesignProps = WithDesign & {
  season: AflwSeasonSummary;
  ladder: AflwLadderRow[];
  conferences: string[];
  matches: AflwMatchRow[];
  allMatches: AflwMatchRow[];
  leaders: { rows: AflwPlayerListRow[]; total: number };
  /** Classic's `LEADER_LIMIT`. */
  leaderLimit: number;
  matchFields: FilterField[];
  matchValues: FilterValues;
  /** The route key (`aflwSeasonPath(seasonKey)` is its link). */
  seasonKey: string;
  breadcrumbs: Crumb[];
};

/** `/aflw/venues`. */
export type AflwVenuesDesignProps = WithDesign & {
  venues: AflwVenueRow[];
  fields: FilterField[];
  values: FilterValues;
  described: string[];
};

/** `/about`. The text is Classic's, kept verbatim; the trail and its JSON-LD come from `Breadcrumbs`. */
export type AboutDesignProps = WithDesign & {
  breadcrumbs: Crumb[];
};

/** `/privacy`. Static policy text; no data. */
export type PrivacyDesignProps = WithDesign;
