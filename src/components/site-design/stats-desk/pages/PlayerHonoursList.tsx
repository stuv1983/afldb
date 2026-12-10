// components | Stats Desk honours list for the player profile, the Classic entries in the same order
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import type { PlayerHonours } from '@/components/site-design/pages/types';
import {
  aflDbRoundAside,
  awardPath,
  awardSeasonPath,
  clubPath,
  formatSpan,
  honourTeamPath,
} from '@/lib/format';
import { honourTeamSlug } from '@/lib/slugs';

/**
 * The Honours panel body: every entry Classic's profile lists, same order, same wording (hall of fame, first-kick
 * goal, All-Australian, awards, Rising Star, honour teams, captaincies by club). Plain data in, no query.
 */
export function PlayerHonoursList({
  honours,
  captaincyByClub,
}: {
  honours: PlayerHonours;
  captaincyByClub: Map<string, { name: string; seasons: number[] }>;
}) {
  const nominations = honours.nominations;
  const risingStarWin = nominations.find((n) => n.isWinner);
  const kick = honours.firstKickGoal;
  const fame = honours.hallOfFame;

  return (
    <ul className="ds-honours">
      {fame && (
        <li>
          <strong>Australian Football Hall of Fame</strong>
          {fame.inductedYear ? ` — inducted ${fame.inductedYear}` : ''}
          {fame.isLegend && (
            <>
              {'. '}
              <strong>Legend</strong>
              {fame.legendYear ? ` (${fame.legendYear})` : ''}
            </>
          )}
          {' · '}
          <Link href="/hall-of-fame">Hall of Fame</Link>
        </li>
      )}

      {kick && (
        <li>
          <strong>
            <Link href="/records/first-kick-goal">
              {kick.consecutiveGoalKicks > 1
                ? `Goal with each of their first ${kick.consecutiveGoalKicks} VFL/AFL kicks`
                : 'Goal with their first VFL/AFL kick'}
            </Link>
          </strong>
          {' — '}
          {kick.roundRaw ? roundText(kick.roundRaw, kick.matchRoundNumber) : ''}
          {kick.season}
          {kick.clubSlug && kick.clubName && (
            <>
              {' · '}
              <Link href={clubPath(kick.clubSlug)}>{kick.clubName}</Link>
            </>
          )}
          {kick.opponentSlug && kick.opponentName && (
            <>
              {' v '}
              <Link href={clubPath(kick.opponentSlug)}>{kick.opponentName}</Link>
            </>
          )}
          {kick.noFurtherCareerKicks
            ? '. The only kick of their career.'
            : kick.noFurtherCareerGoals
              ? '. The only goal of their career.'
              : ''}
        </li>
      )}

      {honours.allAustralian.length > 0 && (
        <li>
          <strong>All-Australian ×{honours.allAustralian.length}</strong>
          {' — '}
          {honours.allAustralian.map((a, i) => (
            <span key={a.season}>
              <Link href={awardSeasonPath('all-australian', a.season)}>{a.season}</Link>
              {a.isCaptain && ' (c)'}
              {i < honours.allAustralian.length - 1 ? ', ' : ''}
            </span>
          ))}
        </li>
      )}

      {honours.awards.map((a) => (
        <li key={a.slug}>
          <strong>
            <Link href={awardPath(a.slug)}>{a.name}</Link>
            {a.wins > 1 ? ` ×${a.wins}` : ''}
          </strong>
          {a.competition ? ` (${a.competition})` : ''} — {a.seasons}
        </li>
      ))}

      {nominations.length > 0 && (
        <li>
          <strong>
            <Link href={awardPath('rising-star')}>Rising Star</Link>
            {risingStarWin ? ' winner' : ' nominee'}
          </strong>
          {' — '}
          {nominations.map((n, i) => (
            <span key={`${n.season}-${n.roundNumber}`}>
              <Link href={awardSeasonPath('rising-star', n.season)}>
                {n.season}
                {n.roundNumber ? ` R${n.roundNumber}` : ''}
              </Link>
              {i < nominations.length - 1 ? ', ' : ''}
            </span>
          ))}
        </li>
      )}

      {honours.honourTeams.map((t) => (
        <li key={t.teamName}>
          <strong>
            <Link href={honourTeamPath(honourTeamSlug(t.teamName))}>{t.teamName}</Link>
          </strong>
          {t.position ? ` — ${t.position}` : ''}
        </li>
      ))}

      {[...captaincyByClub.entries()].map(([slug, entry]) => (
        <li key={slug}>
          <strong>
            Captain, <Link href={clubPath(slug)}>{entry.name}</Link>
          </strong>
          {' — '}
          {formatSpan(entry.seasons[0], entry.seasons.at(-1)!)}
          {` (${entry.seasons.length} ${entry.seasons.length === 1 ? 'season' : 'seasons'})`}
        </li>
      ))}
    </ul>
  );
}

/** The source's round, plus AFLDB's where they differ (AFLDB-ISSUE-384); shown as written, never invented. */
function roundText(roundRaw: string, matchRoundNumber: number | null): string {
  const aside = aflDbRoundAside(roundRaw, matchRoundNumber);
  return `Round ${roundRaw}${aside ? ` (${aside})` : ''}, `;
}
