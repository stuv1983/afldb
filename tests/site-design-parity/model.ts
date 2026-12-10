// tests | Shared types for the site design parity suite and its case modules
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import type { PageDesign } from '@/components/site-design/pages/types';

/** The five P2 routes; `data-ds-page` on a presentation root carries the same id. */
export type RouteId = 'home' | 'player-profile' | 'player-matches' | 'draft-index' | 'draft-year';
export const ROUTE_IDS: readonly RouteId[] = ['home', 'player-profile', 'player-matches', 'draft-index', 'draft-year'];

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
  };

/** The per-design case module (`tests/site-design-parity/<design>.ts`), imported by `tests/site-design-parity.test.ts`. */
export type DesignCases = { design: PageDesign; routes: Record<RouteId, RouteCases> };
