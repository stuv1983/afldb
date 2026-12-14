// components | Club Archive P6 AFLW front page vault leaders chips browse sections
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import { P6Stat, P6Strip, routeKey } from '@/components/site-design/club-archive/pages/p6-parts';
import { CaSection } from '@/components/site-design/club-archive/pages/parts';
import { Notice } from '@/components/site-design/club-archive/pages/p3-parts';
import type { AflwHomeDesignProps } from '@/components/site-design/pages/types-p6';
import { StatValue } from '@/components/site-design/primitives/StatValue';
import { aflwMatchPath, aflwPlayerPath, aflwSeasonPath, formatDate, formatNumber } from '@/lib/format';

/** The four counts of the front page, as Classic's strip prints them (typed counts: a zero would print `0`). */
export function OverviewStrip({ overview }: Pick<AflwHomeDesignProps, 'overview'>) {
  return (
    <P6Strip id="overview" label="AFLW in figures">
      <P6Stat label="Players" col="players" value={overview.players} />
      <P6Stat label="Matches" col="matches" value={overview.matches} />
      <P6Stat label="Seasons" col="seasons" value={overview.seasons} />
      <P6Stat label="Player games" col="playerGames" value={overview.playerMatchRows} />
    </P6Strip>
  );
}

/** "From the vault": the latest round's pairings, each with one earlier meeting. Rows are keyed by the match the link names. */
export function VaultSection({ vault, latest, overview }: Pick<AflwHomeDesignProps, 'vault' | 'latest' | 'overview'>) {
  return (
    <CaSection
      id="aflw-vault"
      title="From the vault"
      note={latest ? <Link href={aflwSeasonPath(latest.seasonKey)}>All {latest.displayLabel} →</Link> : undefined}
    >
      <p className="ds-ca-lede-small">
        The clubs that met in the most recent round, each shown one earlier
        meeting drawn at random from the {overview.seasons} seasons behind it.
      </p>
      {vault.length === 0 ? (
        <p className="ds-ca-absent">No earlier meetings to draw from.</p>
      ) : (
        <ul className="ds-ca-ledger" data-ds-table="vault">
          {vault.map((m) => (
            <li className="ds-ca-ledger-row" key={m.latestKey} data-ds-row={routeKey(m.matchKey)}>
              <span className="ds-ca-ledger-main">
                <Link className="ds-ca-fixture" href={aflwMatchPath(m.matchKey)} data-ds-col="fixture" data-ds-kind="text">
                  {m.homeClubName} v {m.awayClubName}
                </Link>
                <span className="ds-ca-ledger-note" data-ds-col="note" data-ds-kind="text">
                  {formatNumber(m.meetings)} meetings · {m.seasonLabel}
                </span>
              </span>
              <span className="ds-ca-ledger-figures">
                <span className="ds-ca-score" data-ds-col="score" data-ds-kind="text">{m.homeScore}–{m.awayScore}</span>
                <span className="ds-ca-when" data-ds-col="when" data-ds-kind="text">
                  {m.roundCode} · {formatDate(m.matchDate)}
                </span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </CaSection>
  );
}

/** "Record of the week": the leaders of one career statistic, each a value and a rule drawn to scale against the top one. */
export function RecordSection({
  leaderCategory,
  leaders,
  firstYear,
  top,
}: Pick<AflwHomeDesignProps, 'leaderCategory' | 'leaders' | 'firstYear' | 'top'>) {
  return (
    <CaSection
      id="aflw-record"
      title="Record of the week"
      note={<Link href={`/aflw/players?sort=${leaderCategory.value}`}>All →</Link>}
    >
      <p className="ds-ca-lede-small">{leaderCategory.label}, every AFLW season from {firstYear}.</p>
      <ul className="ds-p6-meters" data-ds-table="leaders">
        {leaders.map((p) => (
          <li className="ds-p6-meter" key={p.slug} data-ds-row={routeKey(p.slug)}>
            <span className="ds-p6-meter-head">
              <Link href={aflwPlayerPath(p.slug)} data-ds-col="player" data-ds-kind="text">{p.displayName}</Link>
              <span className="ds-p6-meter-value" data-ds-col="value" data-ds-kind="stat">
                <StatValue value={p.value} glyph="not-rec" />
              </span>
            </span>
            <span className="ds-p6-meter-track" aria-hidden="true">
              <span className="ds-p6-meter-fill" style={{ width: top > 0 ? `${(p.value / top) * 100}%` : '0%' }} />
            </span>
          </li>
        ))}
      </ul>
    </CaSection>
  );
}

const BROWSE = [
  { href: '/aflw/players', title: 'Players', meta: 'Career profiles, season totals and match logs' },
  { href: '/aflw/clubs', title: 'Clubs', meta: 'Records, premierships and season-by-season finishes' },
  { href: '/aflw/seasons', title: 'Seasons', meta: 'Ladders, fixtures, results and premiers' },
  { href: '/aflw/venues', title: 'Venues', meta: 'Every ground the competition has used' },
  { href: '/aflw/match-search', title: 'Match Search', meta: 'Every match by scoreline, club and season' },
  { href: '/', title: 'AFL', meta: 'The men’s record, from 1897' },
] as const;

/** "Browse the record": six destinations. Each card is one hooked row keyed by its path (`afl` for the front page). */
export function BrowseSection() {
  return (
    <CaSection id="aflw-browse" title="Browse the record">
      <nav aria-label="Browse">
        <ul className="ds-ca-cards ds-ca-cards-wide" data-ds-table="browse">
          {BROWSE.map((item) => (
            <li key={item.href} data-ds-row={item.href.replace(/^\//, '') || 'afl'}>
              <Link className="ds-ca-card" href={item.href}>
                <h3 className="ds-ca-card-title">{item.title}</h3>
                <span className="ds-ca-card-meta">{item.meta}</span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </CaSection>
  );
}

/** The "Try" chips under the search field: each a row keyed by its link target. */
export function TryChips({ latest }: Pick<AflwHomeDesignProps, 'latest'>) {
  const chips = [
    { href: '/aflw/players?sort=goals', label: 'Leading goalkickers' },
    ...(latest ? [{ href: aflwSeasonPath(latest.seasonKey), label: latest.displayLabel }] : []),
    { href: '/aflw/players?sort=disposals', label: 'Most disposals' },
    { href: '/aflw/clubs', label: 'Every club' },
  ];
  return (
    <p className="ds-ca-try" data-ds-table="chips">
      <span className="ds-ca-try-label">Try</span>
      {chips.map((chip) => (
        <span key={chip.href} data-ds-row={chip.href}>
          <Link href={chip.href}>{chip.label}</Link>
        </span>
      ))}
    </p>
  );
}

/** Classic's closing notice, with the in-progress sentence only while a season is being played. */
export function HomeNotice({ current }: Pick<AflwHomeDesignProps, 'current'>) {
  return (
    <Notice>
      Two seasons were played in calendar 2022 — Season Six from January to April
      and Season Seven from August to November — so a season here is identified by
      name rather than by year. Disposals, tackles, contested possessions and
      metres gained are recorded for every AFLW season, which is not true of the
      AFL record before the 1960s.
      {current && (
        <>
          {' '}The {current.displayLabel} season is still being played:{' '}
          {formatNumber(current.playedCount)} of {formatNumber(current.fixtureCount)}{' '}
          fixtures have been completed.
        </>
      )}
    </Notice>
  );
}
