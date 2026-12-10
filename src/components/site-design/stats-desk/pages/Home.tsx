// components | Stats Desk home presentation: search first, then the visible sections
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';
import { Fragment } from 'react';

import { HomeRecordPanel } from '@/components/HomeRecordPanel';
import { JsonLd } from '@/components/JsonLd';
import type { HomeDesignProps } from '@/components/site-design/pages/types';
import { NotRecordedKey } from '@/components/site-design/primitives/NotRecordedKey';
import {
  formatDate,
  formatNumber,
  formatRoundShort,
  matchPath,
  seasonPath,
} from '@/lib/format';
import { homeSectionRows, type HomeSectionId } from '@/lib/site-settings';
import { BROWSE_SECTIONS } from '@/lib/site-nav-model';

/** The home box's placeholder: the same short text as the header box, so one string fits every width (V-4; the E9 capture measures it). */
const SEARCH_PLACEHOLDER = 'Search or ask a question';

const TRY_LINKS: { href: string; label: string }[] = [
  { href: '/search?q=Michael+Tuck', label: 'Michael Tuck' },
  { href: seasonPath(1989), label: 'The 1989 season' },
  { href: '/records/most-goals', label: 'Most career goals' },
  { href: '/records/most-disposals-in-a-game', label: 'Most disposals in a match' },
];

/**
 * Stats Desk home (AFLDB-ISSUE-388 P2, SPEC section 3 "Search AFLDB"): the Classic `h1` and tagline over its own
 * search box (plain GET to `/search`, a visible submit button, no script), the "try" links, then only the sections
 * the page says are `visible`, in order, adjacent panels side by side. The counts are the page's own overview.
 * Dropped from the board: the result list and the Players / Any club / Any era filter chips (no query runs on the
 * home page), and the SAMPLE record rows (the record panel is Classic's own component over the loaded record).
 */
export function StatsDeskHome({ visible, overview, vault, homeRecord, websiteSchema }: HomeDesignProps) {
  const sections: Record<HomeSectionId, React.ReactNode> = {
    stats: (
      <dl className="ds-home-counts">
        <div className="ds-stat">
          <dt>Players</dt>
          <dd>{formatNumber(overview.players)}</dd>
        </div>
        <div className="ds-stat">
          <dt>Matches</dt>
          <dd>{formatNumber(overview.matches)}</dd>
        </div>
        <div className="ds-stat">
          <dt>Seasons</dt>
          <dd>{formatNumber(overview.seasons)}</dd>
        </div>
        <div className="ds-stat">
          <dt>Player games</dt>
          <dd>{formatNumber(overview.playerGames)}</dd>
        </div>
      </dl>
    ),

    vault: (
      <section className="ds-panel" aria-labelledby="ds-home-vault">
        <div className="ds-section-head">
          <h2 id="ds-home-vault">From the vault</h2>
          <Link href={seasonPath(overview.lastSeason)}>All {overview.lastSeason} →</Link>
        </div>
        <p className="ds-section-note">
          The clubs that met in the most recent round, each shown one earlier
          meeting drawn at random from the {overview.seasons} seasons behind it.
        </p>
        {vault.length === 0 ? (
          <p className="ds-muted">No earlier meetings to draw from.</p>
        ) : (
          <ul className="ds-ledger">
            {vault.map((m) => (
              <li key={m.latestId}>
                <span className="ds-ledger-main">
                  <Link href={matchPath(m.id)}>{m.homeName} v {m.awayName}</Link>
                  <span className="ds-muted">
                    {formatNumber(m.meetings)} meetings · last met {m.latestSeason}
                  </span>
                </span>
                <span className="ds-ledger-figures">
                  <span className="ds-ledger-score">{m.homeScore}–{m.awayScore}</span>
                  <span className="ds-muted">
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
      <div className="ds-panel ds-record">
        <HomeRecordPanel result={homeRecord} />
      </div>
    ),

    browse: (
      <section className="ds-panel" aria-labelledby="ds-home-browse">
        <h2 id="ds-home-browse">Browse the record</h2>
        <nav aria-label="Browse">
          <ul className="ds-browse">
            {BROWSE_SECTIONS.map((item) => (
              <li key={item.href}>
                <Link href={item.href}>{item.label}</Link>
                <span className="ds-muted">{item.meta}</span>
              </li>
            ))}
          </ul>
        </nav>
      </section>
    ),
  };

  return (
    <div className="ds-page" data-ds-page="home">
      <JsonLd data={websiteSchema} />

      <section className="ds-home-hero">
        <h1>{`Every player. Every game. Since ${overview.firstSeason}.`}</h1>
        <p className="ds-subline">
          One line of enquiry for {overview.seasons} seasons of the VFL and AFL.
          Type a name, a club, a ground, a season, a round or an award.
        </p>

        <form className="ds-home-search" role="search" action="/search" method="get" data-ds-home-search="">
          <label htmlFor="ds-home-q" className="visually-hidden">
            Search players, clubs, seasons or ask a question
          </label>
          <input
            id="ds-home-q"
            name="q"
            type="search"
            autoComplete="off"
            placeholder={SEARCH_PLACEHOLDER}
          />
          <button type="submit" className="ds-primary-button">Search</button>
        </form>

        <p className="ds-try">
          <span className="ds-try-label">Try</span>
          {TRY_LINKS.map((t) => (
            <Link key={t.href} className="ds-chip" href={t.href}>{t.label}</Link>
          ))}
        </p>
      </section>

      {homeSectionRows(visible).map((row) => (
        row.length > 1 ? (
          <div className="ds-home-row" key={row.join()}>
            {row.map((id) => <Fragment key={id}>{sections[id]}</Fragment>)}
          </div>
        ) : (
          <Fragment key={row[0]}>{sections[row[0]]}</Fragment>
        )
      ))}

      <div className="ds-legend">
        <NotRecordedKey glyph="nr" />
      </div>
    </div>
  );
}
