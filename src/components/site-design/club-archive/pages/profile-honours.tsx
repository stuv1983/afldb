// components | Club Archive player honours list, the Classic honours entries in catalogue ruling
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
 * The honours entries exactly as the Classic page words them (hall of fame, first-kick goal,
 * All-Australian, awards, Rising Star, honour teams, captaincies), as a ruled list. The
 * first-kick goal keeps the page's AFLDB-ISSUE-384 round aside ("Round 2 (AFLDB R3)" style):
 * the source's round, plus AFLDB's where they differ.
 */
export function HonoursList({
  honours,
  captaincyByClub,
}: {
  honours: PlayerHonours;
  captaincyByClub: Map<string, { name: string; seasons: number[] }>;
}) {
  const risingStarNominations = honours.nominations;
  const risingStarWin = risingStarNominations.find((n) => n.isWinner);
  const firstKick = honours.firstKickGoal;

  return (
    <ul className="ds-ca-list">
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

      {firstKick && (
        <li>
          <strong>
            <Link href="/records/first-kick-goal">
              {firstKick.consecutiveGoalKicks > 1
                ? `Goal with each of their first ${firstKick.consecutiveGoalKicks} VFL/AFL kicks`
                : 'Goal with their first VFL/AFL kick'}
            </Link>
          </strong>
          {' — '}
          {firstKick.roundRaw
            ? (() => {
                const aside = aflDbRoundAside(firstKick.roundRaw, firstKick.matchRoundNumber);
                return `Round ${firstKick.roundRaw}${aside ? ` (${aside})` : ''}, `;
              })()
            : ''}
          {firstKick.season}
          {firstKick.clubSlug && firstKick.clubName && (
            <>
              {' · '}
              <Link href={clubPath(firstKick.clubSlug)}>{firstKick.clubName}</Link>
            </>
          )}
          {firstKick.opponentSlug && firstKick.opponentName && (
            <>
              {' v '}
              <Link href={clubPath(firstKick.opponentSlug)}>{firstKick.opponentName}</Link>
            </>
          )}
          {firstKick.noFurtherCareerKicks
            ? '. The only kick of their career.'
            : firstKick.noFurtherCareerGoals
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
