import type { Metadata } from 'next';
import Link from 'next/link';

import { RecordsIndexDesign } from '@/components/site-design/pages/RecordsIndexDesign';
import { RECORD_CATEGORIES } from '@/db/queries/records';
import { getSiteSettings } from '@/db/queries/site-settings';
import { pageMetadata } from '@/lib/seo';
import { getEffectiveSiteDesign } from '@/lib/site-design';

export const revalidate = 3600;

export const metadata: Metadata = pageMetadata({
  title: 'AFL & VFL Records — Career, Season and Single-Match Leaders',
  description:
    'AFL/VFL records: most games, most goals, most finals, most premierships, '
    + 'most Brownlow votes, and single-game and single-season records.',
  path: '/records',
});

export default async function RecordsPage() {
  const categories = Object.values(RECORD_CATEGORIES);
  const settings = await getSiteSettings();

  const design = await getEffectiveSiteDesign();
  if (design !== 'classic') return (
    <RecordsIndexDesign
      design={design}
      categories={categories}
      intro={settings.pageIntros.records}
    />
  );

  return (
    <>
      <div className="page-header">
        <h1>Records</h1>
        {settings.pageIntros.records && (
          <p className="subtitle" style={{ whiteSpace: 'pre-wrap' }}>
            {settings.pageIntros.records}
          </p>
        )}
      </div>

      <div className="grid grid-wide">
        {categories.map((category) => (
          <Link key={category.slug} href={`/records/${category.slug}`} className="card">
            <h3>{category.title}</h3>
            <div className="meta">{category.definition}</div>
          </Link>
        ))}

        {/* Listed by hand rather than from RECORD_CATEGORIES: that
            catalogue drives the computed /records/[category] leaderboards,
            and these are curated boards over their own bounded tables,
            with no shared ranking column to generalise over. */}
        <Link href="/records/first-kick-goal" className="card">
          <h3>Goal with first VFL/AFL kick</h3>
          <div className="meta">
            Players recognised as having kicked a goal with their first kick in a senior
            VFL/AFL match.
          </div>
        </Link>

        <Link href="/records/family" className="card">
          <h3>Most Games by Family</h3>
          <div className="meta">Combined career games by a linked sibling family.</div>
        </Link>

        <Link href="/records/father-son" className="card">
          <h3>Father–Son Selections</h3>
          <div className="meta">
            Players selected under the AFL father&ndash;son rule, ranked by combined career games.
          </div>
        </Link>

        <Link href="/records/coaches" className="card">
          <h3>Coach Records</h3>
          <div className="meta">Most games coached and best coaching win percentage.</div>
        </Link>

        <Link href="/records/after-the-siren" className="card">
          <h3>After-the-Siren Records</h3>
          <div className="meta">Most after-the-siren attempts and most goals kicked.</div>
        </Link>
      </div>
    </>
  );
}
