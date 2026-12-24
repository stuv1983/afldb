// components | Footy Record shared page parts for club names and table frames
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';
import type { ReactNode } from 'react';

import { ClubIdentity, type ClubIdentityVariant } from '@/components/site-design/primitives/ClubIdentity';
import { DsCaptioned } from '@/components/site-design/primitives/DsStatTable';
import { NotRecordedKey } from '@/components/site-design/primitives/NotRecordedKey';
import { DS_LEADING_ROW_HEADER, DS_TABLE_CLASSES } from '@/components/site-design/primitives/table-model';
import { clubPath } from '@/lib/format';

/** The glyph every Footy Record table uses for a statistic that was never recorded. */
export const FR_GLYPH = 'nr' as const;

/**
 * A club as it was named, resolved by slug through `ClubIdentity` and linked to its page.
 * The fallback is the row's own text (Classic's), never a guessed name; a null slug
 * renders the fallback unlinked.
 */
export function FrClub({
  slug,
  fallback,
  variant,
}: {
  slug: string | null;
  fallback: string | null;
  variant?: ClubIdentityVariant;
}) {
  if (slug === null) return fallback === null ? null : <span>{fallback}</span>;
  return (
    <Link href={clubPath(slug)}>
      <ClubIdentity clubSlug={slug} fallback={fallback} variant={variant} />
    </Link>
  );
}

/** The lettered club tag: the abbreviation when the club resolves, nothing (a hidden empty span) otherwise. */
export function FrClubTag({ slug }: { slug: string | null }) {
  return (
    <span className="ds-fr-tag" data-ds-club-tag="">
      <ClubIdentity clubSlug={slug} fallback={null} variant="abbrev" />
    </span>
  );
}

/**
 * The frame of a Footy Record table whose head cells and body rows the page builds itself
 * (sortable headings, category group rows): the same focusable named scroll region, table and
 * not-recorded key the `DsStatTable` primitive renders. `dataTable` is the `data-ds-table` value.
 */
export function FrTableFrame({
  ariaLabel,
  dataTable,
  caption,
  pinFirstColumn = false,
  children,
}: {
  ariaLabel: string;
  dataTable: string;
  caption?: ReactNode;
  pinFirstColumn?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="ds-table-block" data-ds-table={dataTable}>
      <DsCaptioned caption={caption}>
        <div
          className={
            pinFirstColumn
              ? `${DS_TABLE_CLASSES.scroll} ${DS_TABLE_CLASSES.pinnedScroll}`
              : DS_TABLE_CLASSES.scroll
          }
          role="region"
          tabIndex={0}
          aria-label={ariaLabel}
          data-ds-scroll=""
        >
          <table
            className={
              pinFirstColumn
                ? `${DS_TABLE_CLASSES.table} ${DS_TABLE_CLASSES.pinnedTable}`
                : DS_TABLE_CLASSES.table
            }
            {...(pinFirstColumn ? DS_LEADING_ROW_HEADER : undefined)}
          >
            {children}
          </table>
        </div>
      </DsCaptioned>
      <NotRecordedKey glyph={FR_GLYPH} />
    </div>
  );
}
