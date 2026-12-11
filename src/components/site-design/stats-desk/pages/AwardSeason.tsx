// components | Stats Desk award season presentation: one season's winner or team and its nominations
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import { Breadcrumbs } from '@/components/Breadcrumbs';
import type { AwardSeasonDesignProps } from '@/components/site-design/pages/types-p4';
import { SdSection } from '@/components/site-design/stats-desk/pages/sd-p3-parts';
import { MembersTable, NominationsTable } from '@/components/site-design/stats-desk/pages/sd-p4-awards';
import { SdHead } from '@/components/site-design/stats-desk/pages/sd-p4-parts';
import { awardPath, awardSeasonPath, seasonPath } from '@/lib/format';

/**
 * `/awards/[slug]/[season]` in Stats Desk (AFLDB-ISSUE-388 P4): the head linking the season, the older / all seasons /
 * newer pager (each end absent at the edge of the range), the winner or the team, and the Rising Star's round-by-round
 * nominations. Nomination statistic columns are only those the page chose to show; a nominee with no figure shows `n/r`,
 * never zero, and a nomination keeps Classic's round text with no AFLDB Round aside. Rows keep Classic's order (members
 * as queried, nominations by round with a null round last, on a copy).
 */
export function StatsDeskAwardSeason({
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
      <div className="ds-crumbs">
        <Breadcrumbs items={breadcrumbs} />
      </div>
      <SdHead title={`${year} ${award.name}`} subline={<Link href={seasonPath(year)}>The {year} season</Link>} />

      <div data-ds-table="pager">
        <nav className="ds-p4-pager" aria-label="Seasons" data-ds-row="seasons">
          {older ? <Link href={awardSeasonPath(award.slug, older)}>← {older}</Link> : <span className="ds-muted">←</span>}
          <Link href={awardPath(award.slug)}>All seasons</Link>
          {newer ? <Link href={awardSeasonPath(award.slug, newer)}>{newer} →</Link> : <span className="ds-muted">→</span>}
        </nav>
      </div>

      <div className="ds-board">
        {members.length > 0 && (
          <SdSection title={memberLabel}>
            <MembersTable rows={members} />
          </SdSection>
        )}

        {nominations.length > 0 && (
          <SdSection
            title="Round-by-round nominations"
            intro="The nominee’s figures are from the match that earned the nomination. n/r means the statistic was not collected that season, not that none was recorded."
          >
            <NominationsTable rows={nominations} shownStats={shownStats} />
          </SdSection>
        )}
      </div>
    </div>
  );
}
