// components | club-archive RecordsIndex presentation: the catalogue of record boards
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import { CaSection } from '@/components/site-design/club-archive/pages/parts';
import { CaPageHead } from '@/components/site-design/club-archive/pages/p3-parts';
import { CardGroup, CatalogueCard } from '@/components/site-design/club-archive/pages/p4-parts';
import type { RecordsIndexDesignProps } from '@/components/site-design/pages/types-p4';

/**
 * The boards Classic lists by hand after the computed catalogue (`/records` page): curated boards over their own
 * bounded tables. The text is Classic's, verbatim.
 */
const CURATED: { slug: string; title: string; meta: string }[] = [
  {
    slug: 'first-kick-goal',
    title: 'Goal with first VFL/AFL kick',
    meta: 'Players recognised as having kicked a goal with their first kick in a senior VFL/AFL match.',
  },
  { slug: 'family', title: 'Most Games by Family', meta: 'Combined career games by a linked sibling family.' },
  {
    slug: 'father-son',
    title: 'Father–Son Selections',
    meta: 'Players selected under the AFL father–son rule, ranked by combined career games.',
  },
  { slug: 'coaches', title: 'Coach Records', meta: 'Most games coached and best coaching win percentage.' },
  {
    slug: 'after-the-siren',
    title: 'After-the-Siren Records',
    meta: 'Most after-the-siren attempts and most goals kicked.',
  },
];

/**
 * `/records` in Club Archive (AFLDB-ISSUE-388 P4): the catalogue of boards, one card per board in Classic's order
 * (the computed leaderboards, then the five curated boards), each filed under its kind. Classic emits no trail and
 * no JSON-LD here, so the frame keeps the shell trail (R7-388-11). No database-reading module is imported: this
 * page needs none and `ClubIdentity` is forbidden here (R9-388-14).
 */
export function ClubArchiveRecordsIndex({ categories, intro }: RecordsIndexDesignProps) {
  return (
    <div className="ds-page" data-ds-page="records-index" data-ds-shell-trail="">
      <CaPageHead kicker="Records · Boards of the game" title="Records">
        {intro ? <p className="ds-ca-lede ds-ca-prewrap">{intro}</p> : null}
      </CaPageHead>

      <CaSection id="record-boards" title="Record boards">
        <CardGroup id="record-boards">
          {categories.map((category) => (
            <CatalogueCard
              key={category.slug}
              rowKey={category.slug}
              href={`/records/${category.slug}`}
              label="Leaderboard"
              title={category.title}
              meta={category.definition}
            />
          ))}
          {CURATED.map((board) => (
            <CatalogueCard
              key={board.slug}
              rowKey={board.slug}
              href={`/records/${board.slug}`}
              label="Curated board"
              title={board.title}
              meta={board.meta}
            />
          ))}
        </CardGroup>
      </CaSection>
    </div>
  );
}
