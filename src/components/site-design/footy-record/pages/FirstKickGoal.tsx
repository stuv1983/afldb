// components | footy-record FirstKickGoal presentation: the first-kick goal register
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import { Breadcrumbs } from '@/components/Breadcrumbs';
import { FilterErrors } from '@/components/FilterErrors';
import type { FirstKickGoalDesignProps } from '@/components/site-design/pages/types-p4';
import { RoundLabel } from '@/components/site-design/primitives/RoundLabel';
import { StatValue } from '@/components/site-design/primitives/StatValue';
import { TableFilters } from '@/components/TableFilters';
import { UnmatchedPlayer } from '@/components/UnmatchedPlayer';
import { clubPath, formatNumber, isLinked, matchPath, NOT_RECORDED, playerPath, seasonPath } from '@/lib/format';

import { FrBlank, FrFold, sortedBy } from './fr-p3-parts';
import { FrLedger, FrP4Masthead, type FrLedgerColumn } from './fr-p4-parts';

type Kick = FirstKickGoalDesignProps['rows'][number];
type ClubRow = FirstKickGoalDesignProps['byClub'][number];
type DecadeRow = FirstKickGoalDesignProps['byDecade'][number];
type Highlight = NonNullable<FirstKickGoalDesignProps['highlights']['earliest']>;

const noteOf = (r: Kick): string =>
  [
    r.consecutiveGoalKicks > 1 ? `Goal with each of first ${r.consecutiveGoalKicks} kicks` : null,
    r.noFurtherCareerKicks ? 'Only career kick' : null,
    r.noFurtherCareerGoals && !r.noFurtherCareerKicks ? 'Only career goal' : null,
    r.kicklessMatchesBeforeFirstKick > 0
      ? `No kick in first ${r.kicklessMatchesBeforeFirstKick === 1 ? 'match' : `${r.kicklessMatchesBeforeFirstKick} matches`}`
      : null,
  ]
    .filter(Boolean)
    .join(' · ');

/** A club that may have no page: linked when AFLDB resolved it, otherwise Classic's muted dash. */
const club = (slug: string | null, name: string | null) =>
  slug && name ? <Link href={clubPath(slug)}>{name}</Link> : <FrBlank />;

const KICK_COLUMNS: FrLedgerColumn<Kick>[] = [
  {
    key: 'player',
    label: 'Player',
    kind: 'text',
    render: (r) => (
      <>
        {r.playerId !== null && r.playerSlug ? <Link href={playerPath(r.playerSlug, r.playerId)}>{r.playerName}</Link> : r.playerName}
        {!isLinked(r.linkStatus) && <UnmatchedPlayer targetTable="player_achievements" targetId={r.id} />}
      </>
    ),
  },
  { key: 'club', label: 'Club', kind: 'text', render: (r) => club(r.clubSlug, r.clubName) },
  { key: 'season', label: 'Season', kind: 'text', align: 'end', render: (r) => <Link href={seasonPath(r.season)}>{r.season}</Link> },
  {
    key: 'round',
    label: 'Round',
    kind: 'text',
    // The source's round (linked when the match resolved) plus the AFLDB Round aside where they differ (E4).
    render: (r) => (
      <RoundLabel
        roundRaw={r.roundRaw}
        matchRoundNumber={r.matchRoundNumber}
        href={r.matchId !== null ? matchPath(r.matchId) : null}
      />
    ),
  },
  { key: 'opponent', label: 'Opponent', kind: 'text', render: (r) => club(r.opponentSlug, r.opponentName) },
  { key: 'note', label: 'Note', kind: 'text', render: (r) => noteOf(r) || <FrBlank /> },
];

const CLUB_COLUMNS: FrLedgerColumn<ClubRow>[] = [
  { key: 'club', label: 'Club', kind: 'text', render: (c) => <Link href={clubPath(c.slug)}>{c.name}</Link> },
  { key: 'players', label: 'Players', kind: 'stat', value: (c) => c.players },
  { key: 'first', label: 'First', kind: 'text', align: 'end', render: (c) => c.earliest },
  { key: 'last', label: 'Most recent', kind: 'text', align: 'end', render: (c) => c.latest },
];

const DECADE_COLUMNS: FrLedgerColumn<DecadeRow>[] = [
  { key: 'decade', label: 'Decade', kind: 'text', render: (d) => `${d.decade}s` },
  { key: 'players', label: 'Players', kind: 'stat', value: (d) => d.players },
];

/** The earliest or most recent row: the season (a link when a row exists), then who kicked it and in which round. */
function Tile({
  row,
  label,
  highlight,
  fallbackSeason,
}: {
  row: 'earliest' | 'latest';
  label: string;
  highlight: Highlight | null;
  fallbackSeason: number | null;
}) {
  return (
    <div className="ds-fr-rb-tile" data-ds-row={row}>
      <p className="ds-fr-rb-tile-label">{label}</p>
      <p className="ds-fr-rb-tile-figure" data-ds-col="season" data-ds-kind="text">
        {highlight ? <Link href={seasonPath(highlight.season)}>{highlight.season}</Link> : (fallbackSeason ?? NOT_RECORDED)}
      </p>
      {highlight && (
        <p className="ds-fr-rb-tile-note">
          {highlight.playerId !== null && highlight.playerSlug ? (
            <Link href={playerPath(highlight.playerSlug, highlight.playerId)}>{highlight.playerName}</Link>
          ) : (
            highlight.playerName
          )}
          {' · '}
          <span data-ds-col="round" data-ds-kind="text">
            <RoundLabel
              roundRaw={highlight.roundRaw}
              matchRoundNumber={highlight.matchRoundNumber}
              href={highlight.matchId !== null ? matchPath(highlight.matchId) : null}
            />
          </span>
        </p>
      )}
    </div>
  );
}

/**
 * `/records/first-kick-goal` in Footy Record (AFLDB-ISSUE-388 P4): the register of players recognised as kicking a goal
 * with their first kick. The totals and the two highlight tiles are one block; the register, the by-club and the
 * by-decade ledgers follow in Classic's order, the register open with its filter panel and the `#players` anchor.
 * Every round, on the list and on both tiles, is `RoundLabel` (the source's label plus the AFLDB Round aside where the
 * numbers disagree, E4). Counts are statistics; the dash on an unresolved club or opponent is Classic's plain mark.
 */
export function FootyRecordFirstKickGoal({
  title,
  definition,
  summary,
  highlights,
  rows,
  byClub,
  byDecade,
  without,
  provenance,
  fields,
  values,
  errors,
  breadcrumbs,
}: FirstKickGoalDesignProps) {
  return (
    <div className="ds-page ds-fr-record-board" data-ds-page="records-first-kick-goal">
      <Breadcrumbs items={breadcrumbs} />

      <FrP4Masthead kicker="Record book" title={title}>
        <p className="ds-fr-lede">{definition}</p>
      </FrP4Masthead>

      <div className="ds-fr-career" data-ds-table="summary">
        <div className="ds-fr-rb-summary" data-ds-row="summary" role="group" aria-label="First-kick goal totals">
          <dl className="ds-fr-figures">
            <div>
              <dt>Recognised players</dt>
              <dd data-ds-col="total" data-ds-kind="stat" data-ds-align="end">
                <StatValue value={summary.total} glyph="nr" />
              </dd>
              {summary.unlinked > 0 && (
                <dd className="ds-fr-figure-note">{formatNumber(summary.linked)} matched to a player</dd>
              )}
            </div>
            <div>
              <dt>Multiple kicks</dt>
              <dd data-ds-col="multiKick" data-ds-kind="stat" data-ds-align="end">
                <Link href="/records/first-kick-goal?feature=multi-kick#players">
                  <StatValue value={summary.multiKick} glyph="nr" />
                </Link>
              </dd>
              <dd className="ds-fr-figure-note">a goal with each of their first 2+ kicks</dd>
            </div>
            <div>
              <dt>Only career goal</dt>
              <dd data-ds-col="onlyCareerGoal" data-ds-kind="stat" data-ds-align="end">
                <Link href="/records/first-kick-goal?feature=only-career-goal#players">
                  <StatValue value={summary.onlyCareerGoal} glyph="nr" />
                </Link>
              </dd>
            </div>
          </dl>
          <div className="ds-fr-rb-tiles" data-ds-table="highlights">
            <Tile row="earliest" label="Earliest" highlight={highlights.earliest} fallbackSeason={summary.earliestSeason} />
            <Tile row="latest" label="Most recent" highlight={highlights.latest} fallbackSeason={summary.latestSeason} />
          </div>
        </div>
      </div>

      <div className="ds-fr-section">
        <FrFold id="players" title="Every recognised player" count={`${formatNumber(rows.length)} shown`}>
          <div className="ds-fr-filters">
            <TableFilters action="/records/first-kick-goal" anchor="players" fields={fields} values={values} />
            <FilterErrors errors={errors} />
          </div>
          <FrLedger
            id="players"
            columns={KICK_COLUMNS}
            rows={sortedBy(rows, (r) => r.season, 'number', 'desc')}
            rowKey={(r) => r.id}
            ariaLabel="Every recognised first-kick goal"
            pin={1}
          />
        </FrFold>
      </div>

      <div className="ds-fr-section">
        <FrFold id="by-club" title="By club">
          <p className="ds-fr-section-note">Counted by lineage, so Footscray rows count toward the Western Bulldogs</p>
          <FrLedger
            id="by-club"
            columns={CLUB_COLUMNS}
            rows={sortedBy(byClub, (c) => c.name, 'text', 'asc')}
            rowKey={(c) => c.slug}
            ariaLabel="First-kick goals by club"
            pin={1}
          />
          {without.length > 0 && (
            <p className="ds-fr-muted">
              No recorded instance for{' '}
              {without.map((c, i) => (
                <span key={c.slug}>
                  <Link href={clubPath(c.slug)}>{c.name}</Link>
                  {i < without.length - 1 ? ', ' : ''}
                </span>
              ))}
              .
            </p>
          )}
        </FrFold>
      </div>

      <div className="ds-fr-section">
        <FrFold id="by-decade" title="By decade">
          <FrLedger
            id="by-decade"
            columns={DECADE_COLUMNS}
            rows={sortedBy(byDecade, (d) => d.decade, 'number', 'desc')}
            rowKey={(d) => d.decade}
            ariaLabel="First-kick goals by decade"
            pin={1}
          />
        </FrFold>
      </div>

      <section className="ds-fr-section">
        <h2>About this record</h2>
        <p>
          AFLDB stores no play-by-play data, so the claim itself — that a player’s first kick was a goal — cannot be
          recomputed from match statistics. It is recorded here as a cited fact. {formatNumber(summary.linked)} of{' '}
          {formatNumber(summary.total)} rows are matched to an AFLDB player, and {formatNumber(summary.matchesResolved)} are
          linked to the match itself; the rest are kept with the source’s own spelling rather than guessed at.
        </p>
        {provenance && (
          <p className="ds-fr-muted">
            Source:{' '}
            {provenance.url ? (
              <a href={provenance.url} rel="nofollow noopener noreferrer" target="_blank">
                {provenance.name}
              </a>
            ) : (
              provenance.name
            )}
            .
          </p>
        )}
      </section>
    </div>
  );
}
