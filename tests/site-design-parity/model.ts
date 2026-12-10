// tests | Shared types for the site design parity suite and its case modules
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import type { PageDesign } from '@/components/site-design/pages/types';
import type { LineageClub } from '@/lib/club-lineage';

/** The five P2 routes; `data-ds-page` on a presentation root carries the same id. */
export type P2RouteId = 'home' | 'player-profile' | 'player-matches' | 'draft-index' | 'draft-year';
/** The ten P3 routes (plan P3 section 10). */
export type P3RouteId =
  | 'seasons-index' | 'season-year' | 'clubs-index' | 'club-hub' | 'club-compare'
  | 'venues-index' | 'venue' | 'coaches-index' | 'coach' | 'coach-compare';
export type RouteId = P2RouteId | P3RouteId;
export const P2_ROUTE_IDS: readonly P2RouteId[] = ['home', 'player-profile', 'player-matches', 'draft-index', 'draft-year'];
export const P3_ROUTE_IDS: readonly P3RouteId[] = [
  'seasons-index', 'season-year', 'clubs-index', 'club-hub', 'club-compare',
  'venues-index', 'venue', 'coaches-index', 'coach', 'coach-compare',
];
export const ROUTE_IDS: readonly RouteId[] = [...P2_ROUTE_IDS, ...P3_ROUTE_IDS];
export const isP3Route = (route: RouteId): route is P3RouteId => (P3_ROUTE_IDS as readonly string[]).includes(route);

/**
 * One statistic cell. `table` is `seasons`, `matches`, `career` or `picks`; `row` is the season, the match id, `career`
 * or the pick id; `col` is the statistic key (`goals`, `behinds`, `kicks`, `handballs`, `disposals`, `marks`,
 * `tackles`, `hitouts`, `careerGameNo`, `bestGoalsGame`, `bestDisposalsGame`, `draftAge`, `careerGames`).
 * `kind` is `null` (not recorded), `zero`, or `value`; nothing else counts (plan 12.1).
 */
export type Cell = { table: string; row: string; col: string; kind: 'null' | 'zero' | 'value'; variant: string };

/** What a render of one page, Classic or design, is reduced to for comparison. */
export type Extraction = {
  h1: string[];
  /** Parsed JSON-LD objects in document order. */
  jsonLd: unknown[];
  /** `h2` texts in document order. */
  headings: string[];
  /** Statistic cells (Brownlow columns excluded). */
  cells: Cell[];
  /** Brownlow text by `table|row` (`seasons|<season>`, `matches|<matchId>`, `career|career`). */
  brownlow: Record<string, string>;
  /** `table|row` keys of Brownlow cells carrying `data-not-recorded` (must be empty everywhere). */
  brownlowMarked: string[];
  /** The `data-ds-page` ids of the presentation roots (empty for Classic). */
  pageIds: string[];
  /** The `data-ds-page` ids whose root also carries `data-ds-shell-trail` (Club Archive, six P3 roots). */
  shellTrail: string[];
  /** Row keys in render order per `<variant>|<table>` (Classic: variant ''); P3 compares these (copy-then-sort rule). */
  order: Record<string, string[]>;
  /** Letter-initial `id` attributes (in-page anchors); React-generated ids are excluded. */
  anchors: string[];
  /** Classic only: the `.notice`, `.empty` and declared-note texts a design must show verbatim. */
  notices: string[];
  /** Classic only: names in render order per text-list table (no hooks; checked by name order). */
  textLists: Record<string, { panel: string; names: string[] }>;
  /** The `meta[name=robots]` contents (busy compare state). */
  robots: string[];
};

/** A fixture: complete mock state for one route, the call the page receives, and the facts Classic must reproduce. */
export type Fixture = {
  route: RouteId;
  key: string;
  note: string;
  /** Writes every field of the mock state; called before each render. */
  apply: () => void;
  /** Props for the page's default export. */
  props: () => unknown;
  /** Classic rows with no id in their markup (draft picks) are keyed by position through this list. */
  rowKeys?: () => string[];
  /** The fixture's known null and zero cells as `table|row|col`, derived from the fixture rows. */
  expected: { nulls: string[]; zeros: string[] };
  /** Expected Classic Brownlow text by `table|row`. */
  brownlowText: Record<string, string>;
  /** `h2` texts the Classic render must contain (proves the conditional sections are filled). */
  headings: string[];
  /** P3: the Classic row order per table id where it differs from the fixture's raw order (proves the order is read, not assumed). */
  expectedOrder?: Record<string, string[]>;
  /** P3: Classic anchors the render must contain. */
  anchors?: string[];
  /** P3: notice, empty-block or note texts the Classic render must contain (proves the conditional block is filled). */
  notices?: string[];
  /** P3 club hub: the rows the lineage and era assertions read. */
  club?: ClubFacts;
  /** P3: the only statistic is a COUNT column typed `number` (never null), so no null cell can exist; the self-test then asks for a zero only. */
  countsOnly?: true;
};

/** The club hub facts the lineage-strip and era-grouping helpers compare a design with. */
export type ClubFacts = {
  clubId: number;
  clubs: LineageClub[];
  lineage: { slug: string }[];
  relations: { slug: string | null }[];
  seasons: { season: number; identitySlug: string }[];
  premierships: { year: number }[];
  clubRecordName: string;
};

/**
 * What an S2 worker declares for a route once its presentation replaces the stub. While a route is `'todo'`,
 * the parity file registers `it.todo` for it (S1 must be green); once it is an object, every fixture of the route is
 * compared against Classic.
 */
export type RouteCases =
  | 'todo'
  | {
    /** Classic `h2` headings this design deliberately does not show (declared, never silent). */
    omittedHeadings?: string[];
    /** Classic `h2` heading to the text the design shows instead. */
    renamedHeadings?: Record<string, string>;
    /** `data-ds-variant` values the design renders (Club Archive: `['table', 'cards']`); each must equal Classic. */
    variants?: string[];
    /** P3: Classic spec tables the design renders without hooks (declared, never silent); its cells are out of the glyph key. */
    unhookedTables?: string[];
  };

/** The per-design case module (`tests/site-design-parity/<design>.ts`), imported by `tests/site-design-parity.test.ts`. */
export type DesignCases = { design: PageDesign; routes: Record<RouteId, RouteCases> };
