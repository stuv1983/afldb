// components | stats-desk AflwHome presentation for the P6 route
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';
import { Fragment, type ReactElement, type ReactNode } from 'react';

import { SearchBox } from '@/components/SearchBox';
import type { AflwHomeDesignProps } from '@/components/site-design/pages/types-p6';
import { SdHead, SdNotice } from '@/components/site-design/stats-desk/pages/sd-p4-parts';
import {
  BrowseCards, LeaderLedger, TryChips, VaultLedger,
} from '@/components/site-design/stats-desk/pages/sd-p6-home';
import { P6Fig, P6Strip } from '@/components/site-design/stats-desk/pages/sd-p6-parts';
import { aflwSeasonPath, formatNumber } from '@/lib/format';
import { homeSectionRows, type HomeSectionId } from '@/lib/site-settings';

const TAGLINE = 'The women’s competition, held separately from the AFL record because it is a separate competition — its own seasons, its own clubs and its own statistics.';

/**
 * `/aflw` in Stats Desk (AFLDB-ISSUE-388 P6): Classic's `h1` and tagline, its `SearchBox` (`scope="aflw"`, its placeholders
 * and animation, unchanged), the "try" links, then only the sections the page says are `visible`, in the order and rows
 * Classic uses (one setting drives both fronts). The counts, the vault ledger, the leaders and the browse cards carry the
 * parity hooks; the leaders' bars are drawn against the largest value. The closing note keeps the 2022 explanation and, in a
 * season being played, the progress sentence. AFLW records are never mixed with the AFL ones: the one AFL link is a card.
 */
export function StatsDeskAflwHome({
  visible, leaderCategory, overview, vault, leaders, current, latest, firstYear, top,
  searchPlaceholders, searchInterval, searchAnimation,
}: AflwHomeDesignProps): ReactElement {
  const sections: Record<HomeSectionId, ReactNode> = {
    stats: (
      <P6Strip table="overview" row="summary">
        <P6Fig label="Players" col="players">{formatNumber(overview.players)}</P6Fig>
        <P6Fig label="Matches" col="matches">{formatNumber(overview.matches)}</P6Fig>
        <P6Fig label="Seasons" col="seasons">{formatNumber(overview.seasons)}</P6Fig>
        <P6Fig label="Player games" col="playerGames">{formatNumber(overview.playerMatchRows)}</P6Fig>
      </P6Strip>
    ),

    vault: (
      <section className="ds-panel" aria-labelledby="ds-aflw-vault">
        <div className="ds-section-head">
          <h2 id="ds-aflw-vault">From the vault</h2>
          {latest && <Link href={aflwSeasonPath(latest.seasonKey)}>All {latest.displayLabel} →</Link>}
        </div>
        <p className="ds-section-note">
          The clubs that met in the most recent round, each shown one earlier meeting drawn at random from the{' '}
          {overview.seasons} seasons behind it.
        </p>
        <VaultLedger vault={vault} />
      </section>
    ),

    record: (
      <section className="ds-panel" aria-labelledby="ds-aflw-record">
        <div className="ds-section-head">
          <h2 id="ds-aflw-record">Record of the week</h2>
          <Link href={`/aflw/players?sort=${leaderCategory.value}`}>All →</Link>
        </div>
        <p className="ds-section-note">{leaderCategory.label}, every AFLW season from {firstYear}.</p>
        <LeaderLedger leaders={leaders} top={top} />
      </section>
    ),

    browse: (
      <section className="ds-section">
        <h2>Browse the record</h2>
        <BrowseCards />
      </section>
    ),
  };

  return (
    <div className="ds-page" data-ds-page="aflw-home">
      <SdHead title={`Every player. Every game. Since ${firstYear}.`} subline={TAGLINE} />

      <div className="ds-p5-searchbox ds-p6-searchbox">
        <SearchBox
          scope="aflw"
          placeholders={searchPlaceholders}
          intervalSeconds={searchInterval}
          animation={searchAnimation}
        />
      </div>

      <TryChips latest={latest} />

      {homeSectionRows(visible).map((row) => (
        row.length > 1 ? (
          <div className="ds-home-row" key={row.join()}>
            {row.map((id) => <Fragment key={id}>{sections[id]}</Fragment>)}
          </div>
        ) : (
          <Fragment key={row[0]}>{sections[row[0]]}</Fragment>
        )
      ))}

      <SdNotice>
        Two seasons were played in calendar 2022 — Season Six from January to April and Season Seven from August to
        November — so a season here is identified by name rather than by year. Disposals, tackles, contested possessions
        and metres gained are recorded for every AFLW season, which is not true of the AFL record before the 1960s.
        {current && (
          <>
            {' '}The {current.displayLabel} season is still being played: {formatNumber(current.playedCount)} of{' '}
            {formatNumber(current.fixtureCount)} fixtures have been completed.
          </>
        )}
      </SdNotice>
    </div>
  );
}
