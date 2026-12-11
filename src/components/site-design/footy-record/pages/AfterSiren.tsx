// components | footy-record AfterSiren presentation: the two after-the-siren ledgers
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import { Breadcrumbs } from '@/components/Breadcrumbs';
import type { AfterSirenDesignProps } from '@/components/site-design/pages/types-p4';
import type { AfterSirenOccurrence, AfterSirenRecordRow } from '@/db/queries/after-siren';
import { formatDate, matchPath, playerPath, seasonPath } from '@/lib/format';

import { FrFold, sortedBy } from './fr-p3-parts';
import { FrLedger, FrP4Masthead, type FrLedgerColumn } from './fr-p4-parts';

const EFFECT_LABEL: Record<AfterSirenOccurrence['kickEffect'], string | null> = {
  won: 'won the match',
  drew: 'drew the match',
  none: null,
};

/** One occurrence as Classic prints it: the round (linked to the match when one resolved), the season, the opponent, date and effect. */
function Occurrence({ occurrence }: { occurrence: AfterSirenOccurrence }) {
  const effect = EFFECT_LABEL[occurrence.kickEffect];
  return (
    <div className="ds-fr-rb-occurrence">
      {occurrence.matchId !== null ? <Link href={matchPath(occurrence.matchId)}>{occurrence.roundRaw}</Link> : occurrence.roundRaw}{' '}
      <Link href={seasonPath(occurrence.season)}>{occurrence.season}</Link>
      {occurrence.opponentName && <> vs {occurrence.opponentName}</>}
      {occurrence.matchDate && <> · {formatDate(occurrence.matchDate)}</>}
      {effect && <> · {effect}</>}
    </div>
  );
}

const player = (r: AfterSirenRecordRow) => <Link href={playerPath(r.slug, r.playerId)}>{r.displayName}</Link>;

const ATTEMPT_COLUMNS: FrLedgerColumn<AfterSirenRecordRow>[] = [
  { key: 'player', label: 'Player', kind: 'text', render: player },
  {
    key: 'occurrences',
    label: 'First and latest attempt',
    kind: 'text',
    render: (r) => (
      <>
        <Occurrence occurrence={r.firstAttempt} />
        {r.lastAttempt.matchId !== r.firstAttempt.matchId && <Occurrence occurrence={r.lastAttempt} />}
      </>
    ),
  },
  { key: 'attempts', label: 'Attempts', kind: 'stat', value: (r) => r.attempts },
  { key: 'goals', label: 'Goals', kind: 'stat', value: (r) => r.goals },
  { key: 'behinds', label: 'Behinds', kind: 'stat', value: (r) => r.behinds },
  { key: 'misses', label: 'Misses', kind: 'stat', value: (r) => r.misses },
];

const GOAL_COLUMNS: FrLedgerColumn<AfterSirenRecordRow>[] = [
  { key: 'player', label: 'Player', kind: 'text', render: player },
  {
    key: 'occurrences',
    label: 'First and latest goal',
    kind: 'text',
    render: (r) => (
      <>
        {r.firstGoal && <Occurrence occurrence={r.firstGoal} />}
        {r.lastGoal && r.lastGoal.matchId !== r.firstGoal?.matchId && <Occurrence occurrence={r.lastGoal} />}
      </>
    ),
  },
  { key: 'goals', label: 'Goals', kind: 'stat', value: (r) => r.goals },
  { key: 'goalsToWin', label: 'Goals that won the match', abbr: 'To win', kind: 'stat', value: (r) => r.goalsToWin },
  { key: 'goalsToDraw', label: 'Goals that drew the match', abbr: 'To draw', kind: 'stat', value: (r) => r.goalsToDraw },
];

/**
 * `/records/after-the-siren` in Footy Record (AFLDB-ISSUE-388 P4): the two Classic boards as ruled ledgers, the name
 * pinned, each player's first and latest occurrence kept under their name with Classic's own round text (these rows
 * print no AFLDB round aside). Attempts and goals are counts, so a 0 prints 0. The "About this record" copy is Classic's.
 */
export function FootyRecordAfterSiren({ title, definition, byAttempts, byGoals, breadcrumbs }: AfterSirenDesignProps) {
  return (
    <div className="ds-page ds-fr-record-board" data-ds-page="records-after-siren">
      <Breadcrumbs items={breadcrumbs} />

      <FrP4Masthead kicker="Record book" title={title}>
        <p className="ds-fr-lede">{definition}</p>
      </FrP4Masthead>

      <div className="ds-fr-section">
        <FrFold id="most-attempts" title="Most attempts" count={`${byAttempts.length} shown`}>
          <FrLedger
            id="most-attempts"
            columns={ATTEMPT_COLUMNS}
            rows={sortedBy(byAttempts, (r) => r.attempts, 'number', 'desc')}
            rowKey={(r) => r.playerId}
            ariaLabel="Most after-the-siren attempts"
            pin={1}
          />
        </FrFold>
      </div>

      <div className="ds-fr-section">
        <FrFold id="most-goals" title="Most goals" count={`${byGoals.length} shown`}>
          <FrLedger
            id="most-goals"
            columns={GOAL_COLUMNS}
            rows={sortedBy(byGoals, (r) => r.goals, 'number', 'desc')}
            rowKey={(r) => r.playerId}
            ariaLabel="Most after-the-siren goals"
            pin={1}
          />
        </FrFold>
      </div>

      <section className="ds-fr-section">
        <h2>About this record</h2>
        <p>
          “Most attempts” is drawn from every recorded after-the-siren shot, whatever the outcome; “most goals” and its
          first/latest dates are drawn only from the goal rows, so a player’s earliest recorded miss can never stand in for
          their earliest recorded goal.
        </p>
        <p className="ds-fr-muted">
          See <Link href="/records/first-kick-goal">Goal with first VFL/AFL kick</Link> for the related career-opening
          record.
        </p>
      </section>
    </div>
  );
}
