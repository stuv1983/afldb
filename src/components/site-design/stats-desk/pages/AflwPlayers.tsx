// components | stats-desk AflwPlayers presentation for the P6 route
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';
import type { ReactElement } from 'react';

import { FilterErrors } from '@/components/FilterErrors';
import type { AflwPlayersDesignProps } from '@/components/site-design/pages/types-p6';
import { SdEmpty, SdHead } from '@/components/site-design/stats-desk/pages/sd-p4-parts';
import {
  P6Filters, P6Pager, P6Section, P6Table, p6n, p6Subline, type P6Column, type P6PlayerListRow,
} from '@/components/site-design/stats-desk/pages/sd-p6-parts';
import { aflwPlayerPath, formatNumber, formatSpanLabel } from '@/lib/format';

const CAPTION = 'Career totals across every AFLW season. A player who did not score in a match is recorded as nought, which is what the source means by an empty scoring cell.';

const COLUMNS: P6Column<P6PlayerListRow>[] = [
  {
    key: 'player', label: 'Player', kind: 'text', head: true,
    render: (p) => <Link href={aflwPlayerPath(p.slug)}>{p.displayName}</Link>,
  },
  { key: 'clubs', label: 'Clubs', kind: 'text', render: (p) => p.clubNames ?? '—' },
  { key: 'span', label: 'Span', kind: 'text', end: true, render: (p) => formatSpanLabel(p.debutSeasonLabel, p.finalSeasonLabel) },
  { key: 'games', label: 'Games', kind: 'stat', render: (p) => p6n(p.games) },
  { key: 'goals', label: 'Goals', kind: 'stat', render: (p) => p6n(p.goals) },
  { key: 'disposals', label: 'Disposals', kind: 'stat', render: (p) => p6n(p.disposals) },
  { key: 'marks', label: 'Marks', kind: 'stat', render: (p) => p6n(p.marks) },
  { key: 'tackles', label: 'Tackles', kind: 'stat', render: (p) => p6n(p.tackles) },
  { key: 'prem', label: 'Prem', kind: 'text', end: true, render: (p) => (p.premierships > 0 ? p.premierships : '—') },
];

/**
 * `/aflw/players` in Stats Desk (AFLDB-ISSUE-388 P6): Classic's `h1`, count line and filter panel, the row of sort links
 * (`aria-current` on the one in force, hrefs from `sortHrefs`, the filters carried), then the players as one hooked table
 * in the query's order, with Classic's `Pagination`. A player is keyed by the source's slug, never by name.
 */
export function StatsDeskAflwPlayers({
  rows, total, page, pageSize, sort, sortOptions, fields, values, groups, described, linkParams, sortHrefs,
}: AflwPlayersDesignProps): ReactElement {
  return (
    <div className="ds-page" data-ds-page="aflw-players">
      <SdHead title="AFLW Players" subline={p6Subline(`${formatNumber(total)} players`, described)} />

      <div className="ds-board">
        <FilterErrors errors={values.errors} />

        <div data-ds-table="sort">
          <div data-ds-row="links">
            <nav className="ds-p5-nav" aria-label="Sort players" data-ds-col="text" data-ds-kind="text">
              <span className="ds-p5-nav-label">Sort by</span>
              {sortOptions.map((option) => (
                <Link
                  key={option.value}
                  href={sortHrefs[option.value]}
                  className="ds-p5-nav-link"
                  aria-current={option.value === sort ? 'true' : undefined}
                >
                  {option.label}
                </Link>
              ))}
            </nav>
          </div>
        </div>

        <P6Section
          panelId="players"
          title="Players"
          note={`${formatNumber(total)} matching`}
          filters={<P6Filters action="/aflw/players" anchor="players" fields={fields} values={values} groups={groups} hidden={{ sort }} />}
        >
          {rows.length === 0 ? (
            <SdEmpty title="No players match those filters">Try widening a range or clearing the club and season.</SdEmpty>
          ) : (
            <>
              <P6Table
                name="players"
                ariaLabel="AFLW players, career totals"
                caption={CAPTION}
                columns={COLUMNS}
                rows={rows}
                rowKey={(p) => encodeURIComponent(p.slug)}
              />
              <P6Pager basePath="/aflw/players" params={linkParams} page={page} pageSize={pageSize} total={total} />
            </>
          )}
        </P6Section>
      </div>
    </div>
  );
}
