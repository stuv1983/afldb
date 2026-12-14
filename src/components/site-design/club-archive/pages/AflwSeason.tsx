// components | club-archive AflwSeason presentation: one AFLW season's ladder, results and leaders
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import { Breadcrumbs } from '@/components/Breadcrumbs';
import { FilterErrors } from '@/components/FilterErrors';
import { TableFilters } from '@/components/TableFilters';
import { matchColumns, matchKeyOf } from '@/components/site-design/club-archive/pages/p6-match-parts';
import { P6Table, routeKey } from '@/components/site-design/club-archive/pages/p6-parts';
import { CaSection } from '@/components/site-design/club-archive/pages/parts';
import { CaPageHead, Disclosure, EmptyState, Notice } from '@/components/site-design/club-archive/pages/p3-parts';
import { statCol, textCol } from '@/components/site-design/club-archive/pages/p5-parts';
import type { AflwSeasonDesignProps } from '@/components/site-design/pages/types-p6';
import type { DsColumn } from '@/components/site-design/primitives/table-model';
import {
  aflwClubPath,
  aflwPlayerPath,
  aflwSeasonPath,
  formatDate,
  formatNumber,
  formatPercentage,
} from '@/lib/format';

type LadderRow = AflwSeasonDesignProps['ladder'][number];
type LeaderRow = AflwSeasonDesignProps['leaders']['rows'][number];

/** The ladder, club first (it is the pinned row identity), then the rank. The premier is named in the club's own cell. */
function ladderColumns(premierCode: string | null): DsColumn<LadderRow>[] {
  return [
    textCol('club', 'Club', (row) => (
      <>
        <Link href={aflwClubPath(row.teamCode)}>{row.clubName}</Link>
        {premierCode === row.teamCode && <strong> · Premier</strong>}
      </>
    ), { rowHeader: true }),
    statCol('rank', 'Ladder position', (row) => row.ladderRank, { abbr: '#' }),
    statCol('played', 'Played', (row) => row.played, { abbr: 'P' }),
    statCol('wins', 'Wins', (row) => row.wins, { abbr: 'W' }),
    statCol('draws', 'Draws', (row) => row.draws, { abbr: 'D' }),
    statCol('losses', 'Losses', (row) => row.losses, { abbr: 'L' }),
    statCol('for', 'Points for', (row) => row.pointsFor, { abbr: 'For' }),
    statCol('against', 'Points against', (row) => row.pointsAgainst, { abbr: 'Against' }),
    textCol('pct', 'Percentage', (row) => formatPercentage(row.percentage), { abbr: '%', align: 'end' }),
    statCol('pts', 'Premiership points', (row) => row.premiershipPoints, { abbr: 'Pts' }),
  ];
}

const LEADER_COLUMNS: DsColumn<LeaderRow>[] = [
  textCol('player', 'Player', (p) => <Link href={aflwPlayerPath(p.slug)}>{p.displayName}</Link>, { rowHeader: true }),
  textCol('clubs', 'Clubs', (p) => p.clubNames ?? '—'),
  statCol('games', 'Career games', (p) => p.games),
  statCol('goals', 'Career goals', (p) => p.goals),
];

/**
 * `/aflw/seasons/[key]` in Club Archive (AFLDB-ISSUE-388 P6). The stub's `Breadcrumbs` stay. Classic's default order
 * stands: one ladder per conference (`#ladder`, or `#ladder-<conference>` in 2020), "Results" with its filter (`#results`)
 * and the closed "Leading goalkickers" (`#leading-goalkickers`), with the no-Grand-Final notice above them when it applies.
 * Ladder counts are typed numbers (a recorded zero prints `0`); the percentage is Classic's own text.
 */
export function ClubArchiveAflwSeason({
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
  const columns = ladderColumns(season.premierCode);
  const results = matchColumns(false);
  return (
    <div className="ds-page" data-ds-page="aflw-season">
      <div className="ds-ca-crumbs">
        <Breadcrumbs items={breadcrumbs} />
      </div>

      <CaPageHead
        kicker="AFLW · Season record"
        title={`${season.displayLabel} AFLW season`}
        lede={
          `${formatDate(season.firstFixtureDate)} – ${formatDate(season.lastFixtureDate)}`
          + ` · ${formatNumber(season.playedCount)} matches · ${formatNumber(season.clubCount)} clubs`
        }
      />

      <FilterErrors errors={matchValues.errors} />

      {!season.hasGrandFinal && (
        <Notice>
          {season.status === 'in_progress'
            ? `This season is still being played: ${season.playedCount} of `
              + `${season.fixtureCount} fixtures have been completed and no premiership `
              + 'has been awarded.'
            : 'This season was abandoned before a Grand Final was played and awarded no '
              + 'premiership. A ladder leader is not a premier.'}
        </Notice>
      )}

      {conferences.map((conference) => {
        const title = conference ? `Ladder — Conference ${conference}` : 'Ladder';
        const id = conference ? `ladder-${conference}` : 'ladder';
        const rows = ladder.filter((row) => row.conference === conference);
        return (
          <CaSection key={id} id={id} title={title} note={`${rows.length} clubs`}>
            <P6Table
              id={id}
              ariaLabel={title}
              columns={columns}
              rows={rows}
              rowKey={(row) => routeKey(row.teamCode)}
              caption="Home-and-away ladder at the end of the season."
            />
          </CaSection>
        );
      })}

      <CaSection id="results" title="Results" note={`${matches.length} of ${allMatches.length} matches`}>
        <div className="ds-ca-filters">
          <TableFilters
            action={aflwSeasonPath(seasonKey)}
            anchor="results"
            fields={matchFields}
            values={matchValues}
            title="Filter results"
            submitLabel="Apply"
          />
        </div>
        {matches.length === 0 ? (
          <EmptyState title="No matches match those filters">Try clearing the club or widening the margin.</EmptyState>
        ) : (
          <P6Table id="results" ariaLabel={`${season.displayLabel} results`} columns={results} rows={matches} rowKey={matchKeyOf} />
        )}
      </CaSection>

      <section className="ds-ca-section" id="leading-goalkickers">
        <Disclosure title="Leading goalkickers" note={`Career totals · top ${leaderLimit}`}>
          <P6Table
            id="leaders"
            ariaLabel="Leading goalkickers"
            columns={LEADER_COLUMNS}
            rows={leaders.rows}
            rowKey={(p) => routeKey(p.slug)}
            caption={
              'Players who appeared this season, ranked by career goals. Season-only '
              + 'totals are on each player’s own page.'
            }
          />
        </Disclosure>
      </section>
    </div>
  );
}
