// components | Footy Record player honours list presentation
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
 * The honours Classic lists, entry for entry and in Classic's order: Hall of Fame, first-kick goal,
 * All-Australian, awards, Rising Star, honour teams, captaincies. The page only renders this when
 * `honours.total > 0`.
 */
export function FrHonours({
  honours,
  captaincyByClub,
}: {
  honours: PlayerHonours;
  captaincyByClub: ReadonlyMap<string, { name: string; seasons: number[] }>;
}) {
  const risingStarNominations = honours.nominations;
  const risingStarWin = risingStarNominations.find((n) => n.isWinner);
  const kick = honours.firstKickGoal;

  return (
    <ul className="ds-fr-honours">
      {honours.hallOfFame && (
        <li>
          <strong>Australian Football Hall of Fame</strong>
          {honours.hallOfFame.inductedYear ? ` — inducted ${honours.hallOfFame.inductedYear}` : ''}
          {honours.hallOfFame.isLegend && (
            <>
              {'. '}
              <strong>Legend</strong>
              {honours.hallOfFame.legendYear ? ` (${honours.hallOfFame.legendYear})` : ''}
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
          {kick.roundRaw
            ? (() => {
                // The source's round, plus AFLDB's where they differ (AFLDB-ISSUE-384).
                const aside = aflDbRoundAside(kick.roundRaw, kick.matchRoundNumber);
                return `Round ${kick.roundRaw}${aside ? ` (${aside})` : ''}, `;
              })()
            : ''}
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

      {risingStarNominations.length > 0 && (
        <li>
          <strong>
            <Link href={awardPath('rising-star')}>Rising Star</Link>
            {risingStarWin ? ' winner' : ' nominee'}
          </strong>
          {' — '}
          {risingStarNominations.map((n, i) => (
            <span key={`${n.season}-${n.roundNumber}`}>
              <Link href={awardSeasonPath('rising-star', n.season)}>
                {n.season}
                {n.roundNumber ? ` R${n.roundNumber}` : ''}
              </Link>
              {i < risingStarNominations.length - 1 ? ', ' : ''}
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
