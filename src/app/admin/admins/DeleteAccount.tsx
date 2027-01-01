'use client';

import { startTransition, useActionState, useEffect, useRef, useState, type RefObject } from 'react';

import {
  deleteAccount, previewAccountDeletion,
  type DeletionPreviewState, type DeletionState,
} from '@/app/admin/admins/delete-actions';
import { useConfirmationFocus } from '@/components/admin/use-confirmation-focus';
import {
  deletionEligibility,
  isActive,
  lifecycleUnavailableReason,
  type LifecycleAccountState,
} from '@/lib/auth/admin-lifecycle';

/**
 * Permanent deletion, for a super admin only (AFLDB-ISSUE-452).
 *
 * Kept apart from Deactivate on purpose: a separate section, a separate
 * wording and a separate proof (both of the actor's factors, as at
 * sign-in). Opening it changes nothing; it fetches what the account is
 * named in. As with every lifecycle control, the server decides again.
 *
 * A success removes this card, so the result is reported upwards and the
 * list prints it. The password and code are never kept: React clears the
 * uncontrolled fields when the action returns, and only the typed email,
 * which is not a secret, survives a refusal. The open form is a component of
 * its own, so Cancel forgets the address and the last refusal with it.
 */
export function DeleteAccount({
  account, actor, viableOtherSuperAdmins, onDeleted,
}: {
  account: LifecycleAccountState & { email: string };
  actor: LifecycleAccountState;
  viableOtherSuperAdmins: number;
  onDeleted: (message: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const { openerRef, panelRef } = useConfirmationFocus<HTMLElement>(open);
  const [preview, loadPreview, loading] = useActionState<DeletionPreviewState, FormData>(
    previewAccountDeletion, {},
  );

  if (account.id === actor.id) return null;
  const decision = deletionEligibility(actor, account, viableOtherSuperAdmins);

  if (!open) {
    return (
      <div className="delete-account">
        <button
          ref={openerRef}
          className="btn btn-secondary btn-danger"
          type="button"
          disabled={!decision.allowed}
          onClick={() => {
            setOpen(true);
            const data = new FormData();
            data.set('userId', String(account.id));
            startTransition(() => loadPreview(data));
          }}
        >
          Delete permanently…
        </button>
        <p className="muted delete-account-note">
          {decision.allowed
            ? 'Removes the account for good. This is not deactivation.'
            : decision.reason === 'last_super_admin'
              ? 'Cannot delete: no other super admin could sign in.'
              : lifecycleUnavailableReason('deactivate', decision.reason, { email: account.email })}
        </p>
      </div>
    );
  }

  return (
    <DeleteForm
      account={account}
      panelRef={panelRef}
      preview={preview}
      loading={loading}
      onDeleted={onDeleted}
      onCancel={() => setOpen(false)}
    />
  );
}

/** What is removed and kept, and the three things asked for. Mounted only while it is open. */
function DeleteForm({
  account, panelRef, preview, loading, onDeleted, onCancel,
}: {
  account: LifecycleAccountState & { email: string };
  panelRef: RefObject<HTMLElement | null>;
  preview: DeletionPreviewState;
  loading: boolean;
  onDeleted: (message: string) => void;
  onCancel: () => void;
}) {
  const [confirmEmail, setConfirmEmail] = useState('');
  const [state, submit, pending] = useActionState<DeletionState, FormData>(async (previous, formData) => {
    const next = await deleteAccount(previous, formData);
    if (next.deletedId !== undefined && next.message) onDeleted(next.message);
    return next;
  }, {});
  // The button is disabled while it works and loses the focus then: a refusal puts it on the first field to type again.
  const passwordRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (state.error) passwordRef.current?.focus();
  }, [state]);
  const headingId = `delete-heading-${account.id}`;
  const errorId = `delete-error-${account.id}`;
  // The refusal does not say which of the two secrets was wrong, so it describes every field and marks none invalid.
  const describedBy = state.error ? errorId : undefined;
  const active = isActive(account);
  const references = preview.references ?? [];
  const total = references.reduce((sum, ref) => sum + ref.count, 0);

  return (
    <section ref={panelRef} className="delete-account delete-account-open" aria-labelledby={headingId}>
      <h3 id={headingId}>Permanently delete {account.email}</h3>
      <p>
        This cannot be undone, by you or anybody else.
        {active && ' To stop access and keep the account, use Deactivate instead.'}
      </p>
      <ul>
        <li>
          <strong>Removed:</strong> the account, its email address, role, password and
          authenticator, and every session record. Open invitations to this address, or sent by
          this account, are revoked.
        </li>
        <li>
          <strong>Kept:</strong> everything it edited, reviewed or uploaded, unchanged, shown as
          “Deleted account #{account.id}”. Audit entries and invitations keep the address they
          recorded at the time. Beta access for the address is separate.
        </li>
        <li>
          <strong>The address</strong> can be invited again later. That makes a new account, with
          no link to this history and no role from it.
        </li>
      </ul>

      <div aria-live="polite">
        {loading && <p className="muted">Counting the records of this account…</p>}
        {preview.error && <p className="notice" role="alert">{preview.error}</p>}
        {preview.accountId === account.id && (total === 0
          ? <p>No historical record names this account.</p>
          : (
            <details>
              <summary>{total} historical record{total === 1 ? '' : 's'} will be kept</summary>
              <ul>
                {references.map((ref) => (
                  <li key={`${ref.table}.${ref.column}`}>
                    <span className="mono">{ref.table}</span> ({ref.column.replaceAll('_', ' ')}): {ref.count}
                  </li>
                ))}
              </ul>
            </details>
          ))}
      </div>

      <form action={submit}>
        <input type="hidden" name="userId" value={account.id} />
        <input type="hidden" name="expectedRole" value={account.role} />
        <input type="hidden" name="expectedActive" value={active ? '1' : '0'} />
        <label htmlFor={`delete-confirm-${account.id}`}>
          Type <span className="mono">{account.email}</span> to confirm
        </label>
        <input
          id={`delete-confirm-${account.id}`}
          name="confirmEmail"
          type="text"
          required
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          value={confirmEmail}
          onChange={(event) => setConfirmEmail(event.target.value)}
          aria-describedby={describedBy}
        />
        <label htmlFor={`delete-password-${account.id}`}>Your password</label>
        <input
          id={`delete-password-${account.id}`}
          name="password"
          type="password"
          required
          autoComplete="current-password"
          ref={passwordRef}
          aria-describedby={describedBy}
        />
        <label htmlFor={`delete-totp-${account.id}`}>A new code from your authenticator</label>
        <input
          id={`delete-totp-${account.id}`}
          name="totp"
          type="text"
          required
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={7}
          aria-describedby={describedBy}
        />
        {state.error && <p className="notice" id={errorId} role="alert">{state.error}</p>}
        <div className="delete-account-actions">
          <button
            className="btn btn-danger"
            type="submit"
            disabled={pending || confirmEmail.trim().toLowerCase() !== account.email.toLowerCase()}
          >
            {pending ? 'Deleting…' : 'Delete this account permanently'}
          </button>
          <button
            className="btn btn-secondary"
            type="button"
            disabled={pending}
            onClick={onCancel}
          >
            Cancel
          </button>
        </div>
      </form>
    </section>
  );
}
