// components | footy-record AflwHome presentation for the P6 route
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';
import { Fragment, type ReactNode } from 'react';

import { SearchBox } from '@/components/SearchBox';
import type { AflwHomeDesignProps } from '@/components/site-design/pages/types-p6';
import { aflwMatchPath, aflwPlayerPath, aflwSeasonPath, formatDate, formatNumber } from '@/lib/format';
import { homeSectionRows, type HomeSectionId } from '@/lib/site-settings';

import { FrP6Strip } from './fr-p6-parts';

/** The browse cards in Classic's order; the last one is Classic's own link back to the men's record. */
const BROWSE: { href: string; title: string; meta: string }[] = [
  { href: '/aflw/players', title: 'Players', meta: 'Career profiles, season totals and match logs' },
  { href: '/aflw/clubs', title: 'Clubs', meta: 'Records, premierships and season-by-season finishes' },
  { href: '/aflw/seasons', title: 'Seasons', meta: 'Ladders, fixtures, results and premiers' },
  { href: '/aflw/venues', title: 'Venues', meta: 'Every ground the competition has used' },
  { href: '/aflw/match-search', title: 'Match Search', meta: 'Every match by scoreline, club and season' },
  { href: '/', title: 'AFL', meta: 'The men’s record, from 1897' },
];

/**
 * `/aflw` in Footy Record (AFLDB-ISSUE-388 P6): the front page of the women's competition, held separately from the AFL
 * record. Every section Classic shows appears here, in the order and visibility the page was given (`visible`); the hero search
 * is Classic's own `SearchBox` with `scope="aflw"` and its placeholders (reused unchanged, one search form only). A season is
 * named by its own label, never a year; the leaders' value is a typed count (zero prints `0`); the notice that two seasons
 * share calendar 2022 closes the page.
 */
export function FootyRecordAflwHome({
  visible,
  leaderCategory,
  overview,
  seasons,
  vault,
  leaders,
  current,
  latest,
  firstYear,
  top,
  searchPlaceholders,
  searchInterval,
  searchAnimation,
}: AflwHomeDesignProps) {
  const sections: Record<HomeSectionId, ReactNode> = {
    stats: (
      <FrP6Strip
        table="overview"
        row="summary"
        ariaLabel="AFLW at a glance"
        className="ds-fr-home-figures"
        items={[
          { label: 'Players', col: 'players', node: formatNumber(overview.players) },
          { label: 'Matches', col: 'matches', node: formatNumber(overview.matches) },
          { label: 'Seasons', col: 'seasons', node: formatNumber(overview.seasons) },
          { label: 'Player games', col: 'playerGames', node: formatNumber(overview.playerMatchRows) },
        ]}
      />
    ),

    vault: (
      <section className="ds-fr-panel" aria-labelledby="ds-p6-vault-title">
        <div className="ds-fr-panel-head">
          <h2 id="ds-p6-vault-title">From the vault</h2>
          {latest && <Link href={aflwSeasonPath(latest.seasonKey)}>All {latest.displayLabel} →</Link>}
        </div>
        <p className="ds-fr-panel-lede">
          The clubs that met in the most recent round, each shown one earlier meeting drawn at random from the{' '}
          {overview.seasons} seasons behind it.
        </p>
        {vault.length === 0 ? (
          <p className="ds-fr-muted">No earlier meetings to draw from.</p>
        ) : (
          <ul className="ds-fr-ledger" data-ds-table="vault">
            {vault.map((m) => (
              <li key={m.latestKey} data-ds-row={encodeURIComponent(m.matchKey)}>
                <span className="ds-fr-ledger-main">
                  <span data-ds-col="fixture" data-ds-kind="text">
                    <Link href={aflwMatchPath(m.matchKey)}>
                      {m.homeClubName} v {m.awayClubName}
                    </Link>
                  </span>
                  <span className="ds-fr-ledger-note" data-ds-col="note" data-ds-kind="text">
                    {formatNumber(m.meetings)} meetings · {m.seasonLabel}
                  </span>
                </span>
                <span className="ds-fr-ledger-figures">
                  <span className="ds-fr-ledger-score" data-ds-col="score" data-ds-kind="text">
                    {m.homeScore}–{m.awayScore}
                  </span>
                  <span className="ds-fr-ledger-when" data-ds-col="when" data-ds-kind="text">
                    {m.roundCode} · {formatDate(m.matchDate)}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    ),

    record: (
      <section className="ds-fr-panel" aria-labelledby="ds-p6-record-title">
        <div className="ds-fr-panel-head">
          <h2 id="ds-p6-record-title">Record of the week</h2>
          <Link href={`/aflw/players?sort=${leaderCategory.value}`}>All →</Link>
        </div>
        <p className="ds-fr-panel-lede">
          {leaderCategory.label}, every AFLW season from {firstYear}.
        </p>
        <ul className="ds-p6-leaders" data-ds-table="leaders">
          {leaders.map((p) => (
            <li key={p.slug} data-ds-row={encodeURIComponent(p.slug)}>
              <span className="ds-p6-leader-name" data-ds-col="player" data-ds-kind="text">
                <Link href={aflwPlayerPath(p.slug)}>{p.displayName}</Link>
              </span>
              <span className="ds-p6-leader-value" data-ds-col="value" data-ds-kind="stat">
                {formatNumber(p.value)}
              </span>
              <span className="ds-fr-rb-meter ds-p6-leader-meter" aria-hidden="true">
                <span style={{ width: top > 0 ? `${(p.value / top) * 100}%` : '0%' }} />
              </span>
            </li>
          ))}
        </ul>
      </section>
    ),

    browse: (
      <section className="ds-fr-panel" aria-labelledby="ds-p6-browse-title">
        <div className="ds-fr-panel-head">
          <h2 id="ds-p6-browse-title">Browse the record</h2>
        </div>
        <nav aria-label="Browse">
          <ul className="ds-fr-browse" data-ds-table="browse">
            {BROWSE.map((item) => (
              <li key={item.href} data-ds-row={item.href.replace(/^\//, '') || 'afl'}>
                <Link className="ds-fr-browse-link" href={item.href}>
                  <span className="ds-fr-browse-label">{item.title}</span>
                  <span className="ds-fr-browse-meta">{item.meta}</span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </section>
    ),
  };

  return (
    <div className="ds-page ds-fr-p5-page ds-p6-page" data-ds-page="aflw-home">
      <header className="ds-fr-masthead">
        <p className="ds-fr-kicker">AFLW · {seasons.length} seasons</p>
        <h1>{`Every player. Every game. Since ${firstYear}.`}</h1>
        <p className="ds-fr-lede">
          The women’s competition, held separately from the AFL record because it is a separate competition — its own seasons,
          its own clubs and its own statistics.
        </p>
      </header>

      <div className="ds-fr-p5-enquiry">
        <SearchBox
          scope="aflw"
          placeholders={searchPlaceholders}
          intervalSeconds={searchInterval}
          animation={searchAnimation}
        />
      </div>

      <div className="ds-fr-try">
        <span className="ds-fr-try-label">Try</span>
        <ul data-ds-table="chips">
          <li>
            <Link className="ds-fr-chip" href="/aflw/players?sort=goals" data-ds-row="/aflw/players?sort=goals">
              Leading goalkickers
            </Link>
          </li>
          {latest && (
            <li>
              <Link className="ds-fr-chip" href={aflwSeasonPath(latest.seasonKey)} data-ds-row={aflwSeasonPath(latest.seasonKey)}>
                {latest.displayLabel}
              </Link>
            </li>
          )}
          <li>
            <Link className="ds-fr-chip" href="/aflw/players?sort=disposals" data-ds-row="/aflw/players?sort=disposals">
              Most disposals
            </Link>
          </li>
          <li>
            <Link className="ds-fr-chip" href="/aflw/clubs" data-ds-row="/aflw/clubs">
              Every club
            </Link>
          </li>
        </ul>
      </div>

      {homeSectionRows(visible).map((row) =>
        row.length > 1 ? (
          <div className="ds-fr-home-row" key={row.join()}>
            {row.map((id) => (
              <div className="ds-fr-home-col" key={id}>
                {sections[id]}
              </div>
            ))}
          </div>
        ) : (
          <Fragment key={row[0]}>{sections[row[0]]}</Fragment>
        ),
      )}

      <p className="ds-fr-notice">
        Two seasons were played in calendar 2022 — Season Six from January to April and Season Seven from August to November —
        so a season here is identified by name rather than by year. Disposals, tackles, contested possessions and metres gained
        are recorded for every AFLW season, which is not true of the AFL record before the 1960s.
        {current && (
          <>
            {' '}The {current.displayLabel} season is still being played: {formatNumber(current.playedCount)} of{' '}
            {formatNumber(current.fixtureCount)} fixtures have been completed.
          </>
        )}
      </p>
    </div>
  );
}
