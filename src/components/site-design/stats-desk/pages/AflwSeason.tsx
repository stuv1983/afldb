// components | stats-desk AflwSeason presentation for the P6 route
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import type { ReactElement } from 'react';

import { Breadcrumbs } from '@/components/Breadcrumbs';
import { FilterErrors } from '@/components/FilterErrors';
import type { AflwSeasonDesignProps } from '@/components/site-design/pages/types-p6';
import { SdEmpty, SdHead, SdNotice } from '@/components/site-design/stats-desk/pages/sd-p4-parts';
import {
  P6Filters, P6Section, P6Table, p6MatchColumns,
} from '@/components/site-design/stats-desk/pages/sd-p6-parts';
import { ladderColumns, leaderColumns } from '@/components/site-design/stats-desk/pages/sd-p6-season';
import { aflwSeasonPath, formatDate, formatNumber } from '@/lib/format';

/**
 * `/aflw/seasons/[key]` in Stats Desk (AFLDB-ISSUE-388 P6): Classic's trail, `h1`, subtitle, filter errors and, for a season
 * with no Grand Final, its notice; then one ladder per conference (2020 has two), the filtered results and the leading
 * goalkickers (closed to start, as Classic's is), in Classic's default order (the reorder control is not offered in a
 * design). The season is named by its own label, never by calendar year. Percentages and the premier mark read as Classic
 * reads them.
 */
export function StatsDeskAflwSeason({
  season, ladder, conferences, matches, allMatches, leaders, leaderLimit, matchFields, matchValues, seasonKey, breadcrumbs,
}: AflwSeasonDesignProps): ReactElement {
  return (
    <div className="ds-page" data-ds-page="aflw-season">
      <div className="ds-crumbs">
        <Breadcrumbs items={breadcrumbs} />
      </div>

      <SdHead
        title={`${season.displayLabel} AFLW season`}
        subline={`${formatDate(season.firstFixtureDate)} – ${formatDate(season.lastFixtureDate)} · ${formatNumber(season.playedCount)} matches · ${formatNumber(season.clubCount)} clubs`}
      />

      <FilterErrors errors={matchValues.errors} />

      {!season.hasGrandFinal && (
        <SdNotice>
          {season.status === 'in_progress'
            ? `This season is still being played: ${season.playedCount} of ${season.fixtureCount} fixtures have been completed and no premiership has been awarded.`
            : 'This season was abandoned before a Grand Final was played and awarded no premiership. A ladder leader is not a premier.'}
        </SdNotice>
      )}

      <div className="ds-board">
        {conferences.map((conference) => {
          const rows = ladder.filter((row) => row.conference === conference);
          const id = conference ? `ladder-${conference}` : 'ladder';
          return (
            <P6Section
              key={id}
              anchor={id}
              title={conference ? `Ladder — Conference ${conference}` : 'Ladder'}
              note={`${rows.length} clubs`}
            >
              <P6Table
                name={id}
                ariaLabel={conference ? `AFLW ladder, conference ${conference}` : 'AFLW ladder'}
                caption="Home-and-away ladder at the end of the season."
                columns={ladderColumns(season.premierCode)}
                rows={rows}
                rowKey={(row) => encodeURIComponent(row.teamCode)}
              />
            </P6Section>
          );
        })}

        <P6Section
          panelId="results"
          title="Results"
          note={`${matches.length} of ${allMatches.length} matches`}
          filters={(
            <P6Filters
              action={aflwSeasonPath(seasonKey)}
              anchor="results"
              fields={matchFields}
              values={matchValues}
              title="Filter results"
              submitLabel="Apply"
            />
          )}
        >
          {matches.length === 0 ? (
            <SdEmpty title="No matches match those filters">Try clearing the club or widening the margin.</SdEmpty>
          ) : (
            <P6Table
              name="results"
              ariaLabel="AFLW season results"
              columns={p6MatchColumns(false)}
              rows={matches}
              rowKey={(m) => encodeURIComponent(m.matchKey)}
            />
          )}
        </P6Section>

        <P6Section
          anchor="leading-goalkickers"
          title="Leading goalkickers"
          note={`Career totals · top ${leaderLimit}`}
          defaultOpen={false}
        >
          <P6Table
            name="leaders"
            ariaLabel="AFLW leading goalkickers"
            caption="Players who appeared this season, ranked by career goals. Season-only totals are on each player’s own page."
            columns={leaderColumns}
            rows={leaders.rows}
            rowKey={(p) => encodeURIComponent(p.slug)}
          />
        </P6Section>
      </div>
    </div>
  );
}
