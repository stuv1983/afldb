// lib | Shared empty state copy for the Hall of Fame
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.

/**
 * ISSUE-403 (Hall of Fame): when the filtered register is empty, Classic and the three designs say so with one
 * message in place of two heading-only tables. One definition, so the four renderings cannot drift.
 *
 * `hasFilters` is whether any filter is described in the page subtitle. Without one the register itself holds no
 * active inductee, so there is nothing to clear and no clear-filters link is offered.
 */
export const HALL_OF_FAME_PATH = '/hall-of-fame';

export type HallOfFameEmptyCopy = {
  title: string;
  hint: string;
  /** The link text and target; `null` when no filter is applied. */
  clear: { label: string; href: string } | null;
};

export function hallOfFameEmptyCopy(hasFilters: boolean): HallOfFameEmptyCopy {
  return hasFilters
    ? {
      title: 'No inductees match these filters',
      hint: 'Try a different name or category, or widen the induction years.',
      clear: { label: 'Clear all filters', href: HALL_OF_FAME_PATH },
    }
    : {
      title: 'No inductees are listed',
      hint: 'The Hall of Fame register holds no active inductee.',
      clear: null,
    };
}
