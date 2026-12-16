// components | club-archive AflwPlayer presentation: one AFLW player's catalogue record
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import { Breadcrumbs } from '@/components/Breadcrumbs';
import { P6Fact, P6Stat, P6Strip } from '@/components/site-design/club-archive/pages/p6-parts';
import {
  CareerTotals,
  MatchLog,
  PlayingRecord,
  SeasonBySeason,
} from '@/components/site-design/club-archive/pages/p6-player-parts';
import { CaPageHead, Notice } from '@/components/site-design/club-archive/pages/p3-parts';
import type { AflwPlayerDesignProps } from '@/components/site-design/pages/types-p6';
import { formatAverage, formatNumber, formatSpanLabel } from '@/lib/format';

/**
 * `/aflw/players/[slug]` in Club Archive (AFLDB-ISSUE-388 P6). The stub's `Breadcrumbs` stay. The head is Classic's `h1`
 * and its one line (clubs, span, games), then the figures strip and Classic's four sections in Classic's order (the reader
 * reorder is not offered, P6-I-7): "Career totals", "Playing record", "Season by season" and the filtered "Match log",
 * then the closing notice. Every AFLW statistic is recorded for every season, so no table here carries a not-recorded key;
 * metres gained and fantasy points can be negative, so those cells keep Classic's own text and its minus.
 */
export function ClubArchiveAflwPlayer({
  player,
  seasons,
  matches,
  matchFields,
  values,
  page,
  pageSize,
  slug,
  breadcrumbs,
}: AflwPlayerDesignProps) {
  return (
    <div className="ds-page" data-ds-page="aflw-player">
      <div className="ds-ca-crumbs">
        <Breadcrumbs items={breadcrumbs} />
      </div>

      <CaPageHead
        kicker="AFLW · Player record"
        title={player.displayName}
        lede={`${player.clubNames ?? 'AFLW'} · ${formatSpanLabel(player.debutSeasonLabel, player.finalSeasonLabel)} · ${formatNumber(player.games)} games`}
      />

      <P6Strip id="player-summary" label={`${player.displayName} in figures`}>
        <P6Stat label="Games" col="games" value={player.games} />
        <P6Stat label="Goals" col="goals" value={player.goals} />
        <P6Stat label="Disposals" col="disposals" value={player.disposals} />
        <P6Fact label="Disposals per game" col="perGame">
          {formatAverage(player.disposals, player.games)}
        </P6Fact>
        <P6Stat label="Premierships" col="premierships" value={player.premierships} />
      </P6Strip>

      <CareerTotals player={player} />
      <PlayingRecord player={player} />
      <SeasonBySeason seasons={seasons} name={player.displayName} />
      <MatchLog
        matches={matches}
        matchFields={matchFields}
        values={values}
        page={page}
        pageSize={pageSize}
        slug={slug}
        name={player.displayName}
      />

      <Notice>
        The AFLW source identifies a player by a name-derived slug rather than a
        durable id, so two players who share a name and were never distinguished by
        the source would share this page. AFLW records are kept separate from the
        AFL side of the database and are not combined with it.
      </Notice>
    </div>
  );
}
