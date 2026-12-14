// components | Stats Desk P6 AFLW home sections: vault ledger, leaders, browse cards and the try chips
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';
import type { ReactElement } from 'react';

import { StatValue } from '@/components/site-design/primitives/StatValue';
import { SdCards, type SdCardItem } from '@/components/site-design/stats-desk/pages/sd-p4-parts';
import type { P6LeaderRow, P6SeasonSummary, P6VaultRow } from '@/components/site-design/stats-desk/pages/sd-p6-parts';
import {
  aflwMatchPath, aflwPlayerPath, aflwSeasonPath, formatDate, formatNumber,
} from '@/lib/format';

const BROWSE: { href: string; title: string; meta: string }[] = [
  { href: '/aflw/players', title: 'Players', meta: 'Career profiles, season totals and match logs' },
  { href: '/aflw/clubs', title: 'Clubs', meta: 'Records, premierships and season-by-season finishes' },
  { href: '/aflw/seasons', title: 'Seasons', meta: 'Ladders, fixtures, results and premiers' },
  { href: '/aflw/venues', title: 'Venues', meta: 'Every ground the competition has used' },
  { href: '/aflw/match-search', title: 'Match Search', meta: 'Every match by scoreline, club and season' },
  { href: '/', title: 'AFL', meta: 'The men’s record, from 1897' },
];

/** The browse cards: each is one hooked row keyed by its href without the leading slash (`afl` for the AFL front page). */
export function BrowseCards(): ReactElement {
  const cards: SdCardItem[] = BROWSE.map((item) => ({
    row: item.href.replace(/^\//, '') || 'afl',
    href: item.href,
    title: item.title,
    meta: item.meta,
  }));
  return (
    <nav aria-label="Browse">
      <SdCards table="browse" cards={cards} />
    </nav>
  );
}

/** "Try" links, each a hooked row keyed by its full href; the latest season is named by its own label. */
export function TryChips({ latest }: { latest: P6SeasonSummary | undefined }): ReactElement {
  const chips = [
    { href: '/aflw/players?sort=goals', label: 'Leading goalkickers' },
    ...(latest ? [{ href: aflwSeasonPath(latest.seasonKey), label: latest.displayLabel }] : []),
    { href: '/aflw/players?sort=disposals', label: 'Most disposals' },
    { href: '/aflw/clubs', label: 'Every club' },
  ];
  return (
    <p className="ds-try" data-ds-table="chips">
      <span className="ds-try-label">Try</span>
      {chips.map((chip) => (
        <Link key={chip.href} className="ds-chip" href={chip.href} data-ds-row={chip.href}>{chip.label}</Link>
      ))}
    </p>
  );
}

/** One earlier meeting per club pairing: the fixture and its note on the left, the score and when on the right. */
export function VaultLedger({ vault }: { vault: P6VaultRow[] }): ReactElement {
  if (vault.length === 0) return <p className="ds-muted">No earlier meetings to draw from.</p>;
  return (
    <ul className="ds-ledger" data-ds-table="vault">
      {vault.map((m) => (
        <li key={m.latestKey} data-ds-row={encodeURIComponent(m.matchKey)}>
          <span className="ds-ledger-main">
            <span data-ds-col="fixture" data-ds-kind="text">
              <Link href={aflwMatchPath(m.matchKey)}>{m.homeClubName} v {m.awayClubName}</Link>
            </span>
            <span className="ds-muted" data-ds-col="note" data-ds-kind="text">
              {formatNumber(m.meetings)} meetings · {m.seasonLabel}
            </span>
          </span>
          <span className="ds-ledger-figures">
            <span className="ds-ledger-score" data-ds-col="score" data-ds-kind="text">{m.homeScore}–{m.awayScore}</span>
            <span className="ds-muted" data-ds-col="when" data-ds-kind="text">
              {m.roundCode} · {formatDate(m.matchDate)}
            </span>
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Career leaders in the chosen category, each with a thin bar drawn to scale against the largest value (`top`). */
export function LeaderLedger({ leaders, top }: { leaders: P6LeaderRow[]; top: number }): ReactElement {
  return (
    <ul className="ds-ledger ds-p6-leaders" data-ds-table="leaders">
      {leaders.map((p) => (
        <li key={p.slug} data-ds-row={encodeURIComponent(p.slug)}>
          <span className="ds-ledger-main">
            <span data-ds-col="player" data-ds-kind="text">
              <Link href={aflwPlayerPath(p.slug)}>{p.displayName}</Link>
            </span>
          </span>
          <span className="ds-ledger-figures">
            <span className="ds-ledger-score" data-ds-col="value" data-ds-kind="stat">
              <StatValue value={p.value} glyph="nr" />
            </span>
          </span>
          <span className="ds-p4-bar" aria-hidden="true">
            <span style={{ width: top > 0 ? `${(p.value / top) * 100}%` : '0%' }} />
          </span>
        </li>
      ))}
    </ul>
  );
}
