// components | Stats Desk clubs index presentation: every club in one compact roster table
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import type { ClubsIndexDesignProps } from '@/components/site-design/pages/types';
import { SdTable, sdText, type SdColumn } from '@/components/site-design/stats-desk/pages/sd-p3-parts';
import type { ClubSummary } from '@/db/queries/clubs';
import { clubPath, formatSpan } from '@/lib/format';

const COLUMNS: SdColumn<ClubSummary>[] = [
  sdText('club', 'Club', (c: ClubSummary) => <Link href={clubPath(c.slug)}>{c.name}</Link>, { rowHeader: true }),
  sdText('state', 'State', (c: ClubSummary) => c.homeState),
  sdText('span', 'Seasons', (c: ClubSummary) => (
    c.lastSeason ? formatSpan(c.firstSeason, c.lastSeason) : `from ${c.firstSeason}`
  )),
];

/**
 * `/clubs` in Stats Desk (AFLDB-ISSUE-388 P3): the `h1`, the admin's intro, the compare link, and every club, in
 * `listClubs()` order, as a roster table (Classic shows cards). Each row is keyed by the club's slug, so Brisbane Bears
 * and Brisbane Lions, Footscray and Western Bulldogs are separate rows. No statistic is shown, so there is no key.
 * Classic emits no breadcrumb here.
 */
export function StatsDeskClubsIndex({ clubs, intro }: ClubsIndexDesignProps) {
  return (
    <div className="ds-page" data-ds-page="clubs-index">
      <header className="ds-page-head">
        <div className="ds-page-title">
          <h1>Clubs</h1>
          {intro && <p className="ds-subline ds-preline">{intro}</p>}
          <p className="ds-links">
            <Link href="/clubs/compare">Compare clubs →</Link>
          </p>
        </div>
      </header>

      <section className="ds-section">
        <h2>Clubs</h2>
        {clubs.length === 0 ? (
          <div className="ds-empty">
            <h3>No clubs found</h3>
          </div>
        ) : (
          <SdTable
            tableName="clubs"
            columns={COLUMNS}
            rows={clubs}
            rowKey={(c) => c.slug}
            ariaLabel="Clubs"
          />
        )}
      </section>
    </div>
  );
}
