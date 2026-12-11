// components | footy-record RecordsIndex presentation: the record book contents page
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import type { RecordsIndexDesignProps } from '@/components/site-design/pages/types-p4';

import { FrContents, FrP4Masthead, type FrEntry } from './fr-p4-parts';

/**
 * The boards Classic lists by hand after the catalogue (`records/page.tsx`): curated boards over their own bounded
 * tables, so they are Classic's literal text, in Classic's order.
 */
const HAND_LISTED: FrEntry[] = [
  {
    key: 'first-kick-goal',
    href: '/records/first-kick-goal',
    title: 'Goal with first VFL/AFL kick',
    meta: 'Players recognised as having kicked a goal with their first kick in a senior VFL/AFL match.',
  },
  {
    key: 'family',
    href: '/records/family',
    title: 'Most Games by Family',
    meta: 'Combined career games by a linked sibling family.',
  },
  {
    key: 'father-son',
    href: '/records/father-son',
    title: 'Father–Son Selections',
    meta: 'Players selected under the AFL father–son rule, ranked by combined career games.',
  },
  {
    key: 'coaches',
    href: '/records/coaches',
    title: 'Coach Records',
    meta: 'Most games coached and best coaching win percentage.',
  },
  {
    key: 'after-the-siren',
    href: '/records/after-the-siren',
    title: 'After-the-Siren Records',
    meta: 'Most after-the-siren attempts and most goals kicked.',
  },
];

/**
 * `/records` in Footy Record (AFLDB-ISSUE-388 P4): the contents page of the record book. Every board is one ruled
 * entry, the catalogue's order first and the five hand-listed boards after it (Classic's order). Classic emits no
 * breadcrumb here, so none is added. No club identity is imported, so the page never reaches the database.
 */
export function FootyRecordRecordsIndex({ categories, intro }: RecordsIndexDesignProps) {
  const entries: FrEntry[] = [
    ...categories.map((category) => ({
      key: category.slug,
      href: `/records/${category.slug}`,
      title: category.title,
      meta: category.definition,
    })),
    ...HAND_LISTED,
  ];
  return (
    <div className="ds-page ds-fr-index" data-ds-page="records-index">
      <FrP4Masthead kicker="The record book" title="Records">
        {intro && <p className="ds-fr-lede ds-fr-prewrap">{intro}</p>}
      </FrP4Masthead>

      <section className="ds-fr-section" aria-label="Record boards">
        <FrContents table="record-boards" ariaLabel="Record boards" entries={entries} />
      </section>
    </div>
  );
}
