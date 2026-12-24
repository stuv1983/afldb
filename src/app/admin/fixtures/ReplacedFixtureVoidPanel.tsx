'use client';

import { useId, useState } from 'react';

import { voidReplacedFixtureAction } from '@/app/admin/fixtures/actions';
import { useFixtureActionSubmit } from '@/app/admin/fixtures/submit-helper';

/**
 * AFLDB-ISSUE-431: void one provider fixture that the provider has replaced. The page offers it only for a fixture it
 * reads as replaced; the server decides again inside the transaction. `fixtureName` names the fixture in the confirmation.
 */
export function ReplacedFixtureVoidPanel({
  fixtureKey, expectedUpdatedAt, fixtureName, providerMatchId, replacedBy,
}: {
  fixtureKey: string;
  expectedUpdatedAt: string;
  fixtureName: string;
  providerMatchId: string;
  replacedBy: string;
}) {
  const { state, isPending, submit } = useFixtureActionSubmit(voidReplacedFixtureAction, {});
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const warningId = useId();

  const handleVoid = (event: React.MouseEvent<HTMLButtonElement>) => {
    const formData = new FormData();
    formData.set('fixtureKey', fixtureKey);
    formData.set('expectedUpdatedAt', expectedUpdatedAt);
    formData.set('reason', reason);
    formData.set('confirmVoid', '1');
    submit(formData, event.currentTarget);
  };

  return (
    <section className="section" data-testid="void-replaced-fixture">
      <h2>Void this replaced fixture</h2>
      {state.ok ? <p className="notice" role="status">{state.message}</p> : (
        <>
          <p className="muted" style={{ fontSize: '0.85rem', overflowWrap: 'anywhere' }}>
            These clubs&rsquo; game on this date is recorded under provider match {replacedBy}. Voiding removes this old entry from public pages. The
            record and its audit trail are kept.
          </p>
          {!open ? (
            <button type="button" className="btn btn-secondary btn-danger" onClick={() => setOpen(true)}>
              Void this fixture…
            </button>
          ) : (
            <div style={{ display: 'grid', gap: '0.4rem', maxWidth: '26rem' }}>
              <p id={warningId} role="alert" className="notice" style={{ overflowWrap: 'anywhere' }}>
                You are voiding {fixtureName} (provider match {providerMatchId}). This cannot be undone in AFLDB
                administration.
              </p>
              <label style={{ display: 'grid', gap: '0.2rem', fontSize: '0.85rem' }}>
                Reason
                <input type="text" value={reason} onChange={(event) => setReason(event.target.value)} required maxLength={500} disabled={isPending} autoFocus aria-describedby={warningId} />
              </label>
              {state.error && <p className="notice" role="alert">{state.error}</p>}
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.6rem' }}>
                <button type="button" className="btn btn-danger" onClick={handleVoid} disabled={isPending || !reason.trim()}>
                  {isPending ? 'Voiding…' : `Void ${fixtureName}`}
                </button>
                <button type="button" className="btn btn-secondary" onClick={() => setOpen(false)} disabled={isPending}>
                  Back
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}
