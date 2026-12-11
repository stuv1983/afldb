// components | club-archive FirstKickGoal presentation: the first-kick-goal register
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import { Breadcrumbs } from '@/components/Breadcrumbs';
import { FilterErrors } from '@/components/FilterErrors';
import { FkgClubTable, FkgDecadeTable, FkgOverview, FkgPlayersTable } from '@/components/site-design/club-archive/pages/fkg-parts';
import { CaSection } from '@/components/site-design/club-archive/pages/parts';
import { CaPageHead } from '@/components/site-design/club-archive/pages/p3-parts';
import { Prose } from '@/components/site-design/club-archive/pages/p4-parts';
import type { FirstKickGoalDesignProps } from '@/components/site-design/pages/types-p4';
import { TableFilters } from '@/components/TableFilters';
import { clubPath, formatNumber } from '@/lib/format';

/**
 * `/records/first-kick-goal` in Club Archive (AFLDB-ISSUE-388 P4): Classic's trail, `h1` and definition; the summary
 * figures with the earliest and most recent tiles; then the register of every recognised player (under Classic's
 * anchor `players`, which the page's own `TableFilters` submits to), the by-club and by-decade tables (anchors
 * `by-club`, `by-decade`) and "About this record". Round cells (list rows and both tiles) are `RoundLabel`, so the
 * source's label, its match link and the "(AFLDB Round N)" aside equal Classic's per row (E4). An unmatched
 * player carries `UnmatchedPlayer` (nothing on the server for a non-admin), as Classic does.
 *
 * Declared differences: the reorderable sections are fixed in Classic's default order (players, by club, by decade);
 * the collapsible headers are catalogue section heads; the two tiles sit under the figures rather than among them.
 */
export function ClubArchiveFirstKickGoal({
  title,
  definition,
  summary,
  highlights,
  rows,
  byClub,
  byDecade,
  without,
  provenance,
  fields,
  values,
  errors,
  breadcrumbs,
}: FirstKickGoalDesignProps) {
  return (
    <div className="ds-page" data-ds-page="records-first-kick-goal">
      <div className="ds-ca-crumbs">
        <Breadcrumbs items={breadcrumbs} />
      </div>
      <CaPageHead kicker="Records · First kick" title={title} lede={definition} />

      <FkgOverview summary={summary} highlights={highlights} />

      <CaSection id="players" title="Every recognised player" note={`${formatNumber(rows.length)} shown`}>
        <div className="ds-ca-filters">
          <TableFilters action="/records/first-kick-goal" anchor="players" fields={fields} values={values} />
        </div>
        <FilterErrors errors={errors} />
        <FkgPlayersTable rows={rows} />
      </CaSection>

      <CaSection id="by-club" title="By club" note="Counted by lineage, so Footscray rows count toward the Western Bulldogs">
        <FkgClubTable rows={byClub} />
        {without.length > 0 && (
          <Prose muted>
            No recorded instance for{' '}
            {without.map((c, i) => (
              <span key={c.slug}>
                <Link href={clubPath(c.slug)}>{c.name}</Link>
                {i < without.length - 1 ? ', ' : ''}
              </span>
            ))}
            .
          </Prose>
        )}
      </CaSection>

      <CaSection id="by-decade" title="By decade">
        <FkgDecadeTable rows={byDecade} />
      </CaSection>

      <CaSection id="about" title="About this record">
        <Prose>
          AFLDB stores no play-by-play data, so the claim itself — that a player&rsquo;s
          first kick was a goal — cannot be recomputed from match statistics. It is
          recorded here as a cited fact.
          {' '}
          {formatNumber(summary.linked)} of {formatNumber(summary.total)} rows are matched
          to an AFLDB player, and {formatNumber(summary.matchesResolved)} are linked to the
          match itself; the rest are kept with the source&rsquo;s own spelling rather than
          guessed at.
        </Prose>
        {provenance && (
          <Prose muted>
            Source:{' '}
            {provenance.url
              ? <a href={provenance.url} rel="nofollow noopener noreferrer" target="_blank">{provenance.name}</a>
              : provenance.name}
            .
          </Prose>
        )}
      </CaSection>
    </div>
  );
}
