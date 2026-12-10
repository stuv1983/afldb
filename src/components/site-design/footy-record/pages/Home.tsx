// components | Footy Record home page presentation: programme front page
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';
import { Fragment, type ReactNode } from 'react';

import { HomeRecordPanel } from '@/components/HomeRecordPanel';
import { JsonLd } from '@/components/JsonLd';
import type { HomeDesignProps } from '@/components/site-design/pages/types';
import { formatDate, formatNumber, formatRoundShort, matchPath, seasonPath } from '@/lib/format';
import { homeSectionRows, type HomeSectionId } from '@/lib/site-settings';
import { BROWSE_SECTIONS } from '@/lib/site-nav-model';

/** The same prompt as the masthead search; width and padding keep it whole at 390, 834 and 1440 (V-4). */
const SEARCH_PLACEHOLDER = 'Find a player or ask a question';

/**
 * The Footy Record front page (AFLDB-ISSUE-388 P2). Every section Classic shows appears here, in the
 * order and visibility the page was given (`visible`); hidden sections were never loaded. The
 * page's own search box is a plain GET form to `/search` (no JavaScript), so the admin's rotating
 * placeholders, interval and animation are not used here (declared dropped).
 */
export function FootyRecordHome({
  visible,
  overview,
  vault,
  homeRecord,
  websiteSchema,
}: HomeDesignProps) {
  const sections: Record<HomeSectionId, ReactNode> = {
    stats: (
      <dl className="ds-fr-figures ds-fr-home-figures" data-ds-home-figures="">
        {[
          ['Players', overview.players],
          ['Matches', overview.matches],
          ['Seasons', overview.seasons],
          ['Player games', overview.playerGames],
        ].map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{formatNumber(value as number)}</dd>
          </div>
        ))}
      </dl>
    ),

    vault: (
      <section className="ds-fr-panel" aria-labelledby="ds-fr-vault-title">
        <div className="ds-fr-panel-head">
          <h2 id="ds-fr-vault-title">From the vault</h2>
          <Link href={seasonPath(overview.lastSeason)}>All {overview.lastSeason} →</Link>
        </div>
        <p className="ds-fr-panel-lede">
          The clubs that met in the most recent round, each shown one earlier meeting drawn at
          random from the {overview.seasons} seasons behind it.
        </p>
        {vault.length === 0 ? (
          <p className="ds-fr-muted">No earlier meetings to draw from.</p>
        ) : (
          <ul className="ds-fr-ledger">
            {vault.map((m) => (
              <li key={m.latestId}>
                <span className="ds-fr-ledger-main">
                  <Link href={matchPath(m.id)}>{m.homeName} v {m.awayName}</Link>
                  <span className="ds-fr-ledger-note">
                    {formatNumber(m.meetings)} meetings · last met {m.latestSeason}
                  </span>
                </span>
                <span className="ds-fr-ledger-figures">
                  <span className="ds-fr-ledger-score">{m.homeScore}–{m.awayScore}</span>
                  <span className="ds-fr-ledger-when">
                    {formatRoundShort(m.roundType, m.roundNumber)} · {formatDate(m.matchDate)}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    ),

    record: (
      <div className="ds-fr-panel ds-fr-record">
        <HomeRecordPanel result={homeRecord} />
      </div>
    ),

    browse: (
      <section className="ds-fr-panel" aria-labelledby="ds-fr-browse-title">
        <div className="ds-fr-panel-head">
          <h2 id="ds-fr-browse-title">Browse the record</h2>
        </div>
        <nav aria-label="Browse">
          <ul className="ds-fr-browse">
            {BROWSE_SECTIONS.map((item) => (
              <li key={item.href}>
                <Link className="ds-fr-browse-link" href={item.href}>
                  <span className="ds-fr-browse-label">{item.label}</span>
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
    <div className="ds-page ds-fr-home" data-ds-page="home">
      <JsonLd data={websiteSchema} />

      <header className="ds-fr-hero">
        <p className="ds-fr-kicker">
          {overview.seasons} seasons · {overview.firstSeason}–{overview.lastSeason}
        </p>
        <h1>{`Every player. Every game. Since ${overview.firstSeason}.`}</h1>
        <p className="ds-fr-lede">
          One line of enquiry for {overview.seasons} seasons of the VFL and AFL. Type a name, a
          club, a ground, a season, a round or an award.
        </p>

        <form
          className="ds-fr-home-search"
          role="search"
          aria-label="Search the record"
          action="/search"
          method="get"
          data-ds-home-search=""
        >
          <label className="ds-fr-home-search-label" htmlFor="ds-fr-home-q">
            Search players, clubs, seasons or ask a question
          </label>
          <div className="ds-fr-home-search-row">
            <input
              id="ds-fr-home-q"
              name="q"
              type="search"
              autoComplete="off"
              placeholder={SEARCH_PLACEHOLDER}
            />
            <button type="submit" className="ds-fr-home-search-go">Search</button>
          </div>
        </form>

        <div className="ds-fr-try">
          <span className="ds-fr-try-label">Try</span>
          <ul>
            <li><Link className="ds-fr-chip" href="/search?q=Michael+Tuck">Michael Tuck</Link></li>
            <li><Link className="ds-fr-chip" href={seasonPath(1989)}>The 1989 season</Link></li>
            <li><Link className="ds-fr-chip" href="/records/most-goals">Most career goals</Link></li>
            <li><Link className="ds-fr-chip" href="/records/most-disposals-in-a-game">Most disposals in a match</Link></li>
          </ul>
        </div>

        <div className="ds-fr-actions">
          <Link className="ds-fr-button" href={seasonPath(overview.lastSeason)}>
            Open the {overview.lastSeason} season
          </Link>
          <Link className="ds-fr-button ds-fr-button-quiet" href="/seasons">All seasons</Link>
        </div>
      </header>

      {homeSectionRows(visible).map((row) => (
        row.length > 1 ? (
          <div className="ds-fr-home-row" key={row.join()}>
            {row.map((id) => <div className="ds-fr-home-col" key={id}>{sections[id]}</div>)}
          </div>
        ) : (
          <Fragment key={row[0]}>{sections[row[0]]}</Fragment>
        )
      ))}
    </div>
  );
}
