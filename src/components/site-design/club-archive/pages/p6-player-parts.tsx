// components | Club Archive P6 player profile tables and season tables
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import { TableFilters } from '@/components/TableFilters';
import { P6Pager, P6Table, P6LabelTable, routeKey } from '@/components/site-design/club-archive/pages/p6-parts';
import { CaSection } from '@/components/site-design/club-archive/pages/parts';
import { EmptyState } from '@/components/site-design/club-archive/pages/p3-parts';
import { statCol, textCol } from '@/components/site-design/club-archive/pages/p5-parts';
import type { AflwPlayerDesignProps } from '@/components/site-design/pages/types-p6';
import type { DsColumn } from '@/components/site-design/primitives/table-model';
import {
  aflwClubPath,
  aflwMatchPath,
  aflwPlayerPath,
  aflwSeasonPath,
  formatAverage,
  formatDate,
  formatNumber,
  formatRoundShort,
} from '@/lib/format';

type Player = AflwPlayerDesignProps['player'];
type SeasonRow = AflwPlayerDesignProps['seasons'][number];
type MatchRow = AflwPlayerDesignProps['matches']['rows'][number];

/** Career totals: twelve labelled lines. Metres gained is signed, so every figure is Classic's own text. */
export function CareerTotals({ player }: { player: Player }) {
  const lines: Array<[string, number]> = [
    ['Kicks', player.kicks],
    ['Handballs', player.handballs],
    ['Disposals', player.disposals],
    ['Contested possessions', player.contested],
    ['Metres gained', player.metresGained],
    ['Marks', player.marks],
    ['Tackles', player.tackles],
    ['Hitouts', player.hitouts],
    ['Goals', player.goals],
    ['Behinds', player.behinds],
    ['Score points', player.scorePoints],
    ['Fantasy points', player.fantasyPoints],
  ];
  const columns: DsColumn<[string, number]>[] = [
    textCol('total', 'Total', ([, value]) => formatNumber(value), { align: 'end' }),
    textCol('perGame', 'Per game', ([, value]) => formatAverage(value, player.games), { align: 'end' }),
  ];
  return (
    <CaSection id="career-totals" title="Career totals">
      <P6LabelTable
        id="career-totals"
        heading="Statistic"
        label={([label]) => label}
        columns={columns}
        rows={lines}
        ariaLabel="Career totals"
        caption={
          'Every AFLW season records the same statistics, so nothing in this '
          + 'table is missing for reasons of era. Metres gained is signed: a '
          + 'single match can finish below zero.'
        }
      />
    </CaSection>
  );
}

/** Playing record: seven labelled facts, all Classic's own text (dates, a record, counts). */
export function PlayingRecord({ player }: { player: Player }) {
  const lines: Array<[string, string]> = [
    ['Debut', formatDate(player.debutDate)],
    ['Most recent match', formatDate(player.lastMatchDate)],
    ['Win–draw–loss', `${player.wins}–${player.draws}–${player.losses}`],
    ['Finals', formatNumber(player.finals)],
    ['Premierships', formatNumber(player.premierships)],
    ['Most goals in a match', formatNumber(player.bestGoalsGame)],
    ['Most disposals in a match', formatNumber(player.bestDisposalsGame)],
  ];
  const columns: DsColumn<[string, string]>[] = [
    textCol('value', 'Value', ([, value]) => value, { align: 'end' }),
  ];
  return (
    <CaSection
      id="playing-record"
      title="Playing record"
      note={`${player.seasonsPlayed} seasons · ${player.clubsPlayed} clubs`}
    >
      <P6LabelTable
        id="playing-record"
        heading="Record"
        label={([label]) => label}
        columns={columns}
        rows={lines}
        ariaLabel="Playing record"
      />
    </CaSection>
  );
}

const SEASON_COLUMNS: DsColumn<SeasonRow>[] = [
  textCol('season', 'Season', (s) => <Link href={aflwSeasonPath(s.seasonKey)}>{s.seasonLabel}</Link>, { rowHeader: true }),
  textCol('club', 'Club', (s) => <Link href={aflwClubPath(s.teamCode)}>{s.clubName}</Link>),
  statCol('games', 'Games', (s) => s.games),
  textCol('wdl', 'W–D–L', (s) => <span className="ds-ca-nowrap">{s.wins}–{s.draws}–{s.losses}</span>, { align: 'end' }),
  statCol('goals', 'Goals', (s) => s.goals),
  statCol('disposals', 'Disposals', (s) => s.disposals),
  statCol('marks', 'Marks', (s) => s.marks),
  statCol('tackles', 'Tackles', (s) => s.tackles),
  statCol('finals', 'Finals', (s) => s.finals),
];

export function SeasonBySeason({ seasons, name }: { seasons: SeasonRow[]; name: string }) {
  return (
    <CaSection id="season-by-season" title="Season by season" note={`${seasons.length} seasons`}>
      <P6Table
        id="season-by-season"
        ariaLabel={`${name} season by season`}
        columns={SEASON_COLUMNS}
        rows={seasons}
        rowKey={(s) => routeKey(s.seasonKey)}
      />
    </CaSection>
  );
}

const MATCH_COLUMNS: DsColumn<MatchRow>[] = [
  textCol('date', 'Date', (m) => <Link href={aflwMatchPath(m.matchKey)}>{formatDate(m.matchDate)}</Link>, { rowHeader: true }),
  textCol('season', 'Season', (m) => m.seasonLabel),
  textCol('round', 'Round', (m) => formatRoundShort(m.roundType, m.roundNumber, m.roundCode)),
  textCol('opponent', 'Opponent', (m) => <Link href={aflwClubPath(m.opponentCode)}>{m.opponentName}</Link>),
  textCol('result', 'Result', (m) => (
    <>
      <span className="ds-p6-outcome">{m.outcome}</span>{' '}
      <span className="ds-ca-muted">{m.pointsFor}–{m.pointsAgainst}</span>
    </>
  )),
  statCol('goals', 'Goals', (m) => m.goals, { abbr: 'G' }),
  statCol('behinds', 'Behinds', (m) => m.behinds, { abbr: 'B' }),
  statCol('kicks', 'Kicks', (m) => m.kicks, { abbr: 'K' }),
  statCol('handballs', 'Handballs', (m) => m.handballs, { abbr: 'H' }),
  statCol('disposals', 'Disposals', (m) => m.disposals, { abbr: 'D' }),
  statCol('marks', 'Marks', (m) => m.marks, { abbr: 'M' }),
  statCol('tackles', 'Tackles', (m) => m.tackles, { abbr: 'T' }),
  textCol('metres', 'Metres gained', (m) => formatNumber(m.metresGained), { abbr: 'Metres', align: 'end' }),
];

/** The match log with its season filter (anchor `match-log`) and Classic's pager, shown only with rows. */
export function MatchLog({
  matches,
  matchFields,
  values,
  page,
  pageSize,
  slug,
  name,
}: Pick<AflwPlayerDesignProps, 'matches' | 'matchFields' | 'values' | 'page' | 'pageSize' | 'slug'> & { name: string }) {
  return (
    <CaSection id="match-log" title="Match log" note={`${formatNumber(matches.total)} matches`}>
      <div className="ds-ca-filters">
        <TableFilters
          action={aflwPlayerPath(slug)}
          anchor="match-log"
          fields={matchFields}
          values={values}
          title="Filter matches"
          submitLabel="Apply"
        />
      </div>
      {matches.rows.length === 0 ? (
        <EmptyState title="No matches in that season">Choose another season, or clear the filter.</EmptyState>
      ) : (
        <>
          <P6Table
            id="match-log"
            ariaLabel={`${name} match log`}
            columns={MATCH_COLUMNS}
            rows={matches.rows}
            rowKey={(m) => routeKey(m.matchKey)}
          />
          <P6Pager
            basePath={aflwPlayerPath(slug)}
            params={{ season: values.select.season }}
            page={page}
            pageSize={pageSize}
            total={matches.total}
          />
        </>
      )}
    </CaSection>
  );
}
