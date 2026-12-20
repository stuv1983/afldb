// components | Club Archive coaches index presentation: a catalogue table of coaches
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';
import type { ReactElement } from 'react';

import { CaSection } from '@/components/site-design/club-archive/pages/parts';
import { CaPageHead, HookedTable, openingOrder } from '@/components/site-design/club-archive/pages/p3-parts';
import type { DsColumn } from '@/components/site-design/primitives/table-model';
import type { CoachesIndexDesignProps } from '@/components/site-design/pages/types';
import type { CoachIndexRow } from '@/db/queries/coaches';
import { coachIndexSummary } from '@/lib/coach-index';
import { coachProfilePath, formatNumber, formatSpan } from '@/lib/format';
import { coachSlug } from '@/lib/slugs';

const columns: DsColumn<CoachIndexRow>[] = [
  {
    key: 'name',
    label: 'Name',
    kind: 'text',
    rowHeader: true,
    // Every coach links to the COACH page, player-linked or not (AFLDB-ISSUE-170 Stage 1E), as Classic does.
    render: (c) => <Link href={coachProfilePath({ slug: coachSlug(c.displayName), coachId: c.id })}>{c.displayName}</Link>,
  },
  { key: 'seasons', label: 'Seasons', kind: 'text', render: (c) => formatSpan(c.firstSeason, c.lastSeason) },
  { key: 'games', label: 'Games', kind: 'stat', value: (c) => c.games },
];

/**
 * `/coaches` in the Club Archive design (AFLDB-ISSUE-388 P3): the Classic `h1`, count sentence and records link,
 * and the people who have coached a VFL/AFL match A to Z (Classic's opening sort, a copy sorted with Classic's own
 * comparison). Classic emits no trail here, so the frame keeps the shell trail (R7-388-11).
 *
 * Dropped (declared): the collapsible section header, the table-expand frame and the client sort headers.
 */
export function ClubArchiveCoachesIndex({ coaches }: CoachesIndexDesignProps): ReactElement {
  return (
    <div className="ds-page" data-ds-page="coaches-index" data-ds-shell-trail="">
      <CaPageHead
        kicker="Coaches · People on record for a VFL/AFL match"
        title="Coaches"
        lede={coachIndexSummary(coaches)}
      >
        <p className="ds-ca-links">
          See also: <Link href="/records/coaches">Games and win-percentage leaderboards →</Link>
        </p>
      </CaPageHead>

      <CaSection id="coaches" title="Coaches" note={`${formatNumber(coaches.length)} found`}>
        <HookedTable
          id="coaches"
          columns={columns}
          rows={openingOrder(coaches, (c) => c.displayName, 'text', 'asc')}
          rowKey={(c) => c.id}
          ariaLabel="Coaches"
        />
      </CaSection>
    </div>
  );
}
