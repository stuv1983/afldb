// components | Stats Desk coaches index presentation: every coach, A to Z
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import type { CoachesIndexDesignProps } from '@/components/site-design/pages/types';
import {
  SdSection,
  SdTable,
  sdStat,
  sdText,
  sortedBy,
  type SdColumn,
} from '@/components/site-design/stats-desk/pages/sd-p3-parts';
import type { CoachIndexRow } from '@/db/queries/coaches';
import { coachIndexSummary } from '@/lib/coach-index';
import { coachProfilePath, formatNumber, formatSpan } from '@/lib/format';
import { coachSlug } from '@/lib/slugs';

/** Every coach links to the COACH page, player-linked or not (AFLDB-ISSUE-170 Stage 1E). */
const COLUMNS: SdColumn<CoachIndexRow>[] = [
  sdText('name', 'Name', (c: CoachIndexRow) => (
    <Link href={coachProfilePath({ slug: coachSlug(c.displayName), coachId: c.id })}>{c.displayName}</Link>
  ), { rowHeader: true }),
  sdText('seasons', 'Seasons', (c: CoachIndexRow) => formatSpan(c.firstSeason, c.lastSeason)),
  sdStat('games', 'Games coached', 'Games', (c: CoachIndexRow) => c.games),
];

/**
 * `/coaches` in Stats Desk (AFLDB-ISSUE-388 P3): the `h1`, the count and records link, and one table in Classic's
 * default order (name, A to Z, on a copy). Each row is keyed by the coach id. Classic emits no breadcrumb here.
 */
export function StatsDeskCoachesIndex({ coaches }: CoachesIndexDesignProps) {
  return (
    <div className="ds-page" data-ds-page="coaches-index">
      <header className="ds-page-head">
        <div className="ds-page-title">
          <h1>Coaches</h1>
          <p className="ds-subline">{coachIndexSummary(coaches)}</p>
          <p className="ds-links">
            See also: <Link href="/records/coaches">Games and win-percentage leaderboards →</Link>
          </p>
        </div>
      </header>

      <SdSection id="coaches" title="Coaches" note={`${formatNumber(coaches.length)} found`}>
        <SdTable
          tableName="coaches"
          columns={COLUMNS}
          rows={sortedBy(coaches, (c) => c.displayName, 'text', 'asc')}
          rowKey={(c) => c.id}
          ariaLabel="Coaches"
        />
      </SdSection>
    </div>
  );
}
