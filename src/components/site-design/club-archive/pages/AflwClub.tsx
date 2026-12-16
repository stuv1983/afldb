// components | club-archive AflwClub presentation: one AFLW club's catalogue entry
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import { Breadcrumbs } from '@/components/Breadcrumbs';
import { FilterErrors } from '@/components/FilterErrors';
import { TableFilters } from '@/components/TableFilters';
import { P6Fact, P6Stat, P6Strip, P6Table, routeKey } from '@/components/site-design/club-archive/pages/p6-parts';
import { CaSection } from '@/components/site-design/club-archive/pages/parts';
import { CaPageHead, Dash, EmptyState } from '@/components/site-design/club-archive/pages/p3-parts';
import { statCol, textCol } from '@/components/site-design/club-archive/pages/p5-parts';
import type { AflwClubDesignProps } from '@/components/site-design/pages/types-p6';
import type { DsColumn } from '@/components/site-design/primitives/table-model';
import { aflwClubPath, aflwPlayerPath, aflwSeasonPath, formatNumber, formatPercentage } from '@/lib/format';

type SeasonRow = AflwClubDesignProps['seasons'][number];
type PlayerRow = AflwClubDesignProps['players']['rows'][number];

const SEASON_COLUMNS: DsColumn<SeasonRow>[] = [
  textCol('season', 'Season', (s) => <Link href={aflwSeasonPath(s.seasonKey)}>{s.seasonLabel}</Link>, { rowHeader: true }),
  textCol('conference', 'Conference', (s) => s.conference || <Dash />),
  textCol('ladder', 'Ladder', (s) => s.ladderRank ?? <Dash />, { align: 'end' }),
  textCol('played', 'Played', (s) => s.played ?? <Dash />, { align: 'end' }),
  textCol('wdl', 'W–D–L', (s) => <span className="ds-ca-nowrap">{s.wins}–{s.draws}–{s.losses}</span>, { align: 'end' }),
  textCol('pct', 'Percentage', (s) => formatPercentage(s.percentage), { abbr: '%', align: 'end' }),
  textCol('premier', 'Premier', (s) => (s.isPremier ? <strong>Premier</strong> : '')),
];

const PLAYER_COLUMNS: DsColumn<PlayerRow>[] = [
  textCol('player', 'Player', (p) => <Link href={aflwPlayerPath(p.slug)}>{p.displayName}</Link>, { rowHeader: true }),
  textCol('clubs', 'Clubs', (p) => p.clubNames ?? <Dash />),
  statCol('games', 'Games', (p) => p.games),
  statCol('goals', 'Goals', (p) => p.goals),
  statCol('disposals', 'Disposals', (p) => p.disposals),
  statCol('marks', 'Marks', (p) => p.marks),
  statCol('tackles', 'Tackles', (p) => p.tackles),
];

/**
 * `/aflw/clubs/[code]` in Club Archive (AFLDB-ISSUE-388 P6). Classic's trail (and its JSON-LD) is the stub's `Breadcrumbs`.
 * Classic's default section order stands (the reader reorder is not offered, P6-I-7): the figures strip, "Season by
 * season" (`#season-by-season`, one row per season and, in 2020, per conference), then "Players" (`#players`, where the
 * filter returns). A ladder cell Classic leaves empty prints a dash and the W-D-L of a missing row prints bare dashes, as
 * Classic does: those are absent values, never statistics. `club.name` is the page's own title and never a link.
 */
export function ClubArchiveAflwClub({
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
    <div className="ds-page" data-ds-page="aflw-club">
      <div className="ds-ca-crumbs">
        <Breadcrumbs items={breadcrumbs} />
      </div>

      <CaPageHead
        kicker="AFLW · Club record"
        title={club.name}
        lede={`AFLW · ${club.seasonsContested} seasons · ${formatNumber(club.matches)} matches`}
      />

      <FilterErrors errors={values.errors} />

      <P6Strip id="club-summary" label={`${club.name} in figures`}>
        <P6Stat label="Matches" col="matches" value={club.matches} />
        <P6Stat label="Wins" col="wins" value={club.wins} />
        <P6Fact label="Win %" col="winPct">
          {club.matches > 0 ? formatPercentage((club.wins / club.matches) * 100) : <Dash />}
        </P6Fact>
        <P6Stat label="Finals" col="finals" value={club.finals} />
        <P6Stat label="Premierships" col="premierships" value={club.premierships} />
      </P6Strip>

      <CaSection id="season-by-season" title="Season by season" note={`${seasons.length} seasons`}>
        <P6Table
          id="season-by-season"
          ariaLabel={`${club.name} season by season`}
          columns={SEASON_COLUMNS}
          rows={seasons}
          rowKey={(s) => (s.conference === '' ? routeKey(s.seasonKey) : `${routeKey(s.seasonKey)}-${s.conference}`)}
          caption={
            'Ladder positions are the home-and-away finish. 2020 was played as two '
            + 'conferences, so a rank that season is a rank within its conference.'
          }
        />
      </CaSection>

      <CaSection
        id="players"
        title="Players"
        note={
          players.total > playerLimit
            ? `Top ${playerLimit} by games of ${formatNumber(players.total)}`
            : `${formatNumber(players.total)} players`
        }
      >
        <div className="ds-ca-filters">
          <TableFilters
            action={aflwClubPath(code)}
            anchor="players"
            fields={playerFields}
            values={values}
            title="Filter players"
            submitLabel="Apply"
          />
        </div>
        {players.rows.length === 0 ? (
          <EmptyState title="No players match those filters">Try clearing the season or widening a range.</EmptyState>
        ) : (
          <P6Table
            id="players"
            ariaLabel={`${club.name} players`}
            columns={PLAYER_COLUMNS}
            rows={players.rows}
            rowKey={(p) => routeKey(p.slug)}
            caption={
              'Career totals span the player’s whole AFLW career, including any '
              + 'games for another club.'
            }
          />
        )}
      </CaSection>
    </div>
  );
}
