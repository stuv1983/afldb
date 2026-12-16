// components | footy-record AflwSeason presentation for the P6 route
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import { Breadcrumbs } from '@/components/Breadcrumbs';
import { FilterErrors } from '@/components/FilterErrors';
import { TableFilters } from '@/components/TableFilters';
import type { AflwSeasonDesignProps } from '@/components/site-design/pages/types-p6';
import {
  aflwClubPath,
  aflwMatchPath,
  aflwPlayerPath,
  aflwSeasonPath,
  formatDate,
  formatNumber,
  formatPercentage,
  formatRoundShort,
  formatScore,
} from '@/lib/format';

import { FrFold } from './fr-p3-parts';
import { FrP6Empty, FrP6Filters, FrP6Masthead, FrP6Table, type FrP6Column } from './fr-p6-parts';

type LadderRow = AflwSeasonDesignProps['ladder'][number];
type Match = AflwSeasonDesignProps['matches'][number];
type Leader = AflwSeasonDesignProps['leaders']['rows'][number];

const RESULT_COLUMNS: FrP6Column<Match>[] = [
  { key: 'date', label: 'Date', kind: 'text', render: (m) => <Link href={aflwMatchPath(m.matchKey)}>{formatDate(m.matchDate)}</Link> },
  { key: 'round', label: 'Round', kind: 'text', render: (m) => formatRoundShort(m.roundType, m.roundNumber, m.roundCode) },
  { key: 'home', label: 'Home', kind: 'text', render: (m) => <Link href={aflwClubPath(m.homeTeamCode)}>{m.homeClubName}</Link> },
  {
    key: 'score',
    label: 'Score',
    kind: 'text',
    align: 'end',
    render: (m) => `${formatScore(m.homeGoals, m.homeBehinds, m.homeScore)}–${formatScore(m.awayGoals, m.awayBehinds, m.awayScore)}`,
  },
  { key: 'away', label: 'Away', kind: 'text', render: (m) => <Link href={aflwClubPath(m.awayTeamCode)}>{m.awayClubName}</Link> },
  { key: 'margin', label: 'Margin', kind: 'text', align: 'end', render: (m) => (m.result === 'draw' ? 'Draw' : `${m.margin} pts`) },
  { key: 'venue', label: 'Venue', kind: 'text', render: (m) => m.venueName },
];

const LEADER_COLUMNS: FrP6Column<Leader>[] = [
  { key: 'player', label: 'Player', kind: 'text', render: (p) => <Link href={aflwPlayerPath(p.slug)}>{p.displayName}</Link> },
  { key: 'clubs', label: 'Clubs', kind: 'text', render: (p) => p.clubNames ?? '—' },
  { key: 'games', label: 'Career games', kind: 'stat', render: (p) => formatNumber(p.games) },
  { key: 'goals', label: 'Career goals', kind: 'stat', render: (p) => formatNumber(p.goals) },
];

/**
 * `/aflw/seasons/[key]` in Footy Record (AFLDB-ISSUE-388 P6): one ladder per conference (2020 has two and no premier), the
 * results with their filter, and the career-goal leaders, in Classic's default order with the ids kept as anchors (no reader
 * reordering, P6-I-7). The season is named by its own label from `season_key` (two seasons fall in calendar 2022). A ladder
 * rank of a club the source did not name prints an empty link and a missing percentage Classic's dash (absent); the premier is
 * marked only on the club Classic marks. An unplayed fixture is not a result and not a draw.
 */
export function FootyRecordAflwSeason({
  season,
  ladder,
  conferences,
  matches,
  allMatches,
  leaders,
  leaderLimit,
  matchFields,
  matchValues,
  seasonKey,
  breadcrumbs,
}: AflwSeasonDesignProps) {
  const ladderColumns: FrP6Column<LadderRow>[] = [
    { key: 'rank', label: 'Rank', abbr: '#', kind: 'stat', render: (r) => r.ladderRank },
    {
      key: 'club',
      label: 'Club',
      kind: 'text',
      render: (r) => (
        <>
          <Link href={aflwClubPath(r.teamCode)}>{r.clubName}</Link>
          {season.premierCode === r.teamCode && <strong> · Premier</strong>}
        </>
      ),
    },
    { key: 'played', label: 'Played', abbr: 'P', kind: 'stat', render: (r) => r.played },
    { key: 'wins', label: 'Wins', abbr: 'W', kind: 'stat', render: (r) => r.wins },
    { key: 'draws', label: 'Draws', abbr: 'D', kind: 'stat', render: (r) => r.draws },
    { key: 'losses', label: 'Losses', abbr: 'L', kind: 'stat', render: (r) => r.losses },
    { key: 'for', label: 'For', kind: 'stat', render: (r) => formatNumber(r.pointsFor) },
    { key: 'against', label: 'Against', kind: 'stat', render: (r) => formatNumber(r.pointsAgainst) },
    { key: 'pct', label: '%', kind: 'text', align: 'end', render: (r) => formatPercentage(r.percentage) },
    { key: 'pts', label: 'Points', abbr: 'Pts', kind: 'stat', render: (r) => <strong>{r.premiershipPoints}</strong> },
  ];

  return (
    <div className="ds-page ds-fr-p5-page ds-p6-page" data-ds-page="aflw-season">
      <Breadcrumbs items={breadcrumbs} />

      <FrP6Masthead kicker="AFLW season" title={`${season.displayLabel} AFLW season`}>
        <p className="ds-fr-lede">
          {formatDate(season.firstFixtureDate)} – {formatDate(season.lastFixtureDate)}
          {' · '}
          {formatNumber(season.playedCount)} matches
          {' · '}
          {formatNumber(season.clubCount)} clubs
        </p>
      </FrP6Masthead>

      <FilterErrors errors={matchValues.errors} />

      {!season.hasGrandFinal && (
        <p className="ds-fr-notice">
          {season.status === 'in_progress'
            ? `This season is still being played: ${season.playedCount} of `
              + `${season.fixtureCount} fixtures have been completed and no premiership `
              + 'has been awarded.'
            : 'This season was abandoned before a Grand Final was played and awarded no '
              + 'premiership. A ladder leader is not a premier.'}
        </p>
      )}

      {conferences.map((conference) => {
        const id = conference ? `ladder-${conference}` : 'ladder';
        const title = conference ? `Ladder — Conference ${conference}` : 'Ladder';
        const rows = ladder.filter((row) => row.conference === conference);
        return (
          <FrFold key={id} id={id} title={title} count={`${rows.length} clubs`}>
            <FrP6Table
              id={id}
              columns={ladderColumns}
              rows={rows}
              rowKey={(r) => encodeURIComponent(r.teamCode)}
              ariaLabel={title}
              pin={2}
              caption="Home-and-away ladder at the end of the season."
            />
          </FrFold>
        );
      })}

      <FrFold id="results" title="Results" count={`${matches.length} of ${allMatches.length} matches`}>
        <FrP6Filters>
          <TableFilters
            action={aflwSeasonPath(seasonKey)}
            anchor="results"
            fields={matchFields}
            values={matchValues}
            title="Filter results"
            submitLabel="Apply"
          />
        </FrP6Filters>

        {matches.length === 0 ? (
          <FrP6Empty title="No matches match those filters">Try clearing the club or widening the margin.</FrP6Empty>
        ) : (
          <FrP6Table id="results" columns={RESULT_COLUMNS} rows={matches} rowKey={(m) => encodeURIComponent(m.matchKey)} ariaLabel="Results" />
        )}
      </FrFold>

      <FrFold
        id="leading-goalkickers"
        title="Leading goalkickers"
        count={`Career totals · top ${leaderLimit}`}
        defaultOpen={false}
      >
        <FrP6Table
          id="leaders"
          columns={LEADER_COLUMNS}
          rows={leaders.rows}
          rowKey={(p) => encodeURIComponent(p.slug)}
          ariaLabel="Leading goalkickers"
          caption="Players who appeared this season, ranked by career goals. Season-only totals are on each player’s own page."
        />
      </FrFold>
    </div>
  );
}
