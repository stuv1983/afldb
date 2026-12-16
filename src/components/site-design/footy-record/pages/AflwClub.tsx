// components | footy-record AflwClub presentation for the P6 route
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import { Breadcrumbs } from '@/components/Breadcrumbs';
import { FilterErrors } from '@/components/FilterErrors';
import { TableFilters } from '@/components/TableFilters';
import type { AflwClubDesignProps } from '@/components/site-design/pages/types-p6';
import { aflwClubPath, aflwPlayerPath, aflwSeasonPath, formatNumber, formatPercentage } from '@/lib/format';

import { FrFold } from './fr-p3-parts';
import { FrP6Empty, FrP6Filters, FrP6Masthead, FrP6Strip, FrP6Table, type FrP6Column } from './fr-p6-parts';

type SeasonRow = AflwClubDesignProps['seasons'][number];
type PlayerRow = AflwClubDesignProps['players']['rows'][number];

const SEASON_COLUMNS: FrP6Column<SeasonRow>[] = [
  {
    key: 'season',
    label: 'Season',
    kind: 'text',
    render: (s) => <Link href={aflwSeasonPath(s.seasonKey)}>{s.seasonLabel}</Link>,
  },
  {
    key: 'conference',
    label: 'Conference',
    kind: 'text',
    render: (s) => s.conference || <span className="ds-fr-muted">—</span>,
  },
  { key: 'ladder', label: 'Ladder', kind: 'text', align: 'end', render: (s) => s.ladderRank ?? '—' },
  { key: 'played', label: 'Played', kind: 'text', align: 'end', render: (s) => s.played ?? '—' },
  { key: 'wdl', label: 'W–D–L', kind: 'text', align: 'end', render: (s) => `${s.wins ?? ''}–${s.draws ?? ''}–${s.losses ?? ''}` },
  { key: 'pct', label: '%', kind: 'text', align: 'end', render: (s) => formatPercentage(s.percentage) },
  { key: 'premier', label: 'Premier', kind: 'text', render: (s) => (s.isPremier ? <strong>Premier</strong> : '') },
];

const PLAYER_COLUMNS: FrP6Column<PlayerRow>[] = [
  { key: 'player', label: 'Player', kind: 'text', render: (p) => <Link href={aflwPlayerPath(p.slug)}>{p.displayName}</Link> },
  { key: 'clubs', label: 'Clubs', kind: 'text', render: (p) => p.clubNames ?? '—' },
  { key: 'games', label: 'Games', kind: 'stat', render: (p) => formatNumber(p.games) },
  { key: 'goals', label: 'Goals', kind: 'stat', render: (p) => formatNumber(p.goals) },
  { key: 'disposals', label: 'Disposals', kind: 'stat', render: (p) => formatNumber(p.disposals) },
  { key: 'marks', label: 'Marks', kind: 'stat', render: (p) => formatNumber(p.marks) },
  { key: 'tackles', label: 'Tackles', kind: 'stat', render: (p) => formatNumber(p.tackles) },
];

/**
 * `/aflw/clubs/[code]` in Footy Record (AFLDB-ISSUE-388 P6): the club's summary strip, then Classic's default section order
 * (season by season, players) with the ids kept as anchors (no reader reordering, P6-I-7). The row of a season is keyed by
 * its season key plus its conference where it has one (2020 was two conferences); a rank, count or conference Classic prints
 * as a dash stays that dash (absent, never marked not recorded).
 */
export function FootyRecordAflwClub({
  club,
  seasons,
  players,
  playerLimit,
  playerFields,
  values,
  code,
  breadcrumbs,
}: AflwClubDesignProps) {
  return (
    <div className="ds-page ds-fr-p5-page ds-p6-page" data-ds-page="aflw-club">
      <Breadcrumbs items={breadcrumbs} />

      <FrP6Masthead kicker="AFLW club" title={club.name}>
        <p className="ds-fr-lede">
          AFLW · {club.seasonsContested} seasons · {formatNumber(club.matches)} matches
        </p>
      </FrP6Masthead>

      <FilterErrors errors={values.errors} />

      <FrP6Strip
        table="club-summary"
        row="summary"
        ariaLabel="Club summary"
        items={[
          { label: 'Matches', col: 'matches', node: formatNumber(club.matches) },
          { label: 'Wins', col: 'wins', node: formatNumber(club.wins) },
          {
            label: 'Win %',
            col: 'winPct',
            kind: 'text',
            node: club.matches > 0 ? formatPercentage((club.wins / club.matches) * 100) : '—',
          },
          { label: 'Finals', col: 'finals', node: formatNumber(club.finals) },
          { label: 'Premierships', col: 'premierships', node: formatNumber(club.premierships) },
        ]}
      />

      <FrFold id="season-by-season" title="Season by season" count={`${seasons.length} seasons`}>
        <FrP6Table
          id="season-by-season"
          columns={SEASON_COLUMNS}
          rows={seasons}
          rowKey={(s) => `${encodeURIComponent(s.seasonKey)}${s.conference ? `-${s.conference}` : ''}`}
          ariaLabel="Season by season"
          caption="Ladder positions are the home-and-away finish. 2020 was played as two conferences, so a rank that season is a rank within its conference."
        />
      </FrFold>

      <FrFold
        id="players"
        title="Players"
        count={players.total > playerLimit ? `Top ${playerLimit} by games of ${formatNumber(players.total)}` : `${formatNumber(players.total)} players`}
      >
        <FrP6Filters>
          <TableFilters
            action={aflwClubPath(code)}
            anchor="players"
            fields={playerFields}
            values={values}
            title="Filter players"
            submitLabel="Apply"
          />
        </FrP6Filters>

        {players.rows.length === 0 ? (
          <FrP6Empty title="No players match those filters">Try clearing the season or widening a range.</FrP6Empty>
        ) : (
          <FrP6Table
            id="players"
            columns={PLAYER_COLUMNS}
            rows={players.rows}
            rowKey={(p) => encodeURIComponent(p.slug)}
            ariaLabel="Players"
            caption="Career totals span the player’s whole AFLW career, including any games for another club."
          />
        )}
      </FrFold>
    </div>
  );
}
