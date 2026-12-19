// components | club-archive AflwMatch presentation: one AFLW match record
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import { Breadcrumbs } from '@/components/Breadcrumbs';
import { Scoreboard, ScoringSection, TeamSheets } from '@/components/site-design/club-archive/pages/p6-match-parts';
import { CaPageHead, Notice } from '@/components/site-design/club-archive/pages/p3-parts';
import type { AflwMatchDesignProps } from '@/components/site-design/pages/types-p6';
import { aflwMatchTitle } from '@/lib/aflw-club-label';
import { formatDateLong, formatRound } from '@/lib/format';

/**
 * `/aflw/matches/[key]` in Club Archive (AFLDB-ISSUE-388 P6). The stub's `Breadcrumbs` stay (they carry the JSON-LD). The
 * head is Classic's `h1` and its one subtitle line (date, kick-off, round, ground, weather: a part Classic leaves out
 * stays out). Then the result strip, the "not published" notice, one team sheet per side (home then away) and the closed
 * scoring progression. Every team-sheet statistic is a typed count, so a zero prints `0`; the scorer is the one statistic
 * that can be not recorded (a blank name in a 2017 to 2021 match), and the key under the scoring table appears only then.
 */
export function ClubArchiveAflwMatch({
  match,
  players,
  scoring,
  teams,
  namesScorers,
  periodLabels,
  breadcrumbs,
}: AflwMatchDesignProps) {
  const lede = [
    formatDateLong(match.matchDate),
    match.matchTime ? match.matchTime : null,
    formatRound(match.roundType, match.roundNumber, match.roundCode),
    match.venueName,
    match.weatherRaw ? match.weatherRaw : null,
  ].filter((part): part is string => part !== null).join(' · ');

  return (
    <div className="ds-page" data-ds-page="aflw-match">
      <div className="ds-ca-crumbs">
        <Breadcrumbs items={breadcrumbs} />
      </div>

      <CaPageHead
        kicker="AFLW · Match record"
        title={aflwMatchTitle(match)}
        lede={lede}
      />

      <Scoreboard match={match} />

      <Notice>
        Attendance and umpires are not published by this source, so they are absent
        rather than recorded as zero.
      </Notice>

      <TeamSheets teams={teams} players={players} />

      <ScoringSection
        scoring={scoring}
        namesScorers={namesScorers}
        periodLabels={periodLabels}
        homeTeamCode={match.homeTeamCode}
        awayTeamCode={match.awayTeamCode}
      />
    </div>
  );
}
