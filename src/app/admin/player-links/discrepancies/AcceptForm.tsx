'use client';

import { useRouter } from 'next/navigation';
import { useActionState, useEffect, useId } from 'react';

import {
  acceptBacklogDiscrepancyAction,
  acceptBirthDateDiscrepancyAction,
  type DiscrepancyActionState,
} from '@/app/admin/player-links/discrepancies/actions';

const INITIAL: DiscrepancyActionState = {};

/**
 * AFLDB-ISSUE-419: accept one discrepancy with a required reason. The hidden fields carry the
 * evidence the administrator was shown (reported games, or the birth-date evidence token); the
 * server refuses the acceptance if the stored evidence no longer matches it.
 */
export function AcceptForm(props:
  | { kind: 'backlog'; issueId: string; reportedGames: number }
  | { kind: 'dob'; issueId: string; evidenceToken: string }) {
  const router = useRouter();
  const action = props.kind === 'backlog' ? acceptBacklogDiscrepancyAction : acceptBirthDateDiscrepancyAction;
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

  return (
    <form action={formAction} style={{ display: 'grid', gap: '0.35rem', minWidth: '16rem' }}>
      <input type="hidden" name="issueId" value={props.issueId} />
      {props.kind === 'backlog'
        ? <input type="hidden" name="reportedGames" value={props.reportedGames} />
        : <input type="hidden" name="evidenceToken" value={props.evidenceToken} />}
      <label htmlFor={reasonId} style={{ fontSize: '0.8rem' }}>
        Resolution reason (required, 10–1,000 characters)
      </label>
      <textarea
        id={reasonId}
        name="reason"
        required
        minLength={10}
        maxLength={1000}
        rows={2}
        style={{ fontSize: '0.85rem' }}
      />
      <div>
        <button type="submit" disabled={pending} style={{ fontSize: '0.85rem' }}>
          {props.kind === 'backlog' ? 'Accept discrepancy' : 'Accept: keep the stored date'}
        </button>
      </div>
      {state.error && <p className="muted" role="alert" style={{ fontSize: '0.8rem', margin: 0 }}>{state.error}</p>}
    </form>
  );
}
