// components | Stats Desk records index presentation: every record board as one ruled card
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import type { RecordsIndexDesignProps } from '@/components/site-design/pages/types-p4';
import { SdCards, SdHead, type SdCardItem } from '@/components/site-design/stats-desk/pages/sd-p4-parts';

/**
 * The boards Classic lists by hand after the computed catalogue: curated tables over their own bounded data, with no
 * shared ranking column. Titles and sentences are Classic's own text.
 */
const HAND_LISTED: SdCardItem[] = [
  {
    row: 'first-kick-goal',
    href: '/records/first-kick-goal',
    title: 'Goal with first VFL/AFL kick',
    meta: 'Players recognised as having kicked a goal with their first kick in a senior VFL/AFL match.',
  },
  {
    row: 'family',
    href: '/records/family',
    title: 'Most Games by Family',
    meta: 'Combined career games by a linked sibling family.',
  },
  {
    row: 'father-son',
    href: '/records/father-son',
    title: 'Father–Son Selections',
    meta: 'Players selected under the AFL father–son rule, ranked by combined career games.',
  },
  {
    row: 'coaches',
    href: '/records/coaches',
    title: 'Coach Records',
    meta: 'Most games coached and best coaching win percentage.',
  },
  {
    row: 'after-the-siren',
    href: '/records/after-the-siren',
    title: 'After-the-Siren Records',
    meta: 'Most after-the-siren attempts and most goals kicked.',
  },
];

/**
 * `/records` in Stats Desk (AFLDB-ISSUE-388 P4): the `h1`, the intro line (kept with its line breaks), then every board
 * as a card in the catalogue's order followed by the five hand-listed boards. Each card is a hooked row keyed by the
 * link's tail. This page, like `/records/family` and `/records/father-son`, imports nothing that reads the database
 * (R9-388-14), so there is no `ClubIdentity` and no query. Classic emits no breadcrumb here.
 */
export function StatsDeskRecordsIndex({ categories, intro }: RecordsIndexDesignProps) {
  const cards: SdCardItem[] = [
    ...categories.map((category) => ({
      row: category.slug,
      href: `/records/${category.slug}`,
      title: category.title,
      meta: category.definition,
    })),
    ...HAND_LISTED,
  ];
  return (
    <div className="ds-page" data-ds-page="records-index">
      <SdHead title="Records" subline={intro || undefined} preline />
      <div className="ds-board">
        <SdCards table="record-boards" cards={cards} />
      </div>
    </div>
  );
}
