'use client';

import { useRouter } from 'next/navigation';
import { useActionState, useEffect, useId } from 'react';

import {
  acceptBacklogDiscrepancyAction,
  acceptBirthDateDiscrepancyAction,
  reopenDiscrepancyAction,
  type DiscrepancyActionState,
} from '@/app/admin/player-links/discrepancies/actions';

const INITIAL: DiscrepancyActionState = {};

/**
 * AFLDB-ISSUE-419: accept one discrepancy with a required reason, or reopen a standing acceptance with a required
 * reason (the audited reversal). The hidden fields carry the evidence the administrator was shown (reported games, or
 * the birth-date evidence token); the server refuses an acceptance if the stored evidence no longer matches it.
 */
export function AcceptForm(props:
  | { kind: 'backlog'; issueId: string; reportedGames: number }
  | { kind: 'dob'; issueId: string; evidenceToken: string }
  | { kind: 'reopen'; issueKind: 'backlog' | 'dob'; issueId: string }) {
  const router = useRouter();
  const action = props.kind === 'backlog' ? acceptBacklogDiscrepancyAction
    : props.kind === 'dob' ? acceptBirthDateDiscrepancyAction : reopenDiscrepancyAction;
  const [state, formAction, pending] = useActionState(action, INITIAL);
  const reasonId = useId();

  // Post-settle refresh instead of in-action revalidation (the player-links pattern).
  useEffect(() => {
    if (state.message) router.refresh();
  }, [state.message, router]);

  if (state.message) {
    return (
      <p className="muted" role="status" style={{ fontSize: '0.85rem', margin: 0 }}>
        {state.message}{state.warning && ` ${state.warning}`}
      </p>
    );
  }

  const button = props.kind === 'backlog' ? 'Accept discrepancy'
    : props.kind === 'dob' ? 'Accept: keep the stored date' : 'Reopen this acceptance';
  const label = props.kind === 'reopen'
    ? 'Reason for reopening (required, 10–1,000 characters)'
    : 'Resolution reason (required, 10–1,000 characters)';

  return (
    <form action={formAction} style={{ display: 'grid', gap: '0.35rem', minWidth: 0, maxWidth: '100%' }}>
      <input type="hidden" name="issueId" value={props.issueId} />
      {props.kind === 'backlog' && <input type="hidden" name="reportedGames" value={props.reportedGames} />}
      {props.kind === 'dob' && <input type="hidden" name="evidenceToken" value={props.evidenceToken} />}
      {props.kind === 'reopen' && <input type="hidden" name="kind" value={props.issueKind} />}
      <label htmlFor={reasonId} style={{ fontSize: '0.8rem' }}>{label}</label>
      <textarea
        id={reasonId}
        name="reason"
        required
        minLength={10}
        maxLength={1000}
        rows={2}
        style={{ fontSize: '0.85rem', width: '100%', boxSizing: 'border-box' }}
      />
      <div>
        <button type="submit" disabled={pending} style={{ fontSize: '0.85rem' }}>{button}</button>
      </div>
      {state.error && <p className="muted" role="alert" style={{ fontSize: '0.8rem', margin: 0 }}>{state.error}</p>}
    </form>
  );
}
