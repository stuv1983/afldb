// components | Footy Record coaches index presentation: every coach on record by name
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import type { CoachesIndexDesignProps } from '@/components/site-design/pages/types';
import type { DsColumn } from '@/components/site-design/primitives/table-model';
import type { CoachIndexRow } from '@/db/queries/coaches';
import { coachIndexSummary } from '@/lib/coach-index';
import { coachProfilePath, formatNumber, formatSpan } from '@/lib/format';
import { coachSlug } from '@/lib/slugs';

import { FrTable, sortedBy } from './fr-p3-parts';

const COLUMNS: DsColumn<CoachIndexRow>[] = [
  {
    key: 'name',
    label: 'Name',
    kind: 'text',
    // Every coach links to the COACH page, player-linked or not (Classic, AFLDB-ISSUE-170 Stage 1E).
    render: (c) => (
      <Link href={coachProfilePath({ slug: coachSlug(c.displayName), coachId: c.id })}>{c.displayName}</Link>
    ),
  },
  { key: 'seasons', label: 'Seasons', kind: 'text', render: (c) => formatSpan(c.firstSeason, c.lastSeason) },
  { key: 'games', label: 'Games', kind: 'stat', value: (c) => c.games },
];

/**
 * `/coaches` in Footy Record (AFLDB-ISSUE-388 P3): every coach on record as one ruled table in name order (Classic's
 * default sort), with the `#coaches` anchor. Classic emits no breadcrumb here, so none is added.
 */
export function FootyRecordCoachesIndex({ coaches }: CoachesIndexDesignProps) {
  return (
    <div className="ds-page ds-fr-index" data-ds-page="coaches-index">
      <header className="ds-fr-masthead ds-fr-masthead-compact">
        <p className="ds-fr-kicker">The coaching box</p>
        <h1>Coaches</h1>
        <p className="ds-fr-lede">{coachIndexSummary(coaches)}</p>
        <p className="ds-fr-links">
          See also: <Link href="/records/coaches">Games and win-percentage leaderboards →</Link>
        </p>
      </header>

      <section className="ds-fr-section" id="coaches" aria-labelledby="ds-fr-coaches-title">
        <div className="ds-fr-section-head">
          <h2 id="ds-fr-coaches-title">Coaches</h2>
          <span className="ds-fr-section-count">{formatNumber(coaches.length)} found</span>
        </div>
        <FrTable
          id="coaches"
          columns={COLUMNS}
          rows={sortedBy(coaches, (c) => c.displayName, 'text', 'asc')}
          rowKey={(c) => c.id}
          ariaLabel="Coaches"
        />
      </section>
    </div>
  );
}
