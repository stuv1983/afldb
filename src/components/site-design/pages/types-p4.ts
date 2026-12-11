// components | Shared prop types for the P4 site design page presentations
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import type { Crumb } from '@/components/Breadcrumbs';
import type { AfterSirenRecordRow } from '@/db/queries/after-siren';
import type {
  AwardSummary,
  AwardWinnerRow,
  getAwardLeaders,
  getAwardSeason,
  getNominationSeasons,
  getNominationsByClub,
  getNominationsBySeason,
  HallOfFameRow,
  HonourTeamMemberRow,
  listHonourTeams,
} from '@/db/queries/awards';
import type {
  BrownlowLeaderRow,
  BrownlowSeasonCountRow,
  BrownlowWinnerRow,
  MultipleBrownlowWinnerRow,
} from '@/db/queries/brownlow';
import type { CoachRecordRow } from '@/db/queries/coaches';
import type {
  FamilyRecordRow,
  FatherSonRecordRow,
  getFamilyRecordsSummary,
  getFatherSonSummary,
} from '@/db/queries/family-records';
import type {
  getClubsWithoutFirstKickGoal,
  getFirstKickGoalByClub,
  getFirstKickGoalByDecade,
  getFirstKickGoalHighlights,
  getFirstKickGoalProvenance,
  getFirstKickGoalSummary,
  FirstKickGoalRow,
} from '@/db/queries/player-achievements';
import type { CareerRecordRow, MatchRecordRow, RecordCategory, SeasonRecordRow } from '@/db/queries/records';
import type { PageDesign, PageQueryParams } from '@/components/site-design/pages/types';
import type { FilterField, FilterValues } from '@/search/table-filters';

/**
 * Prop contracts for the P4 page presentations (AFLDB-ISSUE-388 P4, plan sections 2 and 15).
 *
 * The same rules as `types.ts`: each type is the page's ALREADY-LOADED data and ALREADY-DERIVED values and nothing
 * else. A presentation runs no query and reads no cookie, header, Draft Mode or request parameter; where a route
 * filters, the page hands over the parsed filter fields, values, described filters, carried hidden values and errors,
 * and the design reuses `TableFilters` and `FilterErrors` unchanged (P4-I-3). `design` is never `classic`.
 *
 * Values Classic computes (`shownStats`, `showVotes`, `hasRows`, the filtered winner list) arrive as props and are
 * never recomputed in a design. Where Classic emits JSON-LD under a condition, the condition's inputs arrive
 * (`described`, `careerRows`) with the object built by the page, so a design keeps the same condition (R9-388-06).
 */

type WithDesign = { design: PageDesign };

/** `/records`: the category cards. The hand-listed boards after them are Classic's literal text. */
export type RecordsIndexDesignProps = WithDesign & {
  /** `Object.values(RECORD_CATEGORIES)`, in the catalogue's order. */
  categories: RecordCategory[];
  /** `settings.pageIntros.records`; render only when non-empty. */
  intro: string;
};

/** `/records/[category]`. */
export type RecordCategoryDesignProps = WithDesign & {
  category: RecordCategory;
  careerRows: CareerRecordRow[];
  matchRows: MatchRecordRow[];
  seasonRows: SeasonRecordRow[];
  /** Filter fields, parsed values and described filters, as the page built them. */
  fields: FilterField[];
  values: FilterValues;
  described: string[];
  errors: string[];
  /** The page's `careerRows.length + matchRows.length + seasonRows.length > 0`. */
  hasRows: boolean;
  /** The largest value on screen, the bar scale Classic draws against. */
  scaleTo: number;
  /** The `ItemList` object, emitted only when `described.length === 0 && careerRows.length > 0` (R9-388-06). */
  itemList: object;
  breadcrumbs: Crumb[];
};

/** `/records/after-the-siren`. */
export type AfterSirenDesignProps = WithDesign & {
  title: string;
  definition: string;
  /** Top 50 by attempts, as the page sorted and sliced them. */
  byAttempts: AfterSirenRecordRow[];
  /** Top 50 by goals (rows with a goal only). */
  byGoals: AfterSirenRecordRow[];
  breadcrumbs: Crumb[];
};

/** `/records/coaches`. */
export type CoachRecordsDesignProps = WithDesign & {
  title: string;
  definition: string;
  /** The page's win-percentage minimum. */
  minGames: number;
  byGames: CoachRecordRow[];
  byWinPct: CoachRecordRow[];
  breadcrumbs: Crumb[];
};

/** `/records/family`. */
export type FamilyRecordsDesignProps = WithDesign & {
  title: string;
  definition: string;
  rows: FamilyRecordRow[];
  summary: Awaited<ReturnType<typeof getFamilyRecordsSummary>>;
  breadcrumbs: Crumb[];
};

/** `/records/father-son`. */
export type FatherSonDesignProps = WithDesign & {
  title: string;
  definition: string;
  rows: FatherSonRecordRow[];
  summary: Awaited<ReturnType<typeof getFatherSonSummary>>;
  breadcrumbs: Crumb[];
};

/** `/records/first-kick-goal`. */
export type FirstKickGoalDesignProps = WithDesign & {
  title: string;
  definition: string;
  summary: Awaited<ReturnType<typeof getFirstKickGoalSummary>>;
  highlights: Awaited<ReturnType<typeof getFirstKickGoalHighlights>>;
  rows: FirstKickGoalRow[];
  byClub: Awaited<ReturnType<typeof getFirstKickGoalByClub>>[number][];
  byDecade: Awaited<ReturnType<typeof getFirstKickGoalByDecade>>[number][];
  /** Clubs with no recorded instance. */
  without: Awaited<ReturnType<typeof getClubsWithoutFirstKickGoal>>[number][];
  provenance: Awaited<ReturnType<typeof getFirstKickGoalProvenance>>;
  fields: FilterField[];
  values: FilterValues;
  errors: string[];
  breadcrumbs: Crumb[];
};

/** `/awards`. `byCategory` is as grouped by the page, before Classic's representative-team ordering. */
export type AwardsIndexDesignProps = WithDesign & {
  awards: AwardSummary[];
  byCategory: Map<string, AwardSummary[]>;
  /** The page's `CATEGORY_HEADINGS` and `CATEGORY_ORDER`. */
  categoryHeadings: Record<string, { title: string; note: string }>;
  categoryOrder: string[];
  totalWinners: number;
  honourTeams: Awaited<ReturnType<typeof listHonourTeams>>[number][];
  /** The 22 Under 22 award, or null; Classic shows its tables only with at least one winner. */
  under22Award: AwardSummary | null;
  /** The page holds these in a plain array, so the element type is named rather than the query's row list. */
  under22Leaders: Awaited<ReturnType<typeof getAwardLeaders>>[number][];
  under22Winners: AwardWinnerRow[];
};

/** `/awards/[slug]`. */
export type AwardDesignProps = WithDesign & {
  award: AwardSummary;
  winners: AwardWinnerRow[];
  leaders: Awaited<ReturnType<typeof getAwardLeaders>>[number][];
  nominationSeasons: Awaited<ReturnType<typeof getNominationSeasons>>[number][];
  nominationClubs: Awaited<ReturnType<typeof getNominationsByClub>>[number][];
  /** Newest first; empty unless the award is a representative team. */
  seasonsOfTeam: number[];
  /** Winners whose link status is not linked. */
  unlinked: number;
  isRisingStar: boolean;
  isTeam: boolean;
  /** The page's own `winners.some((w) => w.votes !== null)`, never recomputed. */
  showVotes: boolean;
  /** The winner filter's fields, parsed values and errors. */
  winnerFields: FilterField[];
  winnerValues: FilterValues;
  errors: string[];
  /** The winners after the page applied the filter, in Classic's order. */
  filteredWinners: AwardWinnerRow[];
  breadcrumbs: Crumb[];
};

/** `/awards/[slug]/[season]`. */
export type AwardSeasonDesignProps = WithDesign & {
  award: AwardSummary;
  year: number;
  members: Awaited<ReturnType<typeof getAwardSeason>>;
  nominations: Awaited<ReturnType<typeof getNominationsBySeason>>;
  /** The nomination statistic columns the page chose to show, in reading order (never recomputed). */
  shownStats: { key: string; label: string }[];
  /** The previous (older) and next (newer) season of this award, or null. */
  older: number | null;
  newer: number | null;
  breadcrumbs: Crumb[];
};

/** `/brownlow`: two independent filter forms, each carrying the other's applied values. */
export type BrownlowIndexDesignProps = WithDesign & {
  /** `settings.pageIntros.brownlow`; render only when non-empty. */
  intro: string;
  leaders: { rows: BrownlowLeaderRow[]; total: number };
  /** The page's `LEADER_LIMIT`. */
  leaderLimit: number;
  winners: BrownlowWinnerRow[];
  multipleWinners: MultipleBrownlowWinnerRow[];
  /** Distinct seasons among `winners`. */
  seasonCount: number;
  leaderFields: FilterField[];
  leaderValues: FilterValues;
  /** The leader panel's applied values, carried as hidden inputs by the winners form. */
  leaderCarried: PageQueryParams;
  leadersDescribed: string[];
  winnerFields: FilterField[];
  winnerValues: FilterValues;
  /** The winners panel's applied values, carried as hidden inputs by the leaders form. */
  winnerCarried: PageQueryParams;
  winnersDescribed: string[];
  /** Both panels' errors, leaders' parse errors after the winners'. */
  errors: string[];
};

/** `/brownlow/[year]`. */
export type BrownlowYearDesignProps = WithDesign & {
  year: number;
  rows: BrownlowSeasonCountRow[];
  /** The rows flagged as winners; more than one for a shared count. */
  winners: BrownlowSeasonCountRow[];
  /** The `ItemList` object Classic always emits for this page. */
  itemList: object;
  breadcrumbs: Crumb[];
};

/** `/hall-of-fame`. */
export type HallOfFameDesignProps = WithDesign & {
  inductees: HallOfFameRow[];
  /** Unsorted; Classic orders a copy by legend year. */
  legends: HallOfFameRow[];
  /** Inductees with an AFLDB player or an AFLW player. */
  linked: HallOfFameRow[];
  /** Newest induction first, then name. */
  byYear: HallOfFameRow[];
  /** The page's category label map. */
  categoryLabels: Record<string, string>;
  fields: FilterField[];
  values: FilterValues;
  described: string[];
  errors: string[];
  breadcrumbs: Crumb[];
};

/** `/honour-teams/[slug]`. */
export type HonourTeamDesignProps = WithDesign & {
  teamName: string;
  members: HonourTeamMemberRow[];
  /** Members whose link status is not linked. */
  unlinked: number;
  breadcrumbs: Crumb[];
};
