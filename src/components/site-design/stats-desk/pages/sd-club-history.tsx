// components | Stats Desk club season history table with phone groups
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import type { ClubHubDesignProps } from '@/components/site-design/pages/types';
import {
  SdGroupedTable,
  SdSection,
  sdFormatted,
  sdStat,
  sdText,
  sortedBy,
  type SdColumn,
} from '@/components/site-design/stats-desk/pages/sd-p3-parts';
import type { ClubSeasonRow } from '@/db/queries/clubs';
import { clubPath, formatDate, formatNumber, formatSpan, seasonPath } from '@/lib/format';

const GROUP_LABELS = { Record: 'Record', Scoring: 'Scoring', Finish: 'Finish' } as const;

function seasonColumns(clubSlug: string, playedAs: boolean): SdColumn<ClubSeasonRow>[] {
  return [
    sdText('season', 'Season', (s: ClubSeasonRow) => <Link href={seasonPath(s.season)}>{s.season}</Link>, { rowHeader: true }),
    ...(playedAs
      ? [sdText('played_as', 'Played as', (s: ClubSeasonRow) => (
        s.identitySlug === clubSlug
          ? <span className="ds-muted">{s.identityName}</span>
          : <Link href={clubPath(s.identitySlug)}>{s.identityName}</Link>
      ))]
      : []),
    sdStat('played', 'Matches played', 'P', (s: ClubSeasonRow) => s.played, 'Record'),
    sdStat('wins', 'Wins', 'W', (s: ClubSeasonRow) => s.wins, 'Record'),
    sdStat('losses', 'Losses', 'L', (s: ClubSeasonRow) => s.losses, 'Record'),
    sdStat('draws', 'Draws', 'D', (s: ClubSeasonRow) => s.draws, 'Record'),
    sdStat('pointsFor', 'Points for', 'For', (s: ClubSeasonRow) => s.pointsFor, 'Scoring'),
    sdStat('pointsAgainst', 'Points against', 'Agst', (s: ClubSeasonRow) => s.pointsAgainst, 'Scoring'),
    sdFormatted('percentage', 'Percentage: points for as a percentage of points against', '%', (s: ClubSeasonRow) => s.percentage, 'Scoring'),
    sdStat('ladderRank', 'Ladder position', 'Pos', (s: ClubSeasonRow) => s.ladderRank, 'Finish'),
    sdText('result', 'Result', (s: ClubSeasonRow) => (
      s.seasonStatus === 'in_progress' ? (
        <span
          className="ds-tag ds-tag-warn"
          title={s.dataThroughDate ? `Provisional, as at ${formatDate(s.dataThroughDate)}` : undefined}
        >
          In progress
        </span>
      ) : (
        <>
          {s.isPremier && <strong>Premiers</strong>}
          {s.woodenSpoon && <span className="ds-tag ds-tag-warn">Wooden spoon</span>}
        </>
      )
    ), { group: 'Finish' }),
  ];
}

/**
 * The era-scoped season table (Classic's "Season history", newest first, on a copy). On a continuing identity with a
 * lineage it adds the "Played as" column naming the identity each season was played under. Pos and Result share a
 * phone group; Season (and Played as) never hide.
 */
export function SeasonHistory({
  club,
  seasons,
  totals,
  isContinuing,
  hasLineage,
}: {
  club: ClubHubDesignProps['club'];
  seasons: ClubSeasonRow[];
  totals: ClubHubDesignProps['totals'];
  isContinuing: boolean;
  hasLineage: boolean;
}) {
  const intro = hasLineage ? (
    isContinuing ? (
      <>All {formatNumber(seasons.length)} seasons of the club, under every name it has played as.</>
    ) : (
      <>
        The {club.name} era only, {formatSpan(club.firstSeason, club.lastSeason, false)}.{' '}
        <Link href={clubPath(club.currentIdentitySlug)}>
          All {formatNumber(totals.seasons)} seasons of the club →
        </Link>
      </>
    )
  ) : undefined;

  return (
    <SdSection title="Season history" intro={intro}>
      <SdGroupedTable
        tableName="season-history"
        id="season-history"
        columns={seasonColumns(club.slug, hasLineage && isContinuing)}
        rows={sortedBy(seasons, (s) => s.season, 'number', 'desc')}
        rowKey={(s) => s.season}
        ariaLabel={`${club.name} season history`}
        glyph="nr"
        groupLabels={GROUP_LABELS}
      />
    </SdSection>
  );
}
