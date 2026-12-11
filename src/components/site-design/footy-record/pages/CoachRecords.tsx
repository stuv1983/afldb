// components | footy-record CoachRecords presentation: the coaching leaderboards
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import { Breadcrumbs } from '@/components/Breadcrumbs';
import type { CoachRecordsDesignProps } from '@/components/site-design/pages/types-p4';
import type { CoachRecordRow } from '@/db/queries/coaches';
import { coachProfilePath, formatPercentage, formatSpan } from '@/lib/format';
import { coachSlug } from '@/lib/slugs';

import { FrFold, sortedBy } from './fr-p3-parts';
import { FrLedger, FrP4Masthead, type FrLedgerColumn } from './fr-p4-parts';

/** Every coach row links to the COACH page, player-linked or not (Classic, AFLDB-ISSUE-170 Stage 1E). */
const coach = (r: CoachRecordRow) => (
  <Link href={coachProfilePath({ slug: coachSlug(r.displayName), coachId: r.coachId })}>{r.displayName}</Link>
);

const RANK = { key: 'rank', label: '#', kind: 'text', align: 'end' } as const;
const SPAN = { key: 'span', label: 'Seasons played', abbr: 'Seasons', kind: 'text' } as const;
/** `winPct` is Classic's `formatPercentage` over a nullable string: null is not recorded, '0' prints 0.0 and is a value. */
const WIN_PCT = {
  key: 'winPct',
  label: 'Win percentage',
  abbr: 'Win %',
  kind: 'stat',
  source: (r: CoachRecordRow) => r.winPct,
  format: formatPercentage,
} as const;

const GAMES_COLUMNS: FrLedgerColumn<CoachRecordRow>[] = [
  { ...RANK, render: (r) => r.rank },
  { key: 'coach', label: 'Coach', kind: 'text', render: coach },
  { ...SPAN, render: (r) => formatSpan(r.firstSeason, r.lastSeason) },
  { key: 'games', label: 'Games', kind: 'stat', value: (r) => r.games },
  { key: 'record', label: 'Wins, losses, draws', abbr: 'W–L–D', kind: 'text', align: 'end', render: (r) => `${r.wins}–${r.losses}–${r.draws}` },
  WIN_PCT,
  { key: 'finals', label: 'Finals played', abbr: 'Finals', kind: 'stat', value: (r) => r.finals },
  { key: 'grandFinals', label: 'Grand Finals', abbr: 'GF', kind: 'stat', value: (r) => r.grandFinals },
  { key: 'premierships', label: 'Premierships', abbr: 'Prem', kind: 'stat', value: (r) => r.premierships },
];

const WIN_PCT_COLUMNS: FrLedgerColumn<CoachRecordRow>[] = [
  { ...RANK, render: (r) => r.rank },
  { key: 'coach', label: 'Coach', kind: 'text', render: coach },
  { ...SPAN, render: (r) => formatSpan(r.firstSeason, r.lastSeason) },
  { key: 'games', label: 'Games', kind: 'stat', value: (r) => r.games },
  WIN_PCT,
  { key: 'premierships', label: 'Premierships', abbr: 'Prem', kind: 'stat', value: (r) => r.premierships },
];

/**
 * `/records/coaches` in Footy Record (AFLDB-ISSUE-388 P4): the two Classic boards as ruled ledgers, rank and coach
 * pinned, `rank` order as Classic. A coach with no decided games has a null win percentage, which prints `n/r` and
 * never 0.0; W–L–D is plain count text. Both folds carry Classic's anchors.
 */
export function FootyRecordCoachRecords({ title, definition, minGames, byGames, byWinPct, breadcrumbs }: CoachRecordsDesignProps) {
  return (
    <div className="ds-page ds-fr-record-board" data-ds-page="records-coaches">
      <Breadcrumbs items={breadcrumbs} />

      <FrP4Masthead kicker="Record book" title={title}>
        <p className="ds-fr-lede">{definition}</p>
      </FrP4Masthead>

      <div className="ds-fr-section">
        <FrFold id="most-games" title="Most games coached" count={`${byGames.length} shown`}>
          <FrLedger
            id="most-games"
            columns={GAMES_COLUMNS}
            rows={sortedBy(byGames, (r) => r.rank, 'number', 'asc')}
            rowKey={(r) => r.coachId}
            ariaLabel="Most games coached"
            pin={2}
          />
        </FrFold>
      </div>

      <div className="ds-fr-section">
        <FrFold
          id="best-win-pct"
          title="Best win percentage"
          count={`Minimum ${minGames} games coached · ${byWinPct.length} shown`}
        >
          <FrLedger
            id="best-win-pct"
            columns={WIN_PCT_COLUMNS}
            rows={sortedBy(byWinPct, (r) => r.rank, 'number', 'asc')}
            rowKey={(r) => r.coachId}
            ariaLabel="Best coaching win percentage"
            pin={2}
          />
        </FrFold>
      </div>

      <section className="ds-fr-section">
        <h2>About this record</h2>
        <p>
          Games, results and finals are counted from the canonical per-match coaching assignment (
          <code>match_coaches</code>), not from the AFL Tables coach index’s own stored total, which is evidence only. A
          coach who also played at senior level links to their player profile rather than a separate coach-only page. The{' '}
          {minGames}-game minimum for the win-percentage board is this page’s own choice — AFLDB has no existing
          percentage-record convention to follow.
        </p>
        <p className="ds-fr-muted">
          Browse every coach, including those below the games/win-percentage thresholds, on the{' '}
          <Link href="/coaches">Coaches</Link> index.
        </p>
      </section>
    </div>
  );
}
