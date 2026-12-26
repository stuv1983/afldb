'use client';

import { CorrectionNoteField } from '@/components/admin/CorrectionNoteField';
import { keepFormOnSubmit } from '@/components/admin/keep-form-on-submit';
import { useConfirmationFocus } from '@/components/admin/use-confirmation-focus';
import { useRouter } from 'next/navigation';
import { useActionState, useEffect, useState } from 'react';

import { deleteMatchAction, type SimpleAdminActionState } from '@/app/admin/data-editor/actions';

const INITIAL: SimpleAdminActionState = {};

/**
 * Super Admin: Delete match button with confirmation (see changeLog.md).
 * Removes match, lineups, stats, and automatically recomputes affected player career stats.
 */
export function DeleteMatchButton({
  matchId,
  matchDescription,
}: {
  matchId: number;
  matchDescription?: string;
}) {
  const router = useRouter();
  const [isConfirming, setIsConfirming] = useState(false);
  const [reason, setReason] = useState('');
  const [state, formAction, isPending] = useActionState(deleteMatchAction, INITIAL);
  const { openerRef, panelRef } = useConfirmationFocus(isConfirming);

  useEffect(() => {
    if (state.message && !state.warning) {
      router.push('/admin/data-editor');
    }
  }, [state.message, state.warning, router]);

  if (!isConfirming) {
    return (
      <button
        ref={openerRef}
        type="button"
        onClick={() => setIsConfirming(true)}
        className="btn"
        style={{
          background: 'transparent',
          border: '1px solid var(--color-warn)',
          color: 'var(--color-warn)',
          fontSize: '0.85rem',
        }}
      >
        🗑 Delete match
      </button>
    );
  }

  return (
    <div ref={panelRef} role="group" aria-labelledby={`delete-match-title-${matchId}`} aria-describedby={`delete-match-text-${matchId}`} style={{
      border: '1px solid var(--color-warn)',
      borderRadius: '6px',
      padding: '0.75rem 1rem',
      background: 'var(--bg-raised)',
      display: 'grid',
      gap: '0.5rem',
      maxWidth: '30rem',
    }}>
      <p id={`delete-match-title-${matchId}`} style={{ margin: 0, fontWeight: 600, color: 'var(--color-warn)', fontSize: '0.85rem' }}>
        ⚠ Confirm Deletion of Match #{matchId}
      </p>
      <p id={`delete-match-text-${matchId}`} className="muted" style={{ margin: 0, fontSize: '0.8rem' }}>
        {matchDescription ? `${matchDescription}. ` : ''}
        This will permanently remove the match, lineups, and in-game player statistics, and automatically recalculate career/season statistics for all affected players.
      </p>

      {state.error && (
        <p role="alert" style={{ margin: 0, color: 'var(--color-warn)', fontSize: '0.8rem' }}>
          ⚠ {state.error}
        </p>
      )}

      {state.message && (
        <p role="status" style={{ margin: 0, color: 'var(--accent)', fontSize: '0.8rem' }}>
          ✓ {state.message}
        </p>
      )}

      {state.warning && (
        <p role="alert" className="badge badge-warn" style={{ margin: 0, fontSize: '0.8rem' }}>
          {state.warning}
        </p>
      )}

      <form onSubmit={keepFormOnSubmit(formAction)} style={{ display: 'grid', gap: '0.5rem' }}>
        <input type="hidden" name="matchId" value={matchId} />
        <CorrectionNoteField
          name="reason"
          value={reason}
          onChange={setReason}
          label="Reason for deletion (audit entry; required for a sealed season)"
          id={`delete-match-reason-${matchId}`}
        />

        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <button
            type="submit"
            disabled={isPending || Boolean(state.message)}
            className="btn btn-danger"
            style={{
              fontSize: '0.8rem',
              padding: '0.3rem 0.6rem',
            }}
          >
            {isPending ? 'Deleting & recalculating…' : 'Yes, delete match'}
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => setIsConfirming(false)}
            style={{ fontSize: '0.8rem', padding: '0.3rem 0.6rem' }}
          >
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}
