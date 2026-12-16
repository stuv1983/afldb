// components | footy-record AflwPlayer presentation for the P6 route
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import { Breadcrumbs } from '@/components/Breadcrumbs';
import { Pagination } from '@/components/Pagination';
import { TableFilters } from '@/components/TableFilters';
import type { AflwPlayerDesignProps } from '@/components/site-design/pages/types-p6';
import {
  aflwClubPath,
  aflwMatchPath,
  aflwPlayerPath,
  aflwSeasonPath,
  formatAverage,
  formatDate,
  formatNumber,
  formatRoundShort,
  formatSpanLabel,
} from '@/lib/format';

import { FrFold } from './fr-p3-parts';
import { FrP6Empty, FrP6Filters, FrP6Masthead, FrP6Pager, FrP6Strip, FrP6Table, type FrP6Column } from './fr-p6-parts';

type Player = AflwPlayerDesignProps['player'];
type SeasonRow = AflwPlayerDesignProps['seasons'][number];
type MatchRow = AflwPlayerDesignProps['matches']['rows'][number];
type Line = { label: string; value: string };
type Career = { label: string; total: number };

const careerLines = (player: Player): Career[] => [
  { label: 'Kicks', total: player.kicks },
  { label: 'Handballs', total: player.handballs },
  { label: 'Disposals', total: player.disposals },
  { label: 'Contested possessions', total: player.contested },
  { label: 'Metres gained', total: player.metresGained },
  { label: 'Marks', total: player.marks },
  { label: 'Tackles', total: player.tackles },
  { label: 'Hitouts', total: player.hitouts },
  { label: 'Goals', total: player.goals },
  { label: 'Behinds', total: player.behinds },
  { label: 'Score points', total: player.scorePoints },
  { label: 'Fantasy points', total: player.fantasyPoints },
];

const recordLines = (player: Player): Line[] => [
  { label: 'Debut', value: formatDate(player.debutDate) },
  { label: 'Most recent match', value: formatDate(player.lastMatchDate) },
  { label: 'Win–draw–loss', value: `${player.wins}–${player.draws}–${player.losses}` },
  { label: 'Finals', value: formatNumber(player.finals) },
  { label: 'Premierships', value: formatNumber(player.premierships) },
  { label: 'Most goals in a match', value: formatNumber(player.bestGoalsGame) },
  { label: 'Most disposals in a match', value: formatNumber(player.bestDisposalsGame) },
];

/** The label is the pinned identity of a row and carries no hook (Classic's parity spec reads only the two figures). */
const RECORD_COLUMNS: FrP6Column<Line>[] = [
  { key: 'label', label: 'Record', kind: 'plain', render: (l) => l.label },
  { key: 'value', label: 'Value', kind: 'text', align: 'end', render: (l) => l.value },
];

const SEASON_COLUMNS: FrP6Column<SeasonRow>[] = [
  { key: 'season', label: 'Season', kind: 'text', render: (s) => <Link href={aflwSeasonPath(s.seasonKey)}>{s.seasonLabel}</Link> },
  { key: 'club', label: 'Club', kind: 'text', render: (s) => <Link href={aflwClubPath(s.teamCode)}>{s.clubName}</Link> },
  { key: 'games', label: 'Games', kind: 'stat', render: (s) => s.games },
  { key: 'wdl', label: 'W–D–L', kind: 'text', align: 'end', render: (s) => `${s.wins}–${s.draws}–${s.losses}` },
  { key: 'goals', label: 'Goals', kind: 'stat', render: (s) => formatNumber(s.goals) },
  { key: 'disposals', label: 'Disposals', kind: 'stat', render: (s) => formatNumber(s.disposals) },
  { key: 'marks', label: 'Marks', kind: 'stat', render: (s) => formatNumber(s.marks) },
  { key: 'tackles', label: 'Tackles', kind: 'stat', render: (s) => formatNumber(s.tackles) },
  { key: 'finals', label: 'Finals', kind: 'stat', render: (s) => s.finals },
];

const MATCH_COLUMNS: FrP6Column<MatchRow>[] = [
  { key: 'date', label: 'Date', kind: 'text', render: (m) => <Link href={aflwMatchPath(m.matchKey)}>{formatDate(m.matchDate)}</Link> },
  { key: 'season', label: 'Season', kind: 'text', render: (m) => m.seasonLabel },
  { key: 'round', label: 'Round', kind: 'text', render: (m) => formatRoundShort(m.roundType, m.roundNumber, m.roundCode) },
  { key: 'opponent', label: 'Opponent', kind: 'text', render: (m) => <Link href={aflwClubPath(m.opponentCode)}>{m.opponentName}</Link> },
  {
    key: 'result',
    label: 'Result',
    kind: 'text',
    render: (m) => (
      <>
        <span className="ds-fr-result" data-outcome={m.outcome}>{m.outcome}</span>{' '}
        <span className="ds-fr-muted">{m.pointsFor}–{m.pointsAgainst}</span>
      </>
    ),
  },
  { key: 'goals', label: 'Goals', abbr: 'G', kind: 'stat', render: (m) => m.goals },
  { key: 'behinds', label: 'Behinds', abbr: 'B', kind: 'stat', render: (m) => m.behinds },
  { key: 'kicks', label: 'Kicks', abbr: 'K', kind: 'stat', render: (m) => m.kicks },
  { key: 'handballs', label: 'Handballs', abbr: 'H', kind: 'stat', render: (m) => m.handballs },
  { key: 'disposals', label: 'Disposals', abbr: 'D', kind: 'stat', render: (m) => m.disposals },
  { key: 'marks', label: 'Marks', abbr: 'M', kind: 'stat', render: (m) => m.marks },
  { key: 'tackles', label: 'Tackles', abbr: 'T', kind: 'stat', render: (m) => m.tackles },
  { key: 'metres', label: 'Metres gained', abbr: 'Metres', kind: 'text', align: 'end', render: (m) => formatNumber(m.metresGained) },
];

/**
 * `/aflw/players/[slug]` in Footy Record (AFLDB-ISSUE-388 P6): the career strip, then Classic's default section order (career
 * totals, playing record, season by season, match log) with the ids kept as anchors (no reader reordering, P6-I-7). Every
 * AFLW statistic is recorded for every season, so nothing here is "not recorded"; metres gained and fantasy points are SIGNED
 * (a figure below zero keeps its minus, per game as well), a missing date or per-game average is Classic's dash (absent), and a
 * count of zero prints `0`. Identity is the route slug (`aflwPlayerPath`), never the name alone.
 */
export function FootyRecordAflwPlayer({
  player,
  seasons,
  matches,
  matchFields,
  values,
  page,
  pageSize,
  slug,
  breadcrumbs,
}: AflwPlayerDesignProps) {
  const careerColumns: FrP6Column<Career>[] = [
    { key: 'label', label: 'Statistic', kind: 'plain', render: (l) => l.label },
    { key: 'total', label: 'Total', kind: 'text', align: 'end', render: (l) => formatNumber(l.total) },
    { key: 'perGame', label: 'Per game', kind: 'text', align: 'end', render: (l) => formatAverage(l.total, player.games) },
  ];

  return (
    <div className="ds-page ds-fr-p5-page ds-p6-page" data-ds-page="aflw-player">
      <Breadcrumbs items={breadcrumbs} />

      <FrP6Masthead kicker="AFLW player" title={player.displayName}>
        <p className="ds-fr-lede">
          {player.clubNames ?? 'AFLW'}
          {' · '}
          {formatSpanLabel(player.debutSeasonLabel, player.finalSeasonLabel)}
          {' · '}
          {formatNumber(player.games)} games
        </p>
      </FrP6Masthead>

      <FrP6Strip
        table="player-summary"
        row="summary"
        ariaLabel="Career summary"
        items={[
          { label: 'Games', col: 'games', node: formatNumber(player.games) },
          { label: 'Goals', col: 'goals', node: formatNumber(player.goals) },
          { label: 'Disposals', col: 'disposals', node: formatNumber(player.disposals) },
          {
            label: 'Disposals per game',
            col: 'perGame',
            kind: 'text',
            node: formatAverage(player.disposals, player.games),
          },
          { label: 'Premierships', col: 'premierships', node: formatNumber(player.premierships) },
        ]}
      />

      <FrFold id="career-totals" title="Career totals">
        <FrP6Table
          id="career-totals"
          columns={careerColumns}
          rows={careerLines(player)}
          rowKey={(l) => l.label}
          ariaLabel="Career totals"
          caption="Every AFLW season records the same statistics, so nothing in this table is missing for reasons of era. Metres gained is signed: a single match can finish below zero."
        />
      </FrFold>

      <FrFold id="playing-record" title="Playing record" count={`${player.seasonsPlayed} seasons · ${player.clubsPlayed} clubs`}>
        <FrP6Table
          id="playing-record"
          columns={RECORD_COLUMNS}
          rows={recordLines(player)}
          rowKey={(l) => l.label}
          ariaLabel="Playing record"
        />
      </FrFold>

      <FrFold id="season-by-season" title="Season by season" count={`${seasons.length} seasons`}>
        <FrP6Table
          id="season-by-season"
          columns={SEASON_COLUMNS}
          rows={seasons}
          rowKey={(s) => encodeURIComponent(s.seasonKey)}
          ariaLabel="Season by season"
        />
      </FrFold>

      <FrFold id="match-log" title="Match log" count={`${formatNumber(matches.total)} matches`}>
        <FrP6Filters>
          <TableFilters
            action={aflwPlayerPath(slug)}
            anchor="match-log"
            fields={matchFields}
            values={values}
            title="Filter matches"
            submitLabel="Apply"
          />
        </FrP6Filters>

        {matches.rows.length === 0 ? (
          <FrP6Empty title="No matches in that season">Choose another season, or clear the filter.</FrP6Empty>
        ) : (
          <>
            <FrP6Table
              id="match-log"
              columns={MATCH_COLUMNS}
              rows={matches.rows}
              rowKey={(m) => encodeURIComponent(m.matchKey)}
              ariaLabel="Match log"
            />
            <FrP6Pager>
              <Pagination
                basePath={aflwPlayerPath(slug)}
                params={{ season: values.select.season }}
                page={page}
                pageSize={pageSize}
                total={matches.total}
              />
            </FrP6Pager>
          </>
        )}
      </FrFold>

      <p className="ds-fr-notice">
        The AFLW source identifies a player by a name-derived slug rather than a durable id, so two players who share a name and
        were never distinguished by the source would share this page. AFLW records are kept separate from the AFL side of the
        database and are not combined with it.
      </p>
    </div>
  );
}
