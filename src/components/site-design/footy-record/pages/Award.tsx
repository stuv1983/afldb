// components | footy-record Award presentation: one award's history, leaders and winners
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import { Breadcrumbs } from '@/components/Breadcrumbs';
import { FilterErrors } from '@/components/FilterErrors';
import type { AwardDesignProps } from '@/components/site-design/pages/types-p4';
import { StatValue } from '@/components/site-design/primitives/StatValue';
import { TableFilters } from '@/components/TableFilters';
import { UnmatchedPlayer } from '@/components/UnmatchedPlayer';
import {
  awardPath,
  awardSeasonPath,
  clubPath,
  formatNumber,
  formatSpan,
  isLinked,
  playerPath,
  seasonPath,
  shouldShowUnmatched,
} from '@/lib/format';

import { FrBlank, FrFigures, FrFold, sortedBy } from './fr-p3-parts';
import { FrEmpty, FrLedger, FrName, FrP4Masthead, type FrLedgerColumn } from './fr-p4-parts';

type Winner = AwardDesignProps['winners'][number];
type Leader = AwardDesignProps['leaders'][number];
type NominationSeason = AwardDesignProps['nominationSeasons'][number];
type NominationClub = AwardDesignProps['nominationClubs'][number];
type TeamSeason = { season: number; selected: number; captain: Winner | undefined };

const LEADER_COLUMNS: FrLedgerColumn<Leader>[] = [
  {
    key: 'player',
    label: 'Player',
    kind: 'text',
    render: (l) => <FrName name={l.displayName} slug={l.slug} playerId={l.playerId} />,
  },
  { key: 'wins', label: 'Wins', kind: 'stat', value: (l) => l.wins },
  { key: 'seasons', label: 'Seasons', kind: 'text', render: (l) => l.seasons },
];

const CLUB_COLUMNS: FrLedgerColumn<NominationClub>[] = [
  { key: 'club', label: 'Club', kind: 'text', render: (c) => <Link href={clubPath(c.slug)}>{c.name}</Link> },
  { key: 'nominations', label: 'Nominations', kind: 'stat', value: (c) => c.nominations },
  { key: 'winners', label: 'Winners', kind: 'stat', value: (c) => c.winners },
];

/** The winners table's columns; the votes column exists only where the page found a recorded vote (`showVotes`). */
function winnerColumns(showVotes: boolean): FrLedgerColumn<Winner>[] {
  const columns: FrLedgerColumn<Winner>[] = [
    {
      key: 'season',
      label: 'Season',
      kind: 'text',
      render: (w) => (w.season ? <Link href={seasonPath(w.season)}>{w.season}</Link> : <FrBlank />),
    },
    {
      key: 'player',
      label: 'Player',
      kind: 'text',
      render: (w) => (
        <>
          <FrName
            name={w.playerName}
            slug={w.playerId && isLinked(w.linkStatus) ? w.playerSlug : null}
            playerId={w.playerId && isLinked(w.linkStatus) ? w.playerId : null}
          />
          {shouldShowUnmatched({ linkStatus: w.linkStatus, clubName: w.clubNameRaw ?? w.clubName, clubId: w.clubId }) && (
            <UnmatchedPlayer targetTable="award_winners" targetId={w.id} />
          )}
        </>
      ),
    },
    {
      key: 'club',
      label: 'Club',
      kind: 'text',
      render: (w) =>
        w.clubSlug ? <Link href={clubPath(w.clubSlug)}>{w.clubName}</Link> : <span className="ds-fr-muted">{w.clubNameRaw ?? '—'}</span>,
    },
  ];
  // Votes are Classic's text (`w.votes ?? —`): an award vote is a source string, not a recorded statistic.
  if (showVotes) {
    columns.push({ key: 'votes', label: 'Votes', kind: 'text', align: 'end', render: (w) => w.votes ?? <FrBlank /> });
  }
  return columns;
}

/**
 * `/awards/[slug]` in Footy Record (AFLDB-ISSUE-388 P4): an award's history as a masthead, a totals strip and Classic's
 * sections in Classic's order (nominations by season, teams by season, multiple winners, nominations by club, every
 * winner). The winners fold carries the `#winners` anchor, the filter panel and Classic's empty sentence; an unlinked
 * winner is the source's spelling in plain text with no link. Season counts and nominations are statistics (`n/r`).
 */
export function FootyRecordAward({
  award,
  winners,
  leaders,
  nominationSeasons,
  nominationClubs,
  seasonsOfTeam,
  unlinked,
  isRisingStar,
  isTeam,
  showVotes,
  winnerFields,
  winnerValues,
  errors,
  filteredWinners,
  breadcrumbs,
}: AwardDesignProps) {
  const teamSeasons: TeamSeason[] = seasonsOfTeam.map((season) => {
    const members = winners.filter((w) => w.season === season);
    return { season, selected: members.length, captain: members.find((m) => m.isCaptain) };
  });
  const winnerSeasons = winners.map((w) => w.season).filter((s): s is number => s !== null);
  const coverage = winnerSeasons.length > 0 ? `${Math.min(...winnerSeasons)}–${Math.max(...winnerSeasons)}` : null;

  const seasonLink = (season: number) => <Link href={awardSeasonPath(award.slug, season)}>{season}</Link>;
  const teamColumns: FrLedgerColumn<TeamSeason>[] = [
    { key: 'season', label: 'Season', kind: 'text', render: (t) => seasonLink(t.season) },
    { key: 'selected', label: 'Selected', kind: 'stat', value: (t) => t.selected },
    {
      key: 'captain',
      label: 'Captain',
      kind: 'text',
      render: (t) =>
        t.captain ? (
          t.captain.playerId && isLinked(t.captain.linkStatus) ? (
            <Link href={playerPath(t.captain.playerSlug!, t.captain.playerId)}>{t.captain.playerName}</Link>
          ) : (
            t.captain.playerName
          )
        ) : (
          <FrBlank />
        ),
    },
  ];
  const nominationColumns: FrLedgerColumn<NominationSeason>[] = [
    { key: 'season', label: 'Season', kind: 'text', render: (s) => seasonLink(s.season) },
    { key: 'nominations', label: 'Nominations', kind: 'stat', value: (s) => s.nominations },
    { key: 'winner', label: 'Winner', kind: 'text', render: (s) => s.winner ?? <FrBlank /> },
  ];

  return (
    <div className="ds-page ds-fr-record-board" data-ds-page="award">
      <Breadcrumbs items={breadcrumbs} />

      <FrP4Masthead kicker={isTeam ? 'Representative team' : 'Award'} title={award.name}>
        <p className="ds-fr-lede">
          {award.clubSlug && (
            <>
              <Link href={clubPath(award.clubSlug)}>{award.clubName}</Link>
              {' · '}
            </>
          )}
          {award.competition ? `${award.competition} · ` : ''}
          {formatSpan(award.firstSeason, award.lastSeason)}
        </p>
      </FrP4Masthead>

      {award.description && <p className="ds-fr-notice">{award.description}</p>}

      <FrFigures
        table="award-summary"
        row="summary"
        ariaLabel={`${award.name} totals`}
        items={[
          { label: 'Seasons', col: 'seasons', node: <StatValue value={award.seasonCount} glyph="nr" /> },
          { label: isTeam ? 'Selections' : 'Winners', col: 'winners', node: <StatValue value={award.winnerCount} glyph="nr" /> },
          ...(isRisingStar
            ? [{
                label: 'Nominations',
                col: 'nominations',
                node: <StatValue value={nominationSeasons.reduce((n, s) => n + s.nominations, 0)} glyph="nr" />,
              }]
            : []),
          ...(unlinked > 0
            ? [{ label: 'Unlinked names', col: 'unlinked', node: <StatValue value={unlinked} glyph="nr" /> }]
            : []),
        ]}
      />

      {unlinked > 0 && (
        <p className="ds-fr-notice">
          {formatNumber(unlinked)} of these {formatNumber(award.winnerCount)} entries name a player AFLDB could not identify
          with confidence — most often a state-league footballer with no VFL/AFL record. They are listed as the source
          spelled them, without a link.
        </p>
      )}

      {isRisingStar && (
        <section className="ds-fr-section">
          <p className="ds-fr-section-note">
            One player is nominated each round. Every nomination since 1993 is recorded, with the match statistics that
            earned it.
          </p>
          <FrFold title="Nominations by season">
            <FrLedger
              id="nominations-by-season"
              columns={nominationColumns}
              rows={sortedBy(nominationSeasons, (s) => s.season, 'number', 'desc')}
              rowKey={(s) => s.season}
              ariaLabel="Nominations by season"
            />
          </FrFold>
        </section>
      )}

      {isTeam && (
        <section className="ds-fr-section">
          <FrFold title="Teams by season">
            <FrLedger
              id="teams-by-season"
              columns={teamColumns}
              rows={sortedBy(teamSeasons, (t) => t.season, 'number', 'desc')}
              rowKey={(t) => t.season}
              ariaLabel="Teams by season"
            />
          </FrFold>
        </section>
      )}

      {leaders.length > 0 && (
        <section className="ds-fr-section">
          {coverage && (
            <p className="ds-fr-section-note">Counted across the seasons AFLDB holds for this award ({coverage}).</p>
          )}
          <FrFold title="Multiple winners">
            <FrLedger
              id="multiple-winners"
              columns={LEADER_COLUMNS}
              rows={sortedBy(leaders, (l) => l.wins, 'number', 'desc')}
              rowKey={(l) => (l.playerId !== null && l.slug !== null ? String(l.playerId) : l.displayName)}
              ariaLabel="Multiple winners"
              pin={1}
            />
          </FrFold>
        </section>
      )}

      {isRisingStar && nominationClubs.length > 0 && (
        <section className="ds-fr-section">
          <p className="ds-fr-section-note">
            Counted by club as a continuing entity, so Footscray and Western Bulldogs nominations are one club’s.
          </p>
          <FrFold title="Nominations by club">
            <FrLedger
              id="nominations-by-club"
              columns={CLUB_COLUMNS}
              rows={sortedBy(nominationClubs, (c) => c.nominations, 'number', 'desc')}
              rowKey={(c) => c.slug}
              ariaLabel="Nominations by club"
              pin={1}
            />
          </FrFold>
        </section>
      )}

      {!isTeam && (
        <section className="ds-fr-section">
          <FrFold
            id="winners"
            title="Every winner"
            count={
              filteredWinners.length === winners.length
                ? `${winners.length} winners`
                : `${filteredWinners.length} of ${winners.length} winners`
            }
          >
            <div className="ds-fr-filters">
              <TableFilters
                action={awardPath(award.slug)}
                anchor="winners"
                fields={winnerFields}
                values={winnerValues}
                title="Filter winners"
                submitLabel="Apply"
              />
            </div>
            <FilterErrors errors={errors} />
            {filteredWinners.length === 0 ? (
              <FrEmpty title="No winners match those filters">Try clearing the club or widening the season range.</FrEmpty>
            ) : (
              <FrLedger
                id="winners"
                columns={winnerColumns(showVotes)}
                rows={sortedBy(filteredWinners, (w) => w.season, 'number', 'desc')}
                rowKey={(w) => w.id}
                ariaLabel={`${award.name}: every winner`}
                pin={1}
              />
            )}
          </FrFold>
        </section>
      )}
    </div>
  );
}
