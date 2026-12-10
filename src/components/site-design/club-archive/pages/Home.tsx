// components | Club Archive home page presentation: catalogue hero, own search, ledger sections
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';
import type { ReactNode } from 'react';

import { HomeRecordPanel } from '@/components/HomeRecordPanel';
import { JsonLd } from '@/components/JsonLd';
import { CaSection, Kicker } from '@/components/site-design/club-archive/pages/parts';
import type { HomeDesignProps } from '@/components/site-design/pages/types';
import { formatDate, formatNumber, formatRoundShort, matchPath, seasonPath } from '@/lib/format';
import { homeSectionRows, type HomeSectionId } from '@/lib/site-settings';
import { BROWSE_SECTIONS } from '@/lib/site-nav-model';

const SEARCH_ID = 'ds-ca-home-q';

/**
 * The home field's placeholder: the design's own short prompt, the same string at every width.
 * The visible label above the field already reads "Find a club, person or season", so the
 * placeholder is a terse echo that fits a 320px phone's field (about 18 characters at 17px) and
 * never needs an ellipsis. The admin-configured `searchPlaceholders` are not used here (P2-F8).
 */
const HOME_PLACEHOLDER = 'Name, club, season';

/**
 * `/` in the Club Archive design (AFLDB-ISSUE-388 P2). Every Classic section appears, in the
 * Classic order and only when it is in `visible` (a hidden section was never loaded): the
 * figures strip, "From the vault", "Record of the week" and "Browse the record". The hero is
 * a catalogue line, the Classic `h1` and sentence, and the page's own search form (GET
 * `/search`, `q`, a visible submit button, no JavaScript needed).
 *
 * Dropped (declared): the rotating placeholder and its animation and the admin-configured
 * placeholder strings (the field shows the design's own static short prompt, `HOME_PLACEHOLDER`,
 * because a configured string is too long for a phone's field: P2-F8), the autofocus, the board's "Clubs of today" and "Former
 * clubs" lists and its catalogue cards (no such data reaches the page: plan I-3), the
 * photograph plate (I-10) and the "AFLDB Round" tag (the data carries no second round number).
 */
export function ClubArchiveHome({
  visible,
  overview,
  vault,
  homeRecord,
  websiteSchema,
}: HomeDesignProps) {
  const sections: Record<HomeSectionId, ReactNode> = {
    stats: (
      <dl className="ds-ca-figures" aria-label="The archive in figures">
        <div className="ds-ca-figure">
          <dt>Players</dt>
          <dd>{formatNumber(overview.players)}</dd>
        </div>
        <div className="ds-ca-figure">
          <dt>Matches</dt>
          <dd>{formatNumber(overview.matches)}</dd>
        </div>
        <div className="ds-ca-figure">
          <dt>Seasons</dt>
          <dd>{formatNumber(overview.seasons)}</dd>
        </div>
        <div className="ds-ca-figure">
          <dt>Player games</dt>
          <dd>{formatNumber(overview.playerGames)}</dd>
        </div>
      </dl>
    ),

    vault: (
      <CaSection
        id="ca-vault"
        title="From the vault"
        note={<Link href={seasonPath(overview.lastSeason)}>All {overview.lastSeason} →</Link>}
      >
        <p className="ds-ca-lede-small">
          The clubs that met in the most recent round, each shown one earlier meeting drawn at
          random from the {overview.seasons} seasons behind it.
        </p>
        {vault.length === 0 ? (
          <p className="ds-ca-absent">No earlier meetings to draw from.</p>
        ) : (
          <ul className="ds-ca-ledger">
            {vault.map((m) => (
              <li className="ds-ca-ledger-row" key={m.latestId}>
                <span className="ds-ca-ledger-main">
                  <Link className="ds-ca-fixture" href={matchPath(m.id)}>
                    {m.homeName} v {m.awayName}
                  </Link>
                  <span className="ds-ca-ledger-note">
                    {formatNumber(m.meetings)} meetings · last met {m.latestSeason}
                  </span>
                </span>
                <span className="ds-ca-ledger-figures">
                  <span className="ds-ca-score">{m.homeScore}–{m.awayScore}</span>
                  <span className="ds-ca-when">
                    {formatRoundShort(m.roundType, m.roundNumber)} · {formatDate(m.matchDate)}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </CaSection>
    ),

    record: (
      <div className="ds-ca-section ds-ca-record">
        <HomeRecordPanel result={homeRecord} />
      </div>
    ),

    browse: (
      <CaSection id="ca-browse" title="Browse the record">
        <nav className="ds-ca-cards" aria-label="Browse">
          {BROWSE_SECTIONS.map((item) => (
            <Link key={item.href} href={item.href} className="ds-ca-card">
              <h3 className="ds-ca-card-title">{item.label}</h3>
              <span className="ds-ca-card-meta">{item.meta}</span>
            </Link>
          ))}
        </nav>
      </CaSection>
    ),
  };

  return (
    <div className="ds-page" data-ds-page="home">
      <JsonLd data={websiteSchema} />

      <header className="ds-ca-head ds-ca-hero">
        <Kicker>
          Archive of VFL/AFL football · {overview.firstSeason}–{overview.lastSeason}
        </Kicker>
        <h1>{`Every player. Every game. Since ${overview.firstSeason}.`}</h1>
        <p className="ds-ca-lede">
          One line of enquiry for {overview.seasons} seasons of the VFL and AFL. Type a name, a
          club, a ground, a season, a round or an award.
        </p>

        <form
          className="ds-ca-home-search"
          role="search"
          aria-label="Search the archive"
          action="/search"
          method="get"
          data-ds-home-search=""
        >
          <label className="ds-ca-field-label" htmlFor={SEARCH_ID}>Find a club, person or season</label>
          <div className="ds-ca-home-field">
            <input
              id={SEARCH_ID}
              className="ds-ca-home-input"
              type="search"
              name="q"
              autoComplete="off"
              placeholder={HOME_PLACEHOLDER}
            />
            <button type="submit" className="ds-ca-button">Search</button>
          </div>
        </form>

        <p className="ds-ca-try">
          <span className="ds-ca-try-label">Try</span>
          <Link href="/search?q=Michael+Tuck">Michael Tuck</Link>
          <Link href={seasonPath(1989)}>The 1989 season</Link>
          <Link href="/records/most-goals">Most career goals</Link>
          <Link href="/records/most-disposals-in-a-game">Most disposals in a match</Link>
        </p>
      </header>

      {homeSectionRows(visible).map((row) => (
        row.length > 1 ? (
          <div className="ds-ca-split" key={row.join()}>
            {row.map((id) => <div key={id}>{sections[id]}</div>)}
          </div>
        ) : (
          <div key={row[0]}>{sections[row[0]]}</div>
        )
      ))}
    </div>
  );
}
