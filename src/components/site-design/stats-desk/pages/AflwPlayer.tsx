// components | stats-desk AflwPlayer presentation for the P6 route
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import type { ReactElement } from 'react';

import { Breadcrumbs } from '@/components/Breadcrumbs';
import type { AflwPlayerDesignProps } from '@/components/site-design/pages/types-p6';
import { SdEmpty, SdHead, SdNotice } from '@/components/site-design/stats-desk/pages/sd-p4-parts';
import {
  P6Filters, P6Fig, P6Pager, P6Section, P6Strip, P6Table,
} from '@/components/site-design/stats-desk/pages/sd-p6-parts';
import {
  careerColumns, careerLines, matchColumns, recordColumns, recordLines, seasonColumns,
} from '@/components/site-design/stats-desk/pages/sd-p6-player';
import { aflwPlayerPath, formatAverage, formatNumber, formatSpanLabel } from '@/lib/format';

const CAREER_CAPTION = 'Every AFLW season records the same statistics, so nothing in this table is missing for reasons of era. Metres gained is signed: a single match can finish below zero.';

/**
 * `/aflw/players/[slug]` in Stats Desk (AFLDB-ISSUE-388 P6): Classic's trail, `h1` and subtitle, a figure strip (games,
 * goals, disposals, disposals per game, premierships), then four sections in Classic's default order: career totals,
 * playing record, season by season and the paged match log with its season filter (Classic's `TableFilters`, reused). The
 * reorder control is not offered in a design. Every AFLW statistic is a recorded number, so a zero prints 0 and nothing is
 * marked not recorded; metres gained and fantasy points keep their minus.
 */
export function StatsDeskAflwPlayer({
  player, seasons, matches, matchFields, values, page, pageSize, slug, breadcrumbs,
}: AflwPlayerDesignProps): ReactElement {
  return (
    <div className="ds-page" data-ds-page="aflw-player">
      <div className="ds-crumbs">
        <Breadcrumbs items={breadcrumbs} />
      </div>

      <SdHead
        title={player.displayName}
        subline={`${player.clubNames ?? 'AFLW'} · ${formatSpanLabel(player.debutSeasonLabel, player.finalSeasonLabel)} · ${formatNumber(player.games)} games`}
      />

      <P6Strip table="player-summary" row="summary">
        <P6Fig label="Games" col="games">{formatNumber(player.games)}</P6Fig>
        <P6Fig label="Goals" col="goals">{formatNumber(player.goals)}</P6Fig>
        <P6Fig label="Disposals" col="disposals">{formatNumber(player.disposals)}</P6Fig>
        <P6Fig label="Disposals per game" col="perGame" kind="text">{formatAverage(player.disposals, player.games)}</P6Fig>
        <P6Fig label="Premierships" col="premierships">{formatNumber(player.premierships)}</P6Fig>
      </P6Strip>

      <div className="ds-board">
        <P6Section anchor="career-totals" title="Career totals">
          <P6Table
            name="career-totals"
            ariaLabel="AFLW career totals"
            caption={CAREER_CAPTION}
            columns={careerColumns(player.games)}
            rows={careerLines(player)}
            rowKey={(line) => line.label}
          />
        </P6Section>

        <P6Section anchor="playing-record" title="Playing record" note={`${player.seasonsPlayed} seasons · ${player.clubsPlayed} clubs`}>
          <P6Table
            name="playing-record"
            ariaLabel="AFLW playing record"
            columns={recordColumns}
            rows={recordLines(player)}
            rowKey={(line) => line.label}
          />
        </P6Section>

        <P6Section anchor="season-by-season" title="Season by season" note={`${seasons.length} seasons`}>
          <P6Table
            name="season-by-season"
            ariaLabel="AFLW season by season"
            columns={seasonColumns}
            rows={seasons}
            rowKey={(s) => encodeURIComponent(s.seasonKey)}
          />
        </P6Section>

        <P6Section
          panelId="match-log"
          title="Match log"
          note={`${formatNumber(matches.total)} matches`}
          filters={(
            <P6Filters
              action={aflwPlayerPath(slug)}
              anchor="match-log"
              fields={matchFields}
              values={values}
              title="Filter matches"
              submitLabel="Apply"
            />
          )}
        >
          {matches.rows.length === 0 ? (
            <SdEmpty title="No matches in that season">Choose another season, or clear the filter.</SdEmpty>
          ) : (
            <>
              <P6Table
                name="match-log"
                ariaLabel="AFLW match log"
                columns={matchColumns}
                rows={matches.rows}
                rowKey={(m) => encodeURIComponent(m.matchKey)}
              />
              <P6Pager
                basePath={aflwPlayerPath(slug)}
                params={{ season: values.select.season }}
                page={page}
                pageSize={pageSize}
                total={matches.total}
              />
            </>
          )}
        </P6Section>
      </div>

      <SdNotice>
        The AFLW source identifies a player by a name-derived slug rather than a durable id, so two players who share a name
        and were never distinguished by the source would share this page. AFLW records are kept separate from the AFL side
        of the database and are not combined with it.
      </SdNotice>
    </div>
  );
}
