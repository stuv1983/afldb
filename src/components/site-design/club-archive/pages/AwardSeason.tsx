// components | club-archive AwardSeason presentation: one season of an award
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import { Breadcrumbs } from '@/components/Breadcrumbs';
import { MembersTable, NominationsTable, SeasonPager } from '@/components/site-design/club-archive/pages/award-tables';
import { CaSection } from '@/components/site-design/club-archive/pages/parts';
import { CaPageHead } from '@/components/site-design/club-archive/pages/p3-parts';
import type { AwardSeasonDesignProps } from '@/components/site-design/pages/types-p4';
import { seasonPath } from '@/lib/format';

/**
 * `/awards/[slug]/[season]` in Club Archive (AFLDB-ISSUE-388 P4): Classic's trail, `h1` (`<year> <award>`), the season
 * link, the older / index / newer pager (each absent at the end of the range, shown as the bare arrow as Classic does),
 * then the winner or team table and the round-by-round nominations in Classic's default order. A nominee's
 * statistics are `StatValue` cells, so a null stat line is "not rec." across the shown columns and a recorded 0
 * stays 0. The nomination note names the design's glyph, never a dash. A round is Classic's number or its dash and
 * no "AFLDB Round" aside appears here.
 *
 * Declared differences: reorderable sections are fixed in Classic's default order; collapsible headers are
 * catalogue section heads; the captain and vice-captain marks and the nomination result are their own columns.
 */
export function ClubArchiveAwardSeason({
  award,
  year,
  members,
  nominations,
  shownStats,
  older,
  newer,
  breadcrumbs,
}: AwardSeasonDesignProps) {
  const memberLabel = award.category === 'honour_team' ? 'The team' : 'Winner';
  return (
    <div className="ds-page" data-ds-page="award-season">
      <div className="ds-ca-crumbs">
        <Breadcrumbs items={breadcrumbs} />
      </div>
      <CaPageHead
        kicker={`Awards · ${award.name} · Season record`}
        title={`${year} ${award.name}`}
        lede={<Link href={seasonPath(year)}>The {year} season</Link>}
      />

      <SeasonPager award={award.slug} older={older} newer={newer} />

      {members.length > 0 && (
        <CaSection id="members" title={memberLabel}>
          <MembersTable members={members} />
        </CaSection>
      )}

      {nominations.length > 0 && (
        <CaSection id="round-by-round-nominations" title="Round-by-round nominations">
          <p className="ds-ca-lede-small">
            The nominee’s figures are from the match that earned the nomination. A “not rec.”
            means the statistic was not collected that season, not that none was recorded.
          </p>
          <NominationsTable nominations={nominations} shownStats={shownStats} />
        </CaSection>
      )}
    </div>
  );
}
