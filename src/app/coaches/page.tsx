import type { Metadata } from 'next';
import Link from 'next/link';

import { CollapsibleTable } from '@/components/CollapsibleTable';
import { ExpandableTableFrame } from '@/components/ExpandableTableFrame';
import { CoachesIndexDesign } from '@/components/site-design/pages/CoachesIndexDesign';
import { SortableTable } from '@/components/SortableTable';
import { listCoaches } from '@/db/queries/coaches';
import { coachIndexSummary } from '@/lib/coach-index';
import { coachProfilePath, formatNumber, formatSpan } from '@/lib/format';
import { pageMetadata } from '@/lib/seo';
import { getEffectiveSiteDesign } from '@/lib/site-design';
import { coachSlug } from '@/lib/slugs';

export const revalidate = 3600;

export const metadata: Metadata = pageMetadata({
  title: 'AFL & VFL Coaches',
  description:
    'Every coach on record in the VFL/AFL: seasons coached and games coached, '
    + 'including coaches who never played at senior level.',
  path: '/coaches',
});

export default async function CoachesPage() {
  const coaches = await listCoaches();

  const design = await getEffectiveSiteDesign();
  if (design !== 'classic') return (
    <CoachesIndexDesign design={design} coaches={coaches} />
  );

  return (
    <>
      <div className="page-header">
        <h1>Coaches</h1>
        <p className="subtitle">
          {coachIndexSummary(coaches)}
        </p>
        <p className="section-note">
          See also: <Link href="/records/coaches">Games and win-percentage leaderboards →</Link>
        </p>
      </div>

      <CollapsibleTable id="coaches" title="Coaches" note={`${formatNumber(coaches.length)} found`}>
        <ExpandableTableFrame title="Coaches">
          <div className="table-wrap">
            <SortableTable
              defaultSort="name"
              defaultDir="asc"
              columns={[
                { key: 'name', label: 'Name', sortType: 'text' },
                { key: 'seasons', label: 'Seasons', sortType: 'number', className: 'num nowrap' },
                { key: 'games', label: 'Games', sortType: 'number', className: 'num' },
              ]}
              items={coaches.map((c) => {
                // Every coach links to their COACH page, player-linked or not:
                // a reader who picked a name out of the coaches index asked for
                // the coaching record (AFLDB-ISSUE-170 Stage 1E).
                const href = coachProfilePath({ slug: coachSlug(c.displayName), coachId: c.id });
                return {
                  id: c.id,
                  values: {
                    name: c.displayName,
                    seasons: c.firstSeason ?? -1,
                    games: c.games,
                  },
                  element: (
                    <tr key={c.id}>
                      <td className="wide">
                        <Link href={href}>{c.displayName}</Link>
                      </td>
                      <td className="num nowrap">{formatSpan(c.firstSeason, c.lastSeason)}</td>
                      {/* A coach with no assignment row has games null: "not recorded", never 0 (AFLDB-ISSUE-404, owner decision 20 Dec 2026). */}
                      <td className="num">{c.games === null ? 'not recorded' : formatNumber(c.games)}</td>
                    </tr>
                  ),
                };
              })}
            />
          </div>
        </ExpandableTableFrame>
      </CollapsibleTable>
    </>
  );
}
