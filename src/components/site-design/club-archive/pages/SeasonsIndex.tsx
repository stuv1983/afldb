// components | Club Archive seasons index presentation: one catalogue entry per competition year
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import { FilterErrors } from '@/components/FilterErrors';
import { CaSection } from '@/components/site-design/club-archive/pages/parts';
import { ClubLink } from '@/components/site-design/club-archive/pages/club-link';
import { CaPageHead, Dash, EmptyState, openingOrder } from '@/components/site-design/club-archive/pages/p3-parts';
import { SeasonCards } from '@/components/site-design/primitives/SeasonCards';
import type { DsColumn } from '@/components/site-design/primitives/table-model';
import type { SeasonsIndexDesignProps } from '@/components/site-design/pages/types';
import type { SeasonSummary } from '@/db/queries/seasons';
import { formatNumber, seasonPath } from '@/lib/format';
import { FixtureSeasonsWithoutSummary } from '@/components/fixtures/FixtureParts';

const columns: DsColumn<SeasonSummary>[] = [
  {
    key: 'season',
    label: 'Season',
    kind: 'text',
    rowHeader: true,
    render: (s) => <Link href={seasonPath(s.year)}>{s.year}</Link>,
  },
  { key: 'league', label: 'League', kind: 'text', render: (s) => s.league },
  {
    key: 'premier',
    label: 'Premier',
    kind: 'text',
    render: (s) => (s.premierSlug ? <ClubLink slug={s.premierSlug} name={s.premierName} /> : <Dash />),
  },
  { key: 'matchCount', label: 'Matches', kind: 'stat', value: (s) => s.matchCount },
  { key: 'clubCount', label: 'Clubs', kind: 'stat', value: (s) => s.clubCount },
  {
    key: 'status',
    label: 'Status',
    kind: 'text',
    render: (s) => (s.isComplete
      ? <span className="ds-ca-muted">Complete</span>
      : <span className="ds-ca-badge">In progress</span>),
  },
];

/**
 * `/seasons` in the Club Archive design (AFLDB-ISSUE-388 P3): the Classic `h1`, the Classic count sentence, the
 * filter errors and the page's own `TableFilters` (the `filters` prop) over one catalogue entry per year. The
 * season record is `SeasonCards`: the table at 900px and above, one card per season below. Classic emits no
 * trail and no JSON-LD here, so the frame keeps the shell trail (`data-ds-shell-trail`, R7-388-11).
 *
 * Dropped (declared): the collapsible section header and the client sort headers. Rows keep Classic's opening
 * order, newest year first (a copy is sorted with Classic's own comparison, never the prop).
 */
export function ClubArchiveSeasonsIndex({ seasons, described, errors, filters, fixtureOnlySeasons }: SeasonsIndexDesignProps) {
  return (
    <div className="ds-page" data-ds-page="seasons-index" data-ds-shell-trail="">
      <CaPageHead
        kicker="Seasons · Every competition year on record"
        title="Seasons"
        lede={`${formatNumber(seasons.length)} seasons from 1897.${described.length > 0 ? ` · ${described.join(' · ')}` : ''}`}
      />

      <FixtureSeasonsWithoutSummary seasons={fixtureOnlySeasons} className="ds-fx-back" />

      <FilterErrors errors={errors} />

      <CaSection id="seasons" title="Seasons" note={`${formatNumber(seasons.length)} matching`}>
        <div className="ds-ca-filters">{filters}</div>
        {seasons.length === 0 ? (
          <EmptyState title="No seasons match those filters">
            Try widening the season range or clearing the premier.
          </EmptyState>
        ) : (
          <div data-ds-table="seasons">
            <SeasonCards
              id="ca-seasons-index"
              columns={columns}
              rows={openingOrder(seasons, (s) => s.year, 'number', 'desc')}
              rowKey={(s) => s.year}
              ariaLabel="Seasons"
              glyph="not-rec"
            />
          </div>
        )}
      </CaSection>
    </div>
  );
}
