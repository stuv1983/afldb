// components | Club Archive player compare strips tables honours and gaps
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';
import type { ReactNode } from 'react';

import { PlayerPicker } from '@/components/PlayerPicker';
import { HookedTable } from '@/components/site-design/club-archive/pages/p3-parts';
import {
  brownlowCol,
  formattedStatCol,
  statCol,
  textCol,
} from '@/components/site-design/club-archive/pages/p5-parts';
import type {
  CompareLink,
  PlayersCompareComparisonProps,
  PlayersCompareDesignProps,
} from '@/components/site-design/pages/types-p5';
import { DsBodyCell, DsCaptioned, DsHeadCell } from '@/components/site-design/primitives/DsStatTable';
import { NotRecordedKey } from '@/components/site-design/primitives/NotRecordedKey';
import { StatValue } from '@/components/site-design/primitives/StatValue';
import { DS_TABLE_CLASSES, dsTableMarks, type DsColumn } from '@/components/site-design/primitives/table-model';
import type { PlayerProfile } from '@/db/queries/players';
import { clubPath, formatDate, formatNumber, formatSpan, NOT_RECORDED, playerPath } from '@/lib/format';

type Comparison = PlayersCompareComparisonProps;
type CareerRow = Comparison['careerRows'][number];
type StatRow = Comparison['statRows'][number];

/**
 * The note both comparison tables carry (V-CA-04, ISSUE-388 P5 visual review FIX-4). The Leader column prints `—` for a tie and for a
 * figure that cannot be compared (`leader()` in `src/app/players/compare/page.tsx`, unchanged), and the site footer says `—` means not
 * collected; this sentence says what the mark means in this column. It is the same in all three designs and never calls the mark a "dash".
 */
const LEADER_NOTE = '— under Leader means neither player leads: the two figures are level, or cannot be compared.';

/** The two pickers and the hidden `rel` and `basis` fields: Classic's `PlayerPicker`, unchanged, in a catalogue frame. */
export function CompareForm({ aPlayer, bPlayer, rel, basis }: Pick<PlayersCompareDesignProps, 'rel' | 'basis'> & {
  aPlayer: PlayerProfile | null;
  bPlayer: PlayerProfile | null;
}) {
  return (
    <form action="/players/compare" method="get" className="ds-ca-compare-form">
      <div className="ds-ca-compare-pickers">
        <PlayerPicker
          name="a"
          label="First player"
          initialSelected={aPlayer ? { id: aPlayer.id, label: aPlayer.displayName } : null}
        />
        <span className="ds-ca-muted" aria-hidden="true">vs</span>
        <PlayerPicker
          name="b"
          label="Second player"
          initialSelected={bPlayer ? { id: bPlayer.id, label: bPlayer.displayName } : null}
        />
      </div>
      <input type="hidden" name="rel" value={rel} />
      <input type="hidden" name="basis" value={basis} />
      <button type="submit" className="ds-ca-button">Compare</button>
    </form>
  );
}

/** The two players side by side: name (linked), span, then games and goals, in Classic's order. */
export function PlayersStrip({ a, b }: { a: PlayerProfile; b: PlayerProfile }) {
  return (
    <div data-ds-table="players-strip">
      <div className="ds-ca-pair" data-ds-row="strip">
        {[a, b].map((p) => (
          <div className="ds-ca-pair-side" key={p.id}>
            <div className="ds-ca-pair-name"><Link href={playerPath(p.slug, p.id)}>{p.displayName}</Link></div>
            <div className="ds-ca-pair-span">{formatSpan(p.debutSeason, p.finalSeason)}</div>
            <div className="ds-ca-pair-note">{formatNumber(p.games)} games · {formatNumber(p.goals)} goals</div>
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * A comparison table whose cells can differ in kind from row to row (the career table's "Brownlow votes" row is a
 * Brownlow text cell, every other measure a statistic). `cells(row)` returns the columns for that row, same keys.
 */
function RowKindTable<Row>({ id, head, rows, rowKey, cells, ariaLabel, caption }: {
  id: string;
  head: readonly DsColumn<Row>[];
  rows: readonly Row[];
  rowKey: (row: Row) => string;
  cells: (row: Row) => readonly DsColumn<Row>[];
  ariaLabel: string;
  caption?: ReactNode;
}) {
  return (
    <div data-ds-table={id}>
      <div className="ds-table-block">
        <DsCaptioned caption={caption}>
          <div className={DS_TABLE_CLASSES.scroll} role="region" tabIndex={0} aria-label={ariaLabel} data-ds-scroll="">
            <table className={DS_TABLE_CLASSES.table} {...dsTableMarks(head)}>
              <thead>
                <tr>{head.map((column) => <DsHeadCell key={column.key} column={column} />)}</tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={rowKey(row)} data-ds-row={rowKey(row)}>
                    {cells(row).map((column) => (
                      <DsBodyCell key={column.key} column={column} row={row} glyph="not-rec" rowHeader={column.rowHeader === true} />
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </DsCaptioned>
        <NotRecordedKey glyph="not-rec" />
      </div>
    </div>
  );
}

export function CareerTable({ rows, aName, bName }: { rows: readonly CareerRow[]; aName: string; bName: string }) {
  const measure = textCol<CareerRow>('measure', 'Measure', (r) => r.label, { rowHeader: true });
  const leader = textCol<CareerRow>('leader', 'Leader', (r) => <span className="ds-ca-muted">{r.leader}</span>);
  const statA = statCol<CareerRow>('a', aName, (r) => r.x);
  const statB = statCol<CareerRow>('b', bName, (r) => r.y);
  // Classic's own text (`formatNumber`) for the Brownlow row: never `StatValue`, never `data-not-recorded`.
  const textA = brownlowCol<CareerRow>('a', aName, (r) => formatNumber(r.x));
  const textB = brownlowCol<CareerRow>('b', bName, (r) => formatNumber(r.y));
  return (
    <RowKindTable
      id="career"
      ariaLabel="Career comparison"
      caption={LEADER_NOTE}
      head={[measure, statA, statB, leader]}
      rows={rows}
      rowKey={(r) => r.label}
      cells={(r) => (r.label === 'Brownlow votes' ? [measure, textA, textB, leader] : [measure, statA, statB, leader])}
    />
  );
}

export function StatisticsTable({ rows, aName, bName }: { rows: readonly StatRow[]; aName: string; bName: string }) {
  // `fmtX` is Classic's text; its own "not recorded" text marks a figure that was not recorded (a null total or no games).
  const source = (text: string) => (text === NOT_RECORDED ? null : text);
  const columns: DsColumn<StatRow>[] = [
    textCol('statistic', 'Statistic', (r) => r.label, { rowHeader: true }),
    formattedStatCol('a', aName, (r) => source(r.fmtX), String),
    formattedStatCol('b', bName, (r) => source(r.fmtY), String),
    textCol('leader', 'Leader', (r) => <span className="ds-ca-muted">{r.leader}</span>),
  ];
  return <HookedTable id="statistics" ariaLabel="Statistics comparison" columns={columns} rows={rows} rowKey={(r) => r.label} caption={LEADER_NOTE} />;
}

/** A strip of switch links (`Compare by`, `Show`): one row, the current link marked `aria-current`. */
export function SwitchNav<T extends string>({ id, label, prompt, links }: {
  id: string;
  label: string;
  prompt: string;
  links: readonly CompareLink<T>[];
}) {
  return (
    <div data-ds-table={id}>
      <nav className="ds-ca-switch" aria-label={label} data-ds-row="links">
        <span className="ds-ca-switch-label">{prompt}</span>
        {links.map((link) => (
          <Link key={link.value} href={link.href} className="ds-ca-switch-link" aria-current={link.current ? 'true' : undefined}>
            {link.label}
          </Link>
        ))}
      </nav>
    </div>
  );
}

/** Statistics only one player could have recorded: a closed disclosure naming each, Classic's words. */
export function GapsDisclosure({ gaps, a, b }: { gaps: Comparison['gaps']; a: PlayerProfile; b: PlayerProfile }) {
  return (
    <div data-ds-table="gaps">
      <details className="ds-ca-gaps" data-ds-row="list">
        <summary>{gaps.length} statistic{gaps.length === 1 ? '' : 's'} not comparable across these eras</summary>
        <ul className="ds-ca-list">
          {gaps.map((g) => {
            const have = g.have === 'a' ? a : b;
            const lack = g.have === 'a' ? b : a;
            return (
              <li key={g.stat}>
                {g.label}: recorded for {have.displayName} but not for {lack.displayName}{' '}
                ({formatSpan(lack.debutSeason, lack.finalSeason)}) — not comparable.
              </li>
            );
          })}
        </ul>
      </details>
    </div>
  );
}

function HonourItems({ honours }: { honours: Comparison['honoursA'] }): ReactNode {
  return (
    <ul className="ds-ca-list">
      {honours.hallOfFame && (
        <li>Australian Football Hall of Fame{honours.hallOfFame.inductedYear ? ` (${honours.hallOfFame.inductedYear})` : ''}</li>
      )}
      {/* Every list total counts must also render here, or a player whose only honour is one of them shows an empty list. */}
      {honours.firstKickGoal && (
        <li>
          {honours.firstKickGoal.consecutiveGoalKicks > 1
            ? `Goal with each of their first ${honours.firstKickGoal.consecutiveGoalKicks} VFL/AFL kicks`
            : 'Goal with their first VFL/AFL kick'} — {honours.firstKickGoal.season}
        </li>
      )}
      {honours.awards.map((a) => (
        <li key={a.slug}>{a.name}{a.wins > 1 ? ` ×${a.wins}` : ''} — {a.seasons}</li>
      ))}
      {honours.nominations.length > 0 && (
        <li>
          Rising Star nomination{honours.nominations.length > 1 ? `s ×${honours.nominations.length}` : ''}
          {' — '}
          {[...new Set(honours.nominations.map((n) => n.season))].join(', ')}
        </li>
      )}
      {honours.allAustralian.length > 0 && <li>All-Australian ×{honours.allAustralian.length}</li>}
      {honours.captaincies.length > 0 && (
        <li>Captain: {honours.captaincies.map((c) => c.clubName).filter((v, i, all) => all.indexOf(v) === i).join(', ')}</li>
      )}
      {honours.honourTeams.map((t) => <li key={t.teamName}>{t.teamName}</li>)}
    </ul>
  );
}

/** One panel per player: the name, then the honours list or Classic's "no rows" line. */
export function HonoursPanels({ a, b, honoursA, honoursB }: {
  a: PlayerProfile;
  b: PlayerProfile;
  honoursA: Comparison['honoursA'];
  honoursB: Comparison['honoursB'];
}) {
  const sides = [
    { id: 'honours-a', player: a, honours: honoursA },
    { id: 'honours-b', player: b, honours: honoursB },
  ];
  return (
    <div className="ds-ca-honours">
      {sides.map(({ id, player, honours }) => (
        <div key={id} data-ds-table={id}>
          <div className="ds-ca-honour" data-ds-row="list">
            <strong>{player.displayName}</strong>
            {honours.total === 0 ? (
              <p className="ds-ca-muted">No linked award or selection rows.</p>
            ) : (
              <HonourItems honours={honours} />
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

/** The teammates and opponents counts: a figures strip whose two cells are statistics (a recorded zero is 0). */
export function SharedStrip({ overlap }: { overlap: Comparison['overlap'] }) {
  const tiles = [
    { col: 'together', value: overlap.together, label: 'As teammates', from: overlap.togetherFrom, to: overlap.togetherTo },
    { col: 'against', value: overlap.against, label: 'As opponents', from: overlap.againstFrom, to: overlap.againstTo },
  ];
  return (
    <div data-ds-table="shared-strip">
      <div className="ds-ca-pair" data-ds-row="strip">
        <div data-ds-table="shared" className="ds-ca-pair-cells">
          <div className="ds-ca-pair-cells" data-ds-row="summary">
            {tiles.map((tile) => (
              <div className="ds-ca-pair-side" key={tile.col}>
                <div className="ds-ca-pair-count" data-ds-col={tile.col} data-ds-kind="stat">
                  <StatValue value={tile.value} glyph="not-rec" />
                </div>
                <div className="ds-ca-pair-span">{tile.label}</div>
                {tile.value > 0 && <div className="ds-ca-pair-note">{formatSpan(tile.from, tile.to)}</div>}
              </div>
            ))}
          </div>
        </div>
      </div>
      <NotRecordedKey glyph="not-rec" />
    </div>
  );
}

/** The match-by-match table: Classic's order, the statistics `formatStat` text (null is not recorded, 0 is 0). */
export function MatchByMatchTable({ rows, aName, bName }: { rows: Comparison['headToHead']; aName: string; bName: string }) {
  type Row = Comparison['headToHead'][number];
  const columns: DsColumn<Row>[] = [
    textCol('date', 'Date', (m) => <Link href={`/matches/${m.matchId}`}>{formatDate(m.matchDate)}</Link>, { rowHeader: true }),
    textCol('season', 'Season', (m) => m.season),
    textCol('venue', 'Venue', (m) => m.venueName),
    textCol('relationship', 'Relationship', (m) => (
      <span className={m.relationship === 'teammates' ? 'ds-ca-teammates' : 'ds-ca-muted'}>
        {m.relationship === 'teammates' ? 'Teammates' : 'Opponents'}
      </span>
    )),
    textCol('aClub', aName, (m) => <Link href={clubPath(m.aClubSlug)}>{m.aClubName}</Link>),
    statCol('aGoals', 'Goals', (m) => m.aGoals, { abbr: 'G' }),
    statCol('aDisposals', 'Disposals', (m) => m.aDisposals, { abbr: 'D' }),
    textCol('bClub', bName, (m) => <Link href={clubPath(m.bClubSlug)}>{m.bClubName}</Link>),
    statCol('bGoals', 'Goals', (m) => m.bGoals, { abbr: 'G' }),
    statCol('bDisposals', 'Disposals', (m) => m.bDisposals, { abbr: 'D' }),
  ];
  return (
    <HookedTable id="match-by-match" ariaLabel="Match by match" columns={columns} rows={rows} rowKey={(m) => m.matchId} />
  );
}
