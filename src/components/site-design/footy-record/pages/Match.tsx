// components | footy-record Match presentation for the P5 route
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import { Breadcrumbs } from '@/components/Breadcrumbs';
import { JsonLd } from '@/components/JsonLd';
import type { MatchDesignProps, MatchSide } from '@/components/site-design/pages/types-p5';
import { StatValue } from '@/components/site-design/primitives/StatValue';
import type { DsColumn } from '@/components/site-design/primitives/table-model';
import type { MatchPlayerRow } from '@/db/queries/matches';
import {
  clubPath,
  formatDateLong,
  formatScore,
  formatStat,
  playerPath,
  venuePath,
} from '@/lib/format';

import { FrP4Masthead } from './fr-p4-parts';
import { FrP5Section, FrP5Table } from './fr-p5-parts';

/** Classic's squad order: disposals descending, a missing figure last (counted as -1), ties keeping the query order. */
const byDisposals = (players: readonly MatchPlayerRow[]): MatchPlayerRow[] =>
  [...players].sort((x, y) => (y.disposals ?? -1) - (x.disposals ?? -1));

const stat = (
  key: string,
  abbr: string,
  label: string,
  value: (p: MatchPlayerRow) => number | null,
): DsColumn<MatchPlayerRow> => ({ key, label, abbr, kind: 'stat', value });

const squadColumns = (hasBrownlow: boolean): DsColumn<MatchPlayerRow>[] => [
  {
    key: 'player',
    label: 'Player',
    kind: 'text',
    render: (p) => <Link href={playerPath(p.slug, p.playerId)}>{p.displayName}</Link>,
  },
  stat('goals', 'G', 'Goals', (p) => p.goals),
  stat('behinds', 'B', 'Behinds', (p) => p.behinds),
  stat('kicks', 'K', 'Kicks', (p) => p.kicks),
  stat('handballs', 'HB', 'Handballs', (p) => p.handballs),
  stat('disposals', 'D', 'Disposals', (p) => p.disposals),
  stat('marks', 'M', 'Marks', (p) => p.marks),
  stat('tackles', 'T', 'Tackles', (p) => p.tackles),
  stat('hitouts', 'HO', 'Hitouts', (p) => p.hitouts),
  // Match Brownlow votes: Classic's own text (`formatStat`), shown only when this match has any; never `StatValue`.
  ...(hasBrownlow
    ? [{
      key: 'bv',
      label: 'Brownlow votes',
      abbr: 'BV',
      kind: 'brownlow' as const,
      align: 'end' as const,
      render: (p: MatchPlayerRow) => formatStat(p.brownlowVotes),
    }]
    : []),
];

/**
 * `/matches/[id]` in Footy Record (AFLDB-ISSUE-388 P5): the match card. Classic's trail and `SportsEvent` JSON-LD
 * come first and the one `h1` follows, in Classic's order. The scoreboard is set like a programme result: both scores
 * large, the margin and the crowd beneath. Then the quarter-by-quarter table (`#quarter-by-quarter`) and one squad
 * table per club that lists players (`#squad-<club slug>`), each in Classic's default order. The section order is
 * Classic's fixed default (P5-I-8); nothing reorders or persists.
 */
export function FootyRecordMatch({
  match,
  periods,
  players,
  round,
  sides,
  hasBrownlow,
  lastPeriod,
  periodNumbers,
  periodLabels,
  schema,
  breadcrumbs,
}: MatchDesignProps) {
  const periodText = (side: MatchSide, q: number): string | null => {
    const own = periods.find((p) => p.clubId === side.clubId && p.period === q);
    return own && own.points !== null ? formatScore(own.goals, own.behinds, own.points) : null;
  };
  const periodColumns: DsColumn<MatchSide>[] = [
    {
      key: 'club',
      label: 'Club',
      kind: 'text',
      render: (side) => <Link href={clubPath(side.slug)}>{side.name}</Link>,
    },
    ...periodNumbers.map((q, i): DsColumn<MatchSide> => ({
      key: `period${q}`,
      label: periodLabels[i],
      kind: 'stat',
      align: 'end',
      source: (side) => periodText(side, q),
      format: String,
    })),
  ];
  const columns = squadColumns(hasBrownlow);
  const [home, away] = sides;
  const drawn = match.result === 'draw';

  return (
    <div className="ds-page ds-fr-p5-page" data-ds-page="match">
      <Breadcrumbs items={breadcrumbs} />
      <JsonLd data={schema} />

      <FrP4Masthead kicker={`${round} · ${match.season}`} title={`${match.homeName} v ${match.awayName}`}>
        <p className="ds-fr-lede">
          {formatDateLong(match.matchDate)} ·{' '}
          {match.venueSlug ? <Link href={venuePath(match.venueSlug)}>{match.venueName}</Link> : match.venueName}
          {match.matchEvent && <> · {match.matchEvent}</>}
        </p>
      </FrP4Masthead>

      <div data-ds-table="scoreboard">
        <div data-ds-row="strip" className="ds-fr-p5-scoreboard">
          <div className="ds-fr-p5-result ds-fr-p5-result-home">
            <span className="ds-fr-p5-result-score">{formatScore(home.goals, home.behinds, home.score)}</span>
            <span className="ds-fr-p5-result-club">{home.name}</span>
          </div>
          <div className="ds-fr-p5-result ds-fr-p5-result-away">
            <span className="ds-fr-p5-result-score">{formatScore(away.goals, away.behinds, away.score)}</span>
            <span className="ds-fr-p5-result-club">{away.name}</span>
          </div>
          <div className="ds-fr-p5-tile">
            <span className="ds-fr-p5-tile-value">{drawn ? 'Draw' : `${match.margin}`}</span>
            <span className="ds-fr-p5-tile-label">{drawn ? 'Result' : `${match.winnerName} by`}</span>
          </div>
          <div className="ds-fr-p5-tile">
            <div data-ds-table="crowd">
              <div data-ds-row="summary">
                <span className="ds-fr-p5-tile-value" data-ds-col="attendance" data-ds-kind="stat">
                  <StatValue value={match.attendance} />
                </span>
              </div>
            </div>
            <span className="ds-fr-p5-tile-label">Crowd</span>
          </div>
        </div>
      </div>

      <FrP5Section id="quarter-by-quarter" title="Quarter by quarter">
        <FrP5Table
          id="periods"
          ariaLabel="Quarter by quarter scores"
          caption={`Cumulative score at each break, as published.${lastPeriod > 4 ? ' ET periods are extra time.' : ''}`}
          columns={periodColumns}
          rows={sides}
          rowKey={(side) => side.slug}
          pin={1}
        />
      </FrP5Section>

      {sides.map((side) => {
        const squad = players.filter((p) => p.clubId === side.clubId);
        if (squad.length === 0) return null;
        const id = `squad-${side.slug}`;
        return (
          <FrP5Section key={side.clubId} id={id} title={side.name}>
            <p className="ds-fr-section-note">
              <Link href={clubPath(side.slug)}>{side.name}</Link>
            </p>
            <FrP5Table
              id={id}
              ariaLabel={`${side.name} players`}
              caption={`${squad.length} players`}
              columns={columns}
              rows={byDisposals(squad)}
              rowKey={(p) => p.playerId}
              pin={1}
            />
          </FrP5Section>
        );
      })}
    </div>
  );
}
