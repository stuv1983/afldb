// components | stats-desk AflwClub presentation for the P6 route
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';
import type { ReactElement } from 'react';

import { Breadcrumbs } from '@/components/Breadcrumbs';
import { FilterErrors } from '@/components/FilterErrors';
import type { AflwClubDesignProps } from '@/components/site-design/pages/types-p6';
import { SdEmpty, SdHead } from '@/components/site-design/stats-desk/pages/sd-p4-parts';
import {
  P6Filters, P6Fig, P6Section, P6Strip, P6Table, p6n, type P6ClubSeasonRow, type P6Column, type P6PlayerListRow,
} from '@/components/site-design/stats-desk/pages/sd-p6-parts';
import {
  aflwClubPath, aflwPlayerPath, aflwSeasonPath, formatNumber, formatPercentage,
} from '@/lib/format';

const SEASON_CAPTION = 'Ladder positions are the home-and-away finish. 2020 was played as two conferences, so a rank that season is a rank within its conference.';
const PLAYER_CAPTION = 'Career totals span the player’s whole AFLW career, including any games for another club.';

/** A season with no conference shares its row key with the season; a 2020 row adds the conference, as Classic's key does. */
const seasonRowKey = (s: P6ClubSeasonRow): string => (
  s.conference ? `${encodeURIComponent(s.seasonKey)}-${s.conference}` : encodeURIComponent(s.seasonKey)
);

const SEASON_COLUMNS: P6Column<P6ClubSeasonRow>[] = [
  {
    key: 'season', label: 'Season', kind: 'text', head: true,
    render: (s) => <Link href={aflwSeasonPath(s.seasonKey)}>{s.seasonLabel}</Link>,
  },
  { key: 'conference', label: 'Conference', kind: 'text', render: (s) => s.conference || <span className="ds-muted">—</span> },
  { key: 'ladder', label: 'Ladder', kind: 'text', end: true, render: (s) => s.ladderRank ?? '—' },
  { key: 'played', label: 'Played', kind: 'text', end: true, render: (s) => s.played ?? '—' },
  { key: 'wdl', label: 'W–D–L', kind: 'text', end: true, render: (s) => <>{s.wins}–{s.draws}–{s.losses}</> },
  { key: 'pct', label: '%', kind: 'text', end: true, render: (s) => formatPercentage(s.percentage) },
  { key: 'premier', label: 'Premier', kind: 'text', render: (s) => (s.isPremier ? <strong>Premier</strong> : '') },
];

const PLAYER_COLUMNS: P6Column<P6PlayerListRow>[] = [
  {
    key: 'player', label: 'Player', kind: 'text', head: true,
    render: (p) => <Link href={aflwPlayerPath(p.slug)}>{p.displayName}</Link>,
  },
  { key: 'clubs', label: 'Clubs', kind: 'text', render: (p) => p.clubNames ?? '—' },
  { key: 'games', label: 'Games', kind: 'stat', render: (p) => p6n(p.games) },
  { key: 'goals', label: 'Goals', kind: 'stat', render: (p) => p6n(p.goals) },
  { key: 'disposals', label: 'Disposals', kind: 'stat', render: (p) => p6n(p.disposals) },
  { key: 'marks', label: 'Marks', kind: 'stat', render: (p) => p6n(p.marks) },
  { key: 'tackles', label: 'Tackles', kind: 'stat', render: (p) => p6n(p.tackles) },
];

/**
 * `/aflw/clubs/[code]` in Stats Desk (AFLDB-ISSUE-388 P6): Classic's trail, `h1`, subtitle, filter errors and a figure
 * strip (matches, wins, win rate, finals, premierships), then season by season and the player list in Classic's default
 * order (the reorder control is not offered in a design). A 2020 club has one row per conference; a season the ladder has
 * no figure for reads as Classic reads it. The player list keeps Classic's `Top N by games of T` note and season filter.
 */
export function StatsDeskAflwClub({
  club, seasons, players, playerLimit, playerFields, values, code, breadcrumbs,
}: AflwClubDesignProps): ReactElement {
  return (
    <div className="ds-page" data-ds-page="aflw-club">
      <div className="ds-crumbs">
        <Breadcrumbs items={breadcrumbs} />
      </div>

      <SdHead title={club.name} subline={`AFLW · ${club.seasonsContested} seasons · ${formatNumber(club.matches)} matches`} />

      <FilterErrors errors={values.errors} />

      <P6Strip table="club-summary" row="summary">
        <P6Fig label="Matches" col="matches">{formatNumber(club.matches)}</P6Fig>
        <P6Fig label="Wins" col="wins">{formatNumber(club.wins)}</P6Fig>
        <P6Fig label="Win %" col="winPct" kind="text">
          {club.matches > 0 ? formatPercentage((club.wins / club.matches) * 100) : '—'}
        </P6Fig>
        <P6Fig label="Finals" col="finals">{formatNumber(club.finals)}</P6Fig>
        <P6Fig label="Premierships" col="premierships">{formatNumber(club.premierships)}</P6Fig>
      </P6Strip>

      <div className="ds-board">
        <P6Section anchor="season-by-season" title="Season by season" note={`${seasons.length} seasons`}>
          <P6Table
            name="season-by-season"
            ariaLabel="AFLW club season by season"
            caption={SEASON_CAPTION}
            columns={SEASON_COLUMNS}
            rows={seasons}
            rowKey={seasonRowKey}
          />
        </P6Section>

        <P6Section
          panelId="players"
          title="Players"
          note={players.total > playerLimit
            ? `Top ${playerLimit} by games of ${formatNumber(players.total)}`
            : `${formatNumber(players.total)} players`}
          filters={(
            <P6Filters
              action={aflwClubPath(code)}
              anchor="players"
              fields={playerFields}
              values={values}
              title="Filter players"
              submitLabel="Apply"
            />
          )}
        >
          {players.rows.length === 0 ? (
            <SdEmpty title="No players match those filters">Try clearing the season or widening a range.</SdEmpty>
          ) : (
            <P6Table
              name="players"
              ariaLabel="AFLW club players, career totals"
              caption={PLAYER_CAPTION}
              columns={PLAYER_COLUMNS}
              rows={players.rows}
              rowKey={(p) => encodeURIComponent(p.slug)}
            />
          )}
        </P6Section>
      </div>
    </div>
  );
}
