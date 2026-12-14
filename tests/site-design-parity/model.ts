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
/** The fourteen P4 routes (plan P4 section 0; the documented page id is the route id). */
export type P4RouteId =
  | 'records-index' | 'record-category' | 'records-after-siren' | 'records-coaches' | 'records-family'
  | 'records-father-son' | 'records-first-kick-goal' | 'awards-index' | 'award' | 'award-season'
  | 'brownlow-index' | 'brownlow-year' | 'hall-of-fame' | 'honour-team';
/** The eight rendered P5 routes (plan P5 section 2; the page root id is the route id; `/advanced-search` renders nothing). */
export type P5RouteId =
  | 'search' | 'search-qualifying-matches' | 'match-search' | 'players-index' | 'players-compare'
  | 'match' | 'venue-matches' | 'grid-solver';
/** The twelve P6 routes (plan P6 section 1; the page root id is the route id; AFLW routes carry the `aflw-` prefix). */
export type P6RouteId =
  | 'aflw-home' | 'aflw-clubs' | 'aflw-club' | 'aflw-match-search' | 'aflw-match' | 'aflw-players'
  | 'aflw-player' | 'aflw-seasons' | 'aflw-season' | 'aflw-venues' | 'about' | 'privacy';
export type RouteId = P2RouteId | P3RouteId | P4RouteId | P5RouteId | P6RouteId;
export const P2_ROUTE_IDS: readonly P2RouteId[] = ['home', 'player-profile', 'player-matches', 'draft-index', 'draft-year'];
export const P3_ROUTE_IDS: readonly P3RouteId[] = [
  'seasons-index', 'season-year', 'clubs-index', 'club-hub', 'club-compare',
  'venues-index', 'venue', 'coaches-index', 'coach', 'coach-compare',
];
export const P4_ROUTE_IDS: readonly P4RouteId[] = [
  'records-index', 'record-category', 'records-after-siren', 'records-coaches', 'records-family',
  'records-father-son', 'records-first-kick-goal', 'awards-index', 'award', 'award-season',
  'brownlow-index', 'brownlow-year', 'hall-of-fame', 'honour-team',
];
export const P5_ROUTE_IDS: readonly P5RouteId[] = [
  'search', 'search-qualifying-matches', 'match-search', 'players-index', 'players-compare', 'match', 'venue-matches', 'grid-solver',
];
export const P6_ROUTE_IDS: readonly P6RouteId[] = [
  'aflw-home', 'aflw-clubs', 'aflw-club', 'aflw-match-search', 'aflw-match', 'aflw-players',
  'aflw-player', 'aflw-seasons', 'aflw-season', 'aflw-venues', 'about', 'privacy',
];
export const ROUTE_IDS: readonly RouteId[] = [...P2_ROUTE_IDS, ...P3_ROUTE_IDS, ...P4_ROUTE_IDS, ...P5_ROUTE_IDS, ...P6_ROUTE_IDS];
export const isP3Route = (route: RouteId): route is P3RouteId => (P3_ROUTE_IDS as readonly string[]).includes(route);
export const isP4Route = (route: RouteId): route is P4RouteId => (P4_ROUTE_IDS as readonly string[]).includes(route);
export const isP5Route = (route: RouteId): route is P5RouteId => (P5_ROUTE_IDS as readonly string[]).includes(route);
export const isP6Route = (route: RouteId): route is P6RouteId => (P6_ROUTE_IDS as readonly string[]).includes(route);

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
  /** P4 only: text cells, row links and card segments (Classic through the spec, a design through its hooks). */
  p4?: P4Read;
  /** P6 Classic only: the S1b kind classification of what Classic printed (`documentation/plans/PLAN-issue388-p6-parity.md`). */
  p6?: P6Read;
};

/**
 * What the P6 Classic reader adds (keys are `table|row|col`, as in `P4Read.texts`). `absent` holds Classic's text cells whose
 * text is a literal dash, `––`, empty, or a declared absence sentence; `signed` the text cells whose figure is negative;
 * `columns` the header column keys each spec table printed (so an omitted column is provable); `texts` of `table|row|col`
 * itself stay in `p4.texts`.
 */
export type P6Read = {
  absent: Record<string, string>;
  signed: Record<string, string>;
  columns: Record<string, string[]>;
  /** Season labels printed in the render (read from `season_key`-keyed rows and links). */
  seasonLabels: string[];
};

/** What a P4 render adds to an extraction. Keys are `table|row|col` for cells and `table|row` for rows. */
export type P4Read = {
  /** Text-kind cell text, cleaned. */
  texts: Record<string, string>;
  /** Classic only: the `texts` keys compared by containment (a list-like cell), the rest by whitespace-free equality. */
  contains: string[];
  /** Text- or brownlow-kind cells that carry `data-not-recorded` (none may). */
  textMarked: string[];
  /** The `href` of every link in a row, sorted and unique. */
  links: Record<string, string[]>;
  /** Card rows: the title and meta segments Classic prints (Classic) or the whole row's visible text, whitespace removed (design). */
  segments: Record<string, string[]>;
};

/** P4 facts a fixture declares beyond the shared ones (spot checks read back from Classic, never assumed). */
export type P4Expect = {
  /** Record boards: the ranked value column is `brownlow` (career Brownlow votes) or a `stat`. */
  valueKind?: 'stat' | 'brownlow';
  /** Positional row keys (Classic display order) for tables whose row id is not in the markup. */
  rowIds?: Record<string, string[]>;
  /** The number of JSON-LD objects Classic emits. */
  jsonLd: number;
  /** Exact Classic text of listed text-kind cells (`table|row|col`). */
  texts?: Record<string, string>;
  /** Exact Classic links of listed rows (`table|row`). */
  links?: Record<string, string[]>;
  /** Exact Classic segments of listed card, group or subtitle rows (`table|row`). */
  segments?: Record<string, string[]>;
  /** The page prints no "AFLDB Round" string (after-the-siren, record boards, nominations). */
  noAflDbRound?: true;
};

/**
 * P5 facts a fixture declares beyond `p4` (which P5 fixtures reuse for `jsonLd`, `rowIds`, `texts`, `links`, `segments`).
 * Every text below is read back from Classic by the Classic self-test, so a design is compared with something known.
 */
export type P5Expect = {
  /** Visible page texts (whitespace removed when compared) a design must print as Classic does. */
  shows?: string[];
  /** Visible page texts that must be absent ("Too many searches" outside the rate-limited fixture). */
  absent?: string[];
  /** Anchors Classic does not carry (its section ids are storage keys, not DOM ids) that P5-I-8 requires a design to add. */
  designAnchors?: string[];
  /** The headline of the NL answer section a design must reproduce byte for byte (after the clientRef rule). */
  nlHeadline?: string;
  /** Hrefs whose link carries `aria-current` (basis and relationship strips). */
  current?: string[];
  /** The page has a form whose named controls a design keeps (name, type, hidden value, selected options). */
  form?: boolean;
};

/**
 * P6 facts a fixture declares beyond `p4` (which P6 fixtures reuse for `jsonLd`, `rowIds`, `texts`, `links`, `segments`).
 * Each is read back from Classic by the Classic self-test, so a design is compared with something known. The kinds are the
 * S1b classification of AFLW values (`not-recorded`, `absent`, `aflw-zero`, `signed`, `omitted`).
 */
export type P6Expect = {
  /** `not-recorded`: `table|row|col` of cells Classic marks `.not-recorded` (a design cell carries `data-not-recorded`). */
  notRecorded?: string[];
  /** `absent`: exact Classic text of cells printing a dash, `––`, nothing, or an absence sentence (no `data-not-recorded`). */
  absent?: Record<string, string>;
  /** `aflw-zero`: `table|row|col` of statistic cells Classic prints `0` for (zero stays zero). */
  zeros?: string[];
  /** `signed`: exact Classic text of cells printing a negative figure (the minus is kept). */
  signed?: Record<string, string>;
  /** `omitted`: `table|col` a spec table does NOT print in this fixture (the scorer column after 2021). */
  omitted?: string[];
  /** Season labels (from `season_key`) the render must print. */
  seasonLabels?: string[];
  /** Class-less verbatim texts (captions, notices, empty states, subtitle segments) the Classic render must contain. */
  notes?: string[];
  /** Anchors a design adds that Classic's DOM does not carry (ReorderableSections ids on the four detail pages). */
  designAnchors?: string[];
  /** Hrefs whose link carries `aria-current` (the `/aflw/players` sort nav). */
  current?: string[];
  /** The page has a filter form whose named controls a design keeps. */
  form?: boolean;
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
  /** P4: the extra facts the P4 harness checks (P5 reuses this field). */
  p4?: P4Expect;
  /** P5: the extra facts only the P5 harness checks. */
  p5?: P5Expect;
  /** P6: the extra facts only the P6 harness checks. */
  p6?: P6Expect;
  /** The Classic render's `h1` count when it is not one (the qualifying-matches empty state has none). */
  h1Count?: number;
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
