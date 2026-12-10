// components | Footy Record clubs index presentation: a programme page of club cards
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import type { ClubsIndexDesignProps } from '@/components/site-design/pages/types';
import { clubPath, formatSpan } from '@/lib/format';

import { FrClubTag } from './fr-parts';

/**
 * `/clubs` in Footy Record (AFLDB-ISSUE-388 P3): every club as Classic lists them (the page's own order), each a
 * lettered-tag card with its name, home state and span, and the compare link. Cards carry no statistic, so the
 * list hooks only its rows (`data-ds-row` is the club slug). Classic emits no breadcrumb here, so none is added.
 */
export function FootyRecordClubsIndex({ clubs, intro }: ClubsIndexDesignProps) {
  return (
    <div className="ds-page ds-fr-index" data-ds-page="clubs-index">
      <header className="ds-fr-masthead ds-fr-masthead-compact">
        <p className="ds-fr-kicker">The clubs</p>
        <h1>Clubs</h1>
        {intro && <p className="ds-fr-lede ds-fr-prewrap">{intro}</p>}
        <p className="ds-fr-links">
          <Link href="/clubs/compare">Compare clubs →</Link>
        </p>
      </header>

      <section className="ds-fr-section" aria-labelledby="ds-fr-clubs-title">
        <h2 id="ds-fr-clubs-title">Clubs</h2>
        {clubs.length === 0 ? (
          <div className="ds-fr-empty">
            <h3>No clubs found</h3>
          </div>
        ) : (
          <ul className="ds-fr-club-grid" data-ds-table="clubs">
            {clubs.map((club) => (
              <li key={club.id} data-ds-row={club.slug}>
                <Link className="ds-fr-club-card" href={clubPath(club.slug)}>
                  <FrClubTag slug={club.slug} />
                  <h3>{club.name}</h3>
                  <span className="ds-fr-club-meta">
                    {club.homeState} · {club.lastSeason ? formatSpan(club.firstSeason, club.lastSeason) : `from ${club.firstSeason}`}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
