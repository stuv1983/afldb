/** Existing availability/publication decisions, independent of football completion.
 * Column expressions are internal SQL only; never accept request text here.
 * Kept in parity with tools/migration/brownlow_readiness.py.
 */
export function brownlowAcceptedSql(season: string): string {
  return `(
    NOT EXISTS (SELECT 1 FROM stat_availability av
      WHERE av.stat_key = 'brownlow_season_total' AND av.season = ${season}
        AND av.coverage = 'not_applicable')
    AND (EXISTS (SELECT 1 FROM stat_availability av
      WHERE av.stat_key = 'brownlow_season_total' AND av.season = ${season}
        AND av.coverage = 'complete')
      OR EXISTS (SELECT 1 FROM brownlow_season_authority ba
        WHERE ba.season = ${season} AND ba.published_revision IS NOT NULL))
  )`;
}

export function brownlowStatusSql(season: string): string {
  return `CASE
    WHEN EXISTS (SELECT 1 FROM stat_availability av
      WHERE av.stat_key = 'brownlow_season_total' AND av.season = ${season}
        AND av.coverage = 'not_applicable') THEN 'not_applicable'
    WHEN ${brownlowAcceptedSql(season)}
      AND EXISTS (SELECT 1 FROM brownlow_season_votes bv WHERE bv.season = ${season})
      THEN 'complete'
    ELSE 'pending'
  END`;
}

/** Public/derived projections only. Raw reconciliation/admin evidence is retained.
 *
 * The acceptance decision depends on the season alone, so it is evaluated once per SEASON and applied as a
 * semi-join, never once per vote row. `brownlow_season_votes.season` is `NOT NULL REFERENCES seasons(year)`, so
 * the rows are exactly those whose season is accepted. AFLDB-ISSUE-422: the per-row form
 * (`WHERE brownlowAcceptedSql('brownlow_season_votes.season')`) made the planner cost the correlated OR-EXISTS over
 * every one of the ~16,000 vote rows (estimate ~134,000, against the default `jit_above_cost` of 100,000), so every
 * statement over it JIT-compiled about 90 functions and ran a nested-loop anti join: on streamanator one
 * `getClubBrownlowHistory` statement took ~196 ms this way and ~38 ms in this form, with identical rows. Do not
 * "simplify" it back; `tests/integration/club-comparison.test.ts` pins the plan cost below the JIT threshold. */
export function acceptedBrownlowRowsSql(): string {
  return `(SELECT * FROM brownlow_season_votes WHERE brownlow_season_votes.season IN (
    SELECT accepted_season.year FROM seasons accepted_season WHERE ${brownlowAcceptedSql('accepted_season.year')}))`;
}
