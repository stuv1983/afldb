// components | stats-desk AflwMatch presentation for the P6 route
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';
import type { ReactElement } from 'react';

import { Breadcrumbs } from '@/components/Breadcrumbs';
import type { AflwMatchDesignProps } from '@/components/site-design/pages/types-p6';
import { SdHead, SdNotice } from '@/components/site-design/stats-desk/pages/sd-p4-parts';
import { scoringColumns, teamSheetColumns } from '@/components/site-design/stats-desk/pages/sd-p6-match';
import {
  P6Fig, P6Section, P6Strip, P6Table,
} from '@/components/site-design/stats-desk/pages/sd-p6-parts';
import { aflwClubLabel, aflwMatchTitle } from '@/lib/aflw-club-label';
import { aflwClubPath, formatDateLong, formatRound, formatScore } from '@/lib/format';

/**
 * `/aflw/matches/[key]` in Stats Desk (AFLDB-ISSUE-388 P6): Classic's trail, `h1`, subtitle, the scoreboard strip
 * (each side's score over its club link, then the margin or `Draw`), Classic's notice, one team sheet per side and the
 * scoring progression, in Classic's default order (the reorder control is not offered in a design). The scoring panel
 * opens closed, as Classic's does. The scorer column exists only for a match whose source names its scorers; there a
 * blank scorer reads "not recorded" with the key, never zero. Metres gained and fantasy points keep their minus.
 */
export function StatsDeskAflwMatch({
  match, players, scoring, teams, namesScorers, periodLabels, breadcrumbs,
}: AflwMatchDesignProps): ReactElement {
  const hasBlankScorer = namesScorers && scoring.some((event) => event.playerName === '');
  const caption = namesScorers
    ? 'Every score in order, as published.'
    : 'Every score in order. This source stops naming its scorers after 2021 and names only the club, so the scorer column is empty by omission rather than unrecorded.';

  return (
    <div className="ds-page" data-ds-page="aflw-match">
      <div className="ds-crumbs">
        <Breadcrumbs items={breadcrumbs} />
      </div>

      <SdHead
        title={aflwMatchTitle(match)}
        subline={[
          formatDateLong(match.matchDate) + (match.matchTime ? ` · ${match.matchTime}` : ''),
          formatRound(match.roundType, match.roundNumber, match.roundCode),
          match.venueName + (match.weatherRaw ? ` · ${match.weatherRaw}` : ''),
        ].join(' · ')}
      />

      <P6Strip table="scoreboard" row="summary">
        <P6Fig
          label={<Link href={aflwClubPath(match.homeTeamCode)}>{aflwClubLabel(match.homeClubName, 'home')}</Link>}
          labelCol="homeLabel"
          col="home"
          kind="text"
        >
          {formatScore(match.homeGoals, match.homeBehinds, match.homeScore)}
        </P6Fig>
        <P6Fig
          label={<Link href={aflwClubPath(match.awayTeamCode)}>{aflwClubLabel(match.awayClubName, 'away')}</Link>}
          labelCol="awayLabel"
          col="away"
          kind="text"
        >
          {formatScore(match.awayGoals, match.awayBehinds, match.awayScore)}
        </P6Fig>
        <P6Fig
          label={match.result === 'draw' ? 'Result' : 'Margin (points)'}
          labelCol="marginLabel"
          col="margin"
          kind="text"
        >
          {match.result === 'draw' ? 'Draw' : `${match.margin}`}
        </P6Fig>
      </P6Strip>

      <SdNotice>
        Attendance and umpires are not published by this source, so they are absent rather than recorded as zero.
      </SdNotice>

      <div className="ds-board">
        {teams.map((team, index) => {
          const sheet = players.filter((player) => player.teamCode === team.code);
          const id = `team-sheet-${encodeURIComponent(team.code)}`;
          const teamName = aflwClubLabel(team.name, index === 0 ? 'home' : 'away');
          return (
            <P6Section key={team.code} anchor={id} title={`${teamName} — team sheet`} note={`${sheet.length} players`}>
              <P6Table
                name={id}
                ariaLabel={`${teamName} team sheet`}
                columns={teamSheetColumns}
                rows={sheet}
                rowKey={(player) => encodeURIComponent(player.playerSlug)}
              />
            </P6Section>
          );
        })}

        <P6Section anchor="scoring-progression" title="Scoring progression" note={`${scoring.length} scores`} defaultOpen={false}>
          <P6Table
            name="scoring-progression"
            ariaLabel="AFLW scoring progression"
            caption={caption}
            columns={scoringColumns(namesScorers, periodLabels, match)}
            rows={scoring}
            rowKey={(_event, index) => String(index + 1)}
            glyphKey={hasBlankScorer}
          />
        </P6Section>
      </div>
    </div>
  );
}
