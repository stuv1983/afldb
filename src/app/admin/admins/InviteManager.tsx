'use client';

import { useActionState } from 'react';

import { CollapsibleTable } from '@/components/CollapsibleTable';
import { SortableTable } from '@/components/SortableTable';

import { createInvite, revokeInvite, type InviteState } from '@/app/admin/admins/invite-actions';

type InviteRow = {
  id: number;
  email: string;
  role: string;
  canManageAdmins: boolean;
  invitedByEmail: string;
  createdAt: string;
  expiresAt: string;
  usedAt: string | null;
  revokedAt: string | null;
};

export function InviteManager({
  invites, canGrantSuperAdmin,
}: {
  invites: InviteRow[];
  /** Only an actual super admin may hand out super_admin or delegate can_manage_admins. */
  canGrantSuperAdmin: boolean;
}) {
  const [createState, createAction, creating] =
    useActionState<InviteState, FormData>(createInvite, {});
  const [revokeState, revokeAction] =
    useActionState<InviteState, FormData>(revokeInvite, {});

  return (
    <section className="section">
      <h2>Invite an admin</h2>
      <p className="section-note">
        Creates a one-time link good for 7 days. The invitee sets their own password and
        scans a QR code to enrol their own authenticator — nobody else ever sees their secret.
        There is no email sending yet, so copy the link and send it to them yourself.
      </p>

      <form action={createAction} style={{
        display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'flex-end',
      }}>
        <label>
          Email
          <input name="email" type="email" required placeholder="them@example.com" />
        </label>
        <label>
          Role
          {/* AFLDB-ISSUE-186 Phase A: Contributor removed from the supported
              invite roles -- createInvite() refuses one server-side too, so
              this is UI convenience, not the actual boundary. */}
          <select name="role" defaultValue="admin">
            <option value="admin">Admin</option>
            {canGrantSuperAdmin && <option value="super_admin">Super admin</option>}
          </select>
        </label>
        {canGrantSuperAdmin && (
          <label style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
            <input name="canManageAdmins" type="checkbox" />
            Can also invite/manage admins
          </label>
        )}
        <button className="btn" type="submit" disabled={creating}>
          {creating ? 'Creating…' : 'Create invite'}
        </button>
      </form>

      {createState.inviteLink && (
        <p className="notice">
          {createState.message}
          <br />
          <code className="mono" style={{ fontSize: '0.85rem', userSelect: 'all', wordBreak: 'break-all' }}>
            {createState.inviteLink}
          </code>
        </p>
      )}
      {createState.error && <p className="notice" role="alert">{createState.error}</p>}
      {revokeState.message && <p className="notice" role="status">{revokeState.message}</p>}
      {revokeState.error && <p className="notice" role="alert">{revokeState.error}</p>}

      {invites.length === 0 ? (
        <p className="muted">No invites yet.</p>
      ) : (
        <CollapsibleTable title="Invites">
          <div className="table-wrap">
            <SortableTable
              defaultSort="expires"
              defaultDir="desc"
              columns={[
                { key: 'email', label: 'Email', sortType: 'text' },
                { key: 'role', label: 'Role', sortType: 'text' },
                { key: 'invitedBy', label: 'Invited by', sortType: 'text' },
                { key: 'expires', label: 'Expires', sortType: 'text', className: 'nowrap' },
                { key: 'state', label: 'State', sortType: 'text' },
                { key: 'actions', label: <span className="visually-hidden">Actions</span>, sortType: 'none' },
              ]}
              items={invites.map((invite) => {
                const expired = !invite.usedAt && !invite.revokedAt
                  && invite.expiresAt < new Date().toISOString();
                const state = invite.usedAt ? 'accepted'
                  : invite.revokedAt ? 'revoked'
                  : expired ? 'expired' : 'pending';
                const roleText = invite.role === 'super_admin' ? 'Super admin'
                  : invite.role === 'contributor' ? 'Contributor'
                  : 'Admin';
                const roleFull = invite.canManageAdmins && invite.role === 'admin' ? `${roleText} (+ manage admins)` : roleText;
                
                return {
                  id: String(invite.id),
                  values: {
                    email: invite.email,
                    role: roleFull,
                    invitedBy: invite.invitedByEmail,
                    expires: invite.expiresAt,
                    state: state,
                    actions: null,
                  },
                  element: (
                    <tr key={invite.id}>
                      <td className="wide">{invite.email}</td>
                      <td>{roleFull}</td>
                      <td className="muted">{invite.invitedByEmail}</td>
                      <td className="nowrap muted">{invite.expiresAt.slice(0, 10)}</td>
                      <td>
                        <span className={state === 'pending' ? 'badge' : 'badge badge-warn'}>
                          {state}
                        </span>
                      </td>
                      <td>
                        {state === 'pending' && (
                          <form action={revokeAction}>
                            <input type="hidden" name="id" value={invite.id} />
                            <button className="btn btn-secondary" type="submit">Revoke</button>
                          </form>
                        )}
                      </td>
                    </tr>
                  ),
                };
              })}
            />
          </div>
        </CollapsibleTable>
      )}
    </section>
  );
}
