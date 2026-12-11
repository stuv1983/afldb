// components | Club Archive clubs index presentation: one catalogue card per club identity
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';
import type { ReactElement } from 'react';

import { CaSection } from '@/components/site-design/club-archive/pages/parts';
import { CaPageHead, EmptyState } from '@/components/site-design/club-archive/pages/p3-parts';
import type { ClubsIndexDesignProps } from '@/components/site-design/pages/types';
import { clubPath, formatSpan } from '@/lib/format';

/**
 * `/clubs` in the Club Archive design (AFLDB-ISSUE-388 P3): the Classic `h1`, the settings intro, the compare
 * link and one catalogue card per club IN `listClubs()` ORDER, each a Classic `h3` name with its state and span.
 * Every card is one club identity, filed by its slug: Footscray and the Western Bulldogs are two cards, never
 * merged by name. Classic emits no trail and no JSON-LD here, so the frame keeps the shell trail (R7-388-11).
 */
export function ClubArchiveClubsIndex({ clubs, intro }: ClubsIndexDesignProps): ReactElement {
  return (
    <div className="ds-page" data-ds-page="clubs-index" data-ds-shell-trail="">
      <CaPageHead kicker="Clubs · Every club and every name it has played under" title="Clubs">
        {intro ? <p className="ds-ca-lede ds-ca-prewrap">{intro}</p> : null}
        <p className="ds-ca-links">
          <Link href="/clubs/compare">Compare clubs →</Link>
        </p>
      </CaPageHead>

      <CaSection id="clubs" title="Clubs">
        {clubs.length === 0 ? (
          <EmptyState title="No clubs found" />
        ) : (
          <ul className="ds-ca-cards ds-ca-cards-wide" data-ds-table="clubs">
            {clubs.map((club) => (
              <li key={club.id} data-ds-row={club.slug}>
                <Link className="ds-ca-card" href={clubPath(club.slug)}>
                  <span className="ds-ca-card-label">{club.isCurrent ? 'Current club' : 'Former identity'}</span>
                  <h3 className="ds-ca-card-title">{club.name}</h3>
                  <span className="ds-ca-card-meta">
                    {club.homeState ? `${club.homeState} · ` : ''}
                    {club.lastSeason ? formatSpan(club.firstSeason, club.lastSeason) : `from ${club.firstSeason}`}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </CaSection>
    </div>
  );
}
