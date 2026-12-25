import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import Link from 'next/link';

import { AcceptForm } from '@/app/admin/player-links/discrepancies/AcceptForm';
import {
  BACKLOG_STATUS_FILTERS,
  DOB_STATUS_FILTERS,
  INTERNAL_DOB_STATUS_FILTERS,
  listBacklogDiscrepancies,
  listBirthDateDisagreements,
  listConfirmedUnlinkedIdentities,
  listInternalBirthDateConflicts,
  type AdjudicationEntry,
  type BacklogDiscrepancyRow,
  type BacklogStatus,
  type BacklogStatusFilter,
  type DobDiscrepancyRow,
  type DobStatusFilter,
  type InternalDobConflictRow,
  type InternalDobStatusFilter,
} from '@/db/queries/player-discrepancies';
import { hasCapability } from '@/lib/auth/capabilities';
import { requireCapability } from '@/lib/auth/session';
import { formatDate, formatNumber, playerPath } from '@/lib/format';
import { firstValue } from '@/lib/params';

export const metadata: Metadata = { title: 'Player discrepancies', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

const BACKLOG_STATUS_LABELS: Record<BacklogStatus, string> = {
  open: 'Open',
  accepted: 'Accepted',
  reopen_pending: 'Evidence changed: reopens on next import',
  not_recorded: 'Not yet recorded: next import opens an issue',
};

/** The resolution the row would get, stated before anything is pressed. */
function proposedBacklog(row: BacklogDiscrepancyRow): string {
  switch (row.status) {
    case 'open':
      return `Accept with a reason: resolved as "accepted: <reason>" and stands while the source reports `
        + `${row.reportedGames ?? 'no'} game(s). Or link the person in Player links (a separate identity decision).`;
    case 'accepted':
      return `None: accepted against ${row.latestResolved?.recordedGames ?? '?'} game(s). A change in reported games reopens it.`;
    case 'reopen_pending':
      return `The next import opens a new issue: accepted against ${row.latestResolved?.recordedGames ?? '?'} game(s), `
        + `the source now reports ${row.reportedGames ?? 'none'}.`;
    case 'not_recorded':
      return 'The next import opens an issue. Nothing to accept yet.';
  }
}

const ADJUDICATION_STATE_LABELS: Record<AdjudicationEntry['state'], string> = {
  standing: 'standing',
  evidence_changed: 'does not cover the current evidence (superseded by changed evidence; kept as history)',
  awaiting_replay: 'not yet replayed on this database (the evidence still matches; the post-promotion replay puts it back)',
  reopened: 'reopened',
  superseded: 'superseded',
};

/**
 * AFLDB-ISSUE-419 review round 2, R2-L1: the decision row spans the whole (wide) table inside the sideways-scrolling
 * wrapper, so at a phone width its text and form ran past the visible edge. The block is held at the wrapper's left
 * edge and kept within the viewport, so it wraps where the administrator can read it without scrolling sideways.
 */
function DecisionBlock({ children }: { children: ReactNode }) {
  return (
    <div style={{ position: 'sticky', left: 0, maxWidth: 'min(48rem, calc(100vw - 3rem))', whiteSpace: 'normal' }}>
      {children}
    </div>
  );
}

/** The subject's decision history from the ledger (AFLDB-ISSUE-421), oldest first; nothing is ever removed from it. */
function AdjudicationHistory({ entries, describe }: {
  entries: AdjudicationEntry[];
  describe: (entry: AdjudicationEntry) => string;
}) {
  if (entries.length === 0) return null;
  return (
    <details style={{ marginTop: '0.3rem' }}>
      <summary className="muted">Decision history ({entries.length})</summary>
      <ol style={{ margin: '0.2rem 0 0', paddingLeft: '1.2rem' }}>
        {entries.map((e) => (
          <li key={e.id}>
            {e.decision === 'accepted' ? 'Accepted' : 'Reopened'} {formatDate(e.createdAt)} by admin {e.adminUserId}
            {' '}({describe(e)}): “{e.reason}”
            <span className="muted"> · decision {e.id} · {ADJUDICATION_STATE_LABELS[e.state]}</span>
          </li>
        ))}
      </ol>
    </details>
  );
}

function games(value: number | null): string {
  return value === null ? 'not recorded' : formatNumber(value);
}

function gamesLabel(value: number | null): string {
  return value === null ? 'games not recorded' : `${formatNumber(value)} ${value === 1 ? 'game' : 'games'}`;
}

/**
 * `/admin/player-links/discrepancies` (AFLDB-ISSUE-419): the player discrepancies AFLDB-ISSUE-416
 * round 2 records, reviewed and accepted without operator SQL.
 *
 * Three views: DraftGuru people the source reports with senior games but who are linked to no
 * player (`unlinked_player_with_games`), the confirmed-unlinked identities among them, and
 * birth-date disagreements (`dob_conflict`). The only action is an acceptance with a required
 * reason. Linking stays in /admin/player-links; the stored date of birth is never changed here.
 * The page is `data.playerLinks`; the birth-date section and its action need `data.dataEditor`.
 */
export default async function PlayerDiscrepanciesPage(
  { searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> },
) {
  const admin = await requireCapability('data.playerLinks');
  const canDob = hasCapability(admin, 'data.dataEditor');
  const params = await searchParams;

  const backlogParam = firstValue(params.backlog) ?? 'open';
  const backlogFilter: BacklogStatusFilter = (BACKLOG_STATUS_FILTERS as readonly string[]).includes(backlogParam)
    ? backlogParam as BacklogStatusFilter : 'open';
  const afterParam = Number(firstValue(params.after));
  const after = Number.isInteger(afterParam) && afterParam > 0 ? afterParam : null;
  const dobParam = firstValue(params.dob) ?? 'open';
  const dobFilter: DobStatusFilter = (DOB_STATUS_FILTERS as readonly string[]).includes(dobParam)
    ? dobParam as DobStatusFilter : 'open';
  const idobParam = firstValue(params.idob) ?? 'open';
  const idobFilter: InternalDobStatusFilter = (INTERNAL_DOB_STATUS_FILTERS as readonly string[]).includes(idobParam)
    ? idobParam as InternalDobStatusFilter : 'open';

  const [backlog, confirmed, dob, internalDob] = await Promise.all([
    listBacklogDiscrepancies({ filter: backlogFilter, after }),
    listConfirmedUnlinkedIdentities(),
    canDob ? listBirthDateDisagreements({ filter: dobFilter }) : Promise.resolve(null),
    canDob ? listInternalBirthDateConflicts({ filter: idobFilter }) : Promise.resolve(null),
  ]);

  const href = (next: Partial<{ backlog: string; after: number | null; dob: string; idob: string }>) => {
    const q = new URLSearchParams();
    const b = next.backlog ?? backlogFilter;
    if (b !== 'open') q.set('backlog', b);
    const a = 'after' in next ? next.after : null;
    if (a) q.set('after', String(a));
    const d = next.dob ?? dobFilter;
    if (d !== 'open') q.set('dob', d);
    const i = next.idob ?? idobFilter;
    if (i !== 'open') q.set('idob', i);
    const s = q.toString();
    return `/admin/player-links/discrepancies${s ? `?${s}` : ''}`;
  };

  return (
    <>
      <div className="page-header">
        <p className="muted"><Link href="/admin/player-links">← Player links</Link></p>
        <h1>Player discrepancies</h1>
        <p className="subtitle">
          Source evidence that disagrees with AFLDB, recorded by the importers as data issues. Accepting one
          records a reviewed decision with your reason; it never links, unlinks or creates a player and never
          changes a stored date of birth. An accepted discrepancy stays accepted across re-imports, and across a
          rebuild and promotion, until the source evidence changes, which reopens it. A standing acceptance can be
          reopened with a reason; every decision stays in its history.
        </p>
      </div>

      {backlog.awaitingReplay > 0 && (
        <p className="notice" role="status">
            <strong>{formatNumber(backlog.awaitingReplay)}</strong> recorded acceptance(s) are not yet applied on this
            database: the post-promotion replay has not been run here since the last rebuild, promotion or import, so
            those discrepancies show as open. They are not superseded and need no new decision; the operator runs{' '}
            <span className="mono" style={{ overflowWrap: 'anywhere' }}>tools/migration/replay_data_issue_adjudications.ts --apply</span>{' '}
            (docs/production-promotion.md section 8).
        </p>
      )}

      <section className="section" aria-labelledby="backlog-heading">
        <h2 id="backlog-heading">Source-reported games for unlinked players</h2>
        <p className="section-note">
          DraftGuru people the source reports with senior games who are linked to no AFLDB player
          (<span className="mono">unlinked_player_with_games</span>, written by the DraftGuru importer). Source:
          DraftGuru{backlog.snapshot
            ? <>; latest completed import {formatDate(backlog.snapshot.completedAt)}
              {backlog.snapshot.notes ? <> (<span className="mono" style={{ overflowWrap: 'anywhere' }}>{backlog.snapshot.notes}</span>)</> : null}</>
            : <>; no completed import recorded</>}.
          Evidence type: reported senior games. Games not recorded are unknown, never zero.
        </p>
        <p>
          {(['open', 'accepted', 'reopen_pending', 'not_recorded'] as const).map((s, i) => (
            <span key={s}>{i > 0 ? ' · ' : ''}{BACKLOG_STATUS_LABELS[s]}: <strong>{formatNumber(backlog.counts[s])}</strong></span>
          ))}
          {backlog.openOutsideBacklog > 0 && (
            <span> · Open issues for people no longer in the backlog (the next import resolves them):{' '}
              <strong>{formatNumber(backlog.openOutsideBacklog)}</strong></span>
          )}
        </p>
        <p>
          Show:{' '}
          {BACKLOG_STATUS_FILTERS.map((f, i) => (
            <span key={f}>{i > 0 ? ' · ' : ''}{f === backlogFilter
              ? <strong>{f}</strong>
              : <Link href={href({ backlog: f, after: null })}>{f}</Link>}</span>
          ))}
        </p>
        {backlog.rows.length === 0 ? (
          <div className="empty"><p>No people in this view.</p></div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th scope="col">Person</th>
                  <th scope="col">Reported</th>
                  <th scope="col">Draft picks</th>
                  <th scope="col">Status</th>
                </tr>
              </thead>
              {/* One tbody per person: the facts row, then a full-width proposed resolution and decision row, so the
                  form is never pushed off-screen by the evidence columns. */}
              {backlog.rows.map((row) => (
                <tbody key={row.draftPersonId}>
                  <tr>
                    <td>
                      {row.displayName}
                      <div className="muted mono" style={{ fontSize: '0.75rem' }}>{row.playerUrl}</div>
                      {row.confirmedUnlinked && <span className="badge">confirmed unlinked</span>}
                    </td>
                    <td className="nowrap">
                      {gamesLabel(row.reportedGames)}
                      <div className="muted" style={{ fontSize: '0.75rem' }}>{games(row.reportedGoals)} goals</div>
                      {row.openIssue && row.openIssue.recordedGames !== row.reportedGames && (
                        <div className="badge badge-warn">issue recorded {games(row.openIssue.recordedGames)}</div>
                      )}
                    </td>
                    <td style={{ fontSize: '0.8rem' }}>
                      {row.picks.length === 0 ? '—' : row.picks.map((p) => [p.draftYear, p.draftKind, p.pickNumber !== null ? `#${p.pickNumber}` : null]
                        .filter((x) => x !== null).join(' ')).join('; ')}
                    </td>
                    <td className="wide" style={{ fontSize: '0.85rem' }}>
                      <span className={row.status === 'open' ? 'badge badge-warn' : 'badge'}>{BACKLOG_STATUS_LABELS[row.status]}</span>
                      {row.openIssue && <div className="muted">issue {row.openIssue.id}, detected {formatDate(row.openIssue.detectedAt)}</div>}
                      {row.latestResolved && (
                        <div className="muted">
                          last resolved {formatDate(row.latestResolved.resolvedAt)}
                          {row.latestResolved.acceptedBy !== null ? ` by admin ${row.latestResolved.acceptedBy}` : ''}:
                          {' '}“{row.latestResolved.resolution ?? ''}”
                        </div>
                      )}
                      <div className="muted">{row.issueRows} issue row(s) in history</div>
                    </td>
                  </tr>
                  <tr>
                    <td colSpan={4} className="wide" style={{ fontSize: '0.8rem', paddingTop: 0 }}>
                      <DecisionBlock>
                        <div><strong>Proposed resolution:</strong> {proposedBacklog(row)}</div>
                        {row.status === 'open' && row.openIssue && row.reportedGames !== null
                          && row.openIssue.recordedGames === row.reportedGames
                          && <div style={{ marginTop: '0.4rem' }}>
                            <AcceptForm kind="backlog" issueId={row.openIssue.id} reportedGames={row.reportedGames} />
                          </div>}
                        {row.reopenable && row.latestResolved && (
                          <div style={{ marginTop: '0.4rem' }}>
                            <AcceptForm kind="reopen" issueKind="backlog" issueId={row.latestResolved.id} />
                          </div>
                        )}
                        <AdjudicationHistory
                          entries={row.adjudications}
                          describe={(e) => `against ${String(e.evidence.reported_games ?? '?')} game(s)`}
                        />
                      </DecisionBlock>
                    </td>
                  </tr>
                </tbody>
              ))}
            </table>
          </div>
        )}
        {(after !== null || backlog.nextAfter !== null) && (
          <p>
            {after !== null && <Link href={href({ after: null })}>First page</Link>}
            {after !== null && backlog.nextAfter !== null && ' · '}
            {backlog.nextAfter !== null && <Link href={href({ after: backlog.nextAfter })}>Next page</Link>}
          </p>
        )}
      </section>

      <section className="section" aria-labelledby="confirmed-heading">
        <h2 id="confirmed-heading">Confirmed-unlinked identities</h2>
        <p className="section-note">
          DraftGuru people an administrator vetted in Player links as genuinely not an AFLDB player. That is a
          linking decision; a data-quality issue for reported games is separate and stays until it is accepted
          (owner decision OD-G6). Showing {formatNumber(confirmed.rows.length)} of {formatNumber(confirmed.total)},
          newest decision first.
        </p>
        {confirmed.rows.length === 0 ? (
          <div className="empty"><p>No confirmed-unlinked DraftGuru identities.</p></div>
        ) : (
          <div className="table-wrap" tabIndex={0} role="region" aria-label="Confirmed-unlinked identities">
            <table>
              <thead>
                <tr>
                  <th scope="col">Person</th>
                  <th scope="col">Reported games</th>
                  <th scope="col">Decided</th>
                  <th scope="col">Data-quality issue</th>
                </tr>
              </thead>
              <tbody>
                {confirmed.rows.map((row) => (
                  <tr key={row.draftPersonId}>
                    <td>{row.displayName}<div className="muted mono" style={{ fontSize: '0.75rem' }}>{row.playerUrl}</div></td>
                    <td>{games(row.reportedGames)}{row.isMatchingBacklog ? '' : <div className="muted">not in the backlog</div>}</td>
                    <td style={{ fontSize: '0.85rem' }}>
                      {formatDate(row.decidedAt)}{row.decidedBy !== null ? ` by admin ${row.decidedBy}` : ''}
                      {row.note && <div className="muted">“{row.note}”</div>}
                    </td>
                    <td style={{ fontSize: '0.85rem' }}>
                      {row.openIssueId ? <span className="badge badge-warn">open (issue {row.openIssueId})</span>
                        : row.latestResolution ? <>resolved: “{row.latestResolution}”</> : <span className="muted">none</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {dob ? <BirthDateSection dob={dob} dobFilter={dobFilter} href={href} /> : (
        <section className="section">
          <p className="muted">Birth-date disagreements need the data editor capability.</p>
        </section>
      )}
      {internalDob && <InternalBirthDateSection data={internalDob} filter={idobFilter} href={href} />}
    </>
  );
}

type Href = (next: Partial<{ backlog: string; after: number | null; dob: string; idob: string }>) => string;

function BirthDateSection({ dob, dobFilter, href }: {
  dob: Awaited<ReturnType<typeof listBirthDateDisagreements>>;
  dobFilter: DobStatusFilter;
  href: Href;
}) {
  return (
    <section className="section" aria-labelledby="dob-heading">
      <h2 id="dob-heading">Birth-date disagreements</h2>
      <p className="section-note">
        A source reports a date of birth that differs from the stored one (<span className="mono">dob_conflict</span>,
        written by the birth-date passes). The stored date is always retained. Accepting keeps it and adjudicates
        exactly the assertions shown; a new date, a new source page or a change to the stored date is filed again
        by the next run. Open: <strong>{formatNumber(dob.counts.open)}</strong> · Accepted:{' '}
        <strong>{formatNumber(dob.counts.accepted)}</strong> · Resolved otherwise: {formatNumber(dob.counts.resolvedOther)}
      </p>
      <p>
        Show:{' '}
        {DOB_STATUS_FILTERS.map((f, i) => (
          <span key={f}>{i > 0 ? ' · ' : ''}{f === dobFilter ? <strong>{f}</strong> : <Link href={href({ dob: f })}>{f}</Link>}</span>
        ))}
      </p>
      {dob.rows.length === 0 ? (
        <div className="empty"><p>No birth-date disagreements in this view.</p></div>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th scope="col">Player</th>
                <th scope="col">Stored date</th>
                <th scope="col">Assertions (source, snapshot, evidence type, asserted vs existing)</th>
                <th scope="col">Recorded evidence</th>
              </tr>
            </thead>
            {dob.rows.map((row) => <DobRow key={row.issueId} row={row} />)}
          </table>
        </div>
      )}
    </section>
  );
}

function DobRow({ row }: { row: DobDiscrepancyRow }) {
  const drifted = row.assertions.some((a) => a.existingAtDetection !== null && a.existingAtDetection !== row.storedDob);
  return (
    <tbody>
      <tr>
        <td>
          {row.playerSlug ? <Link href={playerPath(row.playerSlug, row.playerId)}>{row.playerName}</Link> : row.playerName}
          <div className="muted" style={{ fontSize: '0.75rem' }}>player {row.playerId}</div>
        </td>
        <td className="nowrap">
          {row.storedDob ?? 'not recorded'}
          <div className="muted" style={{ fontSize: '0.75rem' }}>
            {row.dobConfidence ?? ''}{row.dobDisputed ? ' · disputed' : ''}
          </div>
        </td>
        <td className="wide" style={{ fontSize: '0.8rem' }}>
          {row.assertions.length === 0 ? <span className="muted">no assertion recorded</span> : (
            <ul style={{ margin: 0, paddingLeft: '1rem' }}>
              {row.assertions.map((a, i) => (
                <li key={i}>
                  <strong>{a.asserted ?? '?'}</strong> vs existing {a.existingAtDetection ?? 'none'}
                  <div className="muted">
                    {[a.passKey, a.source, a.snapshot && `snapshot ${a.snapshot}`, a.evidenceType].filter(Boolean).join(' · ')}
                  </div>
                  {a.externalId && <div className="muted mono" style={{ fontSize: '0.7rem' }}>{a.externalId}</div>}
                </li>
              ))}
            </ul>
          )}
        </td>
        <td className="wide" style={{ fontSize: '0.75rem' }}>
          {row.evidence.length === 0 ? <span className="muted">none</span> : (
            <ul style={{ margin: 0, paddingLeft: '1rem' }}>
              {row.evidence.map((e, i) => (
                <li key={i}>
                  {e.dob} · {e.source} {e.evidenceType}{e.occurrences > 1 ? ` ×${e.occurrences}` : ''}
                  {e.isStored ? ' (justifies the stored date)' : ''}
                  {e.notes && <span className="muted"> · {e.notes}</span>}
                </li>
              ))}
            </ul>
          )}
        </td>
      </tr>
      <tr>
        <td colSpan={4} className="wide" style={{ fontSize: '0.8rem', paddingTop: 0 }}>
          <DecisionBlock>
            {row.resolvedAt === null ? (
              <>
                <span className="badge badge-warn">Open</span> issue {row.issueId}, detected {formatDate(row.detectedAt)}
                {row.reopenedFromIssueId && <span className="muted"> · reopened from issue {row.reopenedFromIssueId}</span>}
                {drifted && <div className="badge badge-warn">the stored date moved since detection</div>}
                {row.assertions.length > 0 && <div>Proposed: accept with a reason, keeping {row.storedDob ?? 'no recorded date'};
                  the stored date is never changed here.</div>}
              </>
            ) : (
              <>
                <span className="badge">Accepted</span> {formatDate(row.resolvedAt)}
                {row.acceptedBy !== null ? ` by admin ${row.acceptedBy}` : ''}: “{row.resolution}”
                {row.reopened && (
                  <div>
                    <span className="badge badge-warn">Reopened</span> {row.reopened.at ? formatDate(row.reopened.at) : ''}
                    {row.reopened.adminUserId !== null ? ` by admin ${row.reopened.adminUserId}` : ''}
                    {row.reopened.reason ? `: “${row.reopened.reason}”` : ''}
                  </div>
                )}
              </>
            )}
            {/* Review RE LOW-4: nothing recorded to adjudicate, nothing offered (the action refuses it too). */}
            {row.resolvedAt === null && row.assertions.length > 0 && (
              <div style={{ marginTop: '0.4rem' }}>
                <AcceptForm kind="dob" issueId={row.issueId} evidenceToken={row.evidenceToken} />
              </div>
            )}
            {row.resolvedAt === null && row.assertions.length === 0 && (
              <div className="muted" style={{ marginTop: '0.4rem' }}>
                This issue records no source assertion, so there is nothing to accept here. It stays open until a
                birth-date run records an assertion on it.
              </div>
            )}
            {row.reopenable && (
              <div style={{ marginTop: '0.4rem' }}>
                <AcceptForm kind="reopen" issueKind="dob" issueId={row.issueId} />
              </div>
            )}
            <AdjudicationHistory
              entries={row.adjudications}
              describe={(e) => {
                const n = Array.isArray(e.evidence.assertions) ? e.evidence.assertions.length : 0;
                return `${n} assertion(s), keeping ${String(e.evidence.stored_dob ?? 'no recorded date')}`;
              }}
            />
          </DecisionBlock>
        </td>
      </tr>
    </tbody>
  );
}

/**
 * AFLDB-ISSUE-426: `dob_internal_conflict`, the club register asserting more than one date of birth for one player.
 * Read only: an acceptance must survive a rebuild and promotion through the AFLDB-ISSUE-421 ledger, which has no such
 * type, and the canonical rebuild never files this type (review RJ HIGH-1: the legacy register pass needs
 * `players.legacy_player_id`, which a rebuilt database does not carry). The stored date is never changed.
 */
function InternalBirthDateSection({ data, filter, href }: {
  data: Awaited<ReturnType<typeof listInternalBirthDateConflicts>>;
  filter: InternalDobStatusFilter;
  href: Href;
}) {
  return (
    <section className="section" aria-labelledby="idob-heading">
      <h2 id="idob-heading">Internal birth-date conflicts (club register)</h2>
      <p className="section-note">
        The AFL Tables club register asserts more than one date of birth for the same player across its rows
        (<span className="mono">dob_internal_conflict</span>, written by the legacy register pass,{' '}
        <span className="mono">tools/migration/enrich_birth_dates.py</span>). No date is ever applied from a conflict:
        the stored date, or its absence, is kept. Open: <strong>{formatNumber(data.counts.open)}</strong> · Resolved:{' '}
        <strong>{formatNumber(data.counts.resolved)}</strong>
      </p>
      <p className="notice" role="note">
        For review only: accepting an internal conflict is not available. The decision ledger has no place for this
        issue type, and the canonical rebuild never files it, so neither a decision nor the conflict itself survives a
        rebuild and promotion (AFLDB-ISSUE-426). Nothing in this section can be changed here.
      </p>
      <p>
        Show:{' '}
        {INTERNAL_DOB_STATUS_FILTERS.map((f, i) => (
          <span key={f}>{i > 0 ? ' · ' : ''}{f === filter ? <strong>{f}</strong> : <Link href={href({ idob: f })}>{f}</Link>}</span>
        ))}
        {data.rows.length > 0 && (
          <>
            {' '}· Showing {formatNumber(data.rows.length)} of{' '}
            {formatNumber(filter === 'open' ? data.counts.open : data.counts.resolved)},{' '}
            {filter === 'open' ? 'oldest first' : 'most recently resolved first'}.
          </>
        )}
      </p>
      {data.rows.length === 0 ? (
        <div className="empty"><p>No internal birth-date conflicts in this view.</p></div>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th scope="col">Player</th>
                <th scope="col">Stored date</th>
                <th scope="col">Dates the register asserts (register rows)</th>
                <th scope="col">Recorded evidence</th>
              </tr>
            </thead>
            {data.rows.map((row) => <InternalDobRow key={row.issueId} row={row} />)}
          </table>
        </div>
      )}
    </section>
  );
}

function InternalDobRow({ row }: { row: InternalDobConflictRow }) {
  const drifted = row.detailsVersion !== null && row.existingAtDetection !== row.storedDob;
  return (
    <tbody>
      <tr>
        <td>
          {row.playerSlug ? <Link href={playerPath(row.playerSlug, row.playerId)}>{row.playerName}</Link> : row.playerName}
          <div className="muted" style={{ fontSize: '0.75rem' }}>player {row.playerId}</div>
        </td>
        <td className="nowrap">
          {row.storedDob ?? 'not recorded'}
          <div className="muted" style={{ fontSize: '0.75rem' }}>
            {row.dobConfidence ?? ''}{row.dobDisputed ? ' · disputed' : ''}
          </div>
        </td>
        <td className="wide" style={{ fontSize: '0.8rem' }}>
          {row.asserted.length === 0 ? <span className="muted">no date recorded</span> : (
            <ul style={{ margin: 0, paddingLeft: '1rem' }}>
              {row.asserted.map((a) => (
                <li key={a.date}>
                  <strong>{a.date}</strong>
                  {' '}<span className="muted">
                    ({a.registerRows === null ? 'row count not recorded' : `${formatNumber(a.registerRows)} register row${a.registerRows === 1 ? '' : 's'}`})
                  </span>
                  {a.date === row.storedDob && <span className="muted"> · equals the stored date</span>}
                </li>
              ))}
            </ul>
          )}
          <div className="muted">
            AFL Tables club register{row.externalId
              ? <> · profile <span className="mono" style={{ fontSize: '0.7rem', overflowWrap: 'anywhere' }}>{row.externalId}</span></>
              : <> · profile not recorded</>}
          </div>
        </td>
        <td className="wide" style={{ fontSize: '0.75rem' }}>
          {row.evidence.length === 0 ? <span className="muted">none</span> : (
            <ul style={{ margin: 0, paddingLeft: '1rem' }}>
              {row.evidence.map((e, i) => (
                <li key={i}>
                  {e.dob} · {e.source} {e.evidenceType}{e.occurrences > 1 ? ` ×${e.occurrences}` : ''}
                  {e.isStored ? ' (justifies the stored date)' : ''}
                  {e.notes && <span className="muted"> · {e.notes}</span>}
                </li>
              ))}
            </ul>
          )}
        </td>
      </tr>
      <tr>
        <td colSpan={4} className="wide" style={{ fontSize: '0.8rem', paddingTop: 0 }}>
          <DecisionBlock>
            {row.resolvedAt === null ? (
              <>
                <span className="badge badge-warn">Open</span> issue {row.issueId}, detected {formatDate(row.detectedAt)}
                {row.detailsVersion === null && <div className="muted">Recorded before the evidence shape of AFLDB-ISSUE-426
                  (dates only); the next register run records the full evidence.</div>}
                {drifted && <div className="badge badge-warn">the stored date moved since detection</div>}
              </>
            ) : (
              <>
                <span className="badge">Resolved</span> {formatDate(row.resolvedAt)}: “{row.resolution ?? ''}”
                {row.unledgered && <div className="badge badge-warn">no ledger record: a rebuild and promotion loses this resolution</div>}
              </>
            )}
          </DecisionBlock>
        </td>
      </tr>
    </tbody>
  );
}
