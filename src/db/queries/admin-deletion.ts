import 'server-only';

import type postgres from 'postgres';

import {
  LIFECYCLE_LOCK_KEY, LIFECYCLE_LOCK_NAMESPACE,
  classifyLifecycleFailure, countViableSuperAdminsExcept,
} from '@/db/queries/admin-users';
import {
  deletionEligibility,
  deletionMessage,
  isActive,
  type DeletionFailureCode,
  type LifecycleRole,
} from '@/lib/auth/admin-lifecycle';
import { auditInTransaction } from '@/lib/auth/session';

/**
 * Permanent deletion of an administrator account (AFLDB-ISSUE-452).
 *
 * The `auth_users` row goes: email, password hash, TOTP secret, role and
 * delegation, and with it every `auth_sessions` row (ON DELETE CASCADE, so
 * the addresses and devices recorded there too). What stays is the actor
 * identity (`auth_actors`, migration 121): a bare id that every edit,
 * override, ruling and audit row keeps pointing at. Nothing attributed to
 * the account is changed, moved or removed.
 *
 * One transaction, under the same advisory lock as every other lifecycle
 * mutation, so a deletion and a demotion cannot together remove the last
 * super admin. The actor's own row is locked as well and compared with the
 * credentials the action verified outside the lock (scrypt is never run
 * while holding it), exactly as login does (admin-credentials.ts).
 */

export type AccountDeletionInput = {
  actorId: number;
  actorLabel: string;
  /** sha256 of the token of the session the request arrived on. */
  actorSessionTokenHash: string;
  /** The stored values the actor's password and code were verified against. */
  verifiedPasswordHash: string;
  verifiedTotpSecret: string;
  totpStep: number;
  targetId: number;
  /** What the page rendered, for the compare-and-set. */
  expectedRole: LifecycleRole;
  expectedActive: boolean;
  /** Typed by the actor; compared with the row read under the lock. */
  confirmEmail: string;
};

export type AccountDeletionResult =
  | { ok: true; email: string; sessionsRemoved: number; invitesRevoked: number; recordsKept: number }
  | { ok: false; code: DeletionFailureCode; error: string; email?: string };

/** Test-only seams, as LifecycleTestHooks; the Server Action passes none. */
export type AccountDeletionTestHooks = {
  afterLock?: () => Promise<void>;
  auditDetail?: unknown;
  countScope?: number[];
};

export type AccountReference = { table: string; column: string; count: number };

const CONFLICT_MARKER = 'AFLDB_ACCOUNT_DELETION_CONFLICT';

/** How many rows of each table are attributed to one actor. Counts only. */
export async function listAccountReferences(
  sql: postgres.Sql | postgres.TransactionSql,
  actorId: number,
): Promise<AccountReference[]> {
  return sql<AccountReference[]>`
    SELECT table_name AS "table", column_name AS "column", row_count::int AS count
      FROM auth_actor_reference_counts(${actorId})
     ORDER BY row_count DESC, table_name, column_name
  `;
}

type LockedRow = {
  id: number;
  email: string;
  role: LifecycleRole;
  canManageAdmins: boolean;
  disabledAt: Date | null;
  mustChangePassword: boolean;
  passwordHash: string | null;
  totpSecret: string | null;
};

const stateOf = (row: LockedRow) => ({
  id: row.id,
  role: row.role,
  disabledAt: row.disabledAt,
  canManageAdmins: row.canManageAdmins,
  hasPassword: row.passwordHash !== null,
  hasTotp: row.totpSecret !== null,
});

/** The transaction body, exported for the concurrency and atomicity suites. */
export async function runAccountDeletionSteps(
  tx: postgres.TransactionSql,
  input: AccountDeletionInput,
  hooks: AccountDeletionTestHooks = {},
): Promise<AccountDeletionResult> {
  const { actorId, targetId } = input;
  const fail = (code: DeletionFailureCode, email?: string): AccountDeletionResult => ({
    ok: false, code, error: deletionMessage(code, { email }), email,
  });

  // 1. The lifecycle lock, then both rows in id order (admin-users.ts).
  await tx`SELECT pg_advisory_xact_lock(${LIFECYCLE_LOCK_NAMESPACE}, ${LIFECYCLE_LOCK_KEY})`;
  const locked = await tx<LockedRow[]>`
    SELECT id, email, role,
           can_manage_admins    AS "canManageAdmins",
           disabled_at          AS "disabledAt",
           must_change_password AS "mustChangePassword",
           password_hash        AS "passwordHash",
           totp_secret          AS "totpSecret"
      FROM auth_users
     WHERE id = ANY(${[actorId, targetId]})
     ORDER BY id
       FOR UPDATE
  `;
  if (hooks.afterLock) await hooks.afterLock();
  const actor = locked.find((row) => row.id === actorId);
  const target = locked.find((row) => row.id === targetId);

  // 2. The actor: still an enabled super admin, still holding exactly the
  //    credentials just verified, on a session that is still live. Before
  //    anything is said about the target.
  if (targetId === actorId) return fail('self', actor?.email);
  if (!actor || actor.role !== 'super_admin' || !isActive(actor) || actor.mustChangePassword) {
    return fail('forbidden');
  }
  const [session] = await tx<{ id: number }[]>`
    SELECT id FROM auth_sessions
     WHERE token_hash = ${input.actorSessionTokenHash} AND user_id = ${actorId}
       AND revoked_at IS NULL AND expires_at > now()
  `;
  if (!session
      || actor.passwordHash !== input.verifiedPasswordHash
      || actor.totpSecret !== input.verifiedTotpSecret) {
    return fail('reauth_stale');
  }

  // 3. The target. A second submission of the same deletion lands on
  //    not_found and changes nothing.
  if (!target) return fail('not_found');
  if (target.role !== input.expectedRole || isActive(target) !== input.expectedActive) {
    return fail('stale', target.email);
  }
  if (input.confirmEmail.trim().toLowerCase() !== target.email.toLowerCase()) {
    return fail('confirmation', target.email);
  }

  // 4. Somebody must be left who can sign in as a super admin, counted here.
  const others = target.role === 'super_admin'
    ? await countViableSuperAdminsExcept(tx, targetId, hooks.countScope)
    : 0;
  const decision = deletionEligibility(stateOf(actor), stateOf(target), others);
  if (!decision.allowed) {
    return fail(decision.reason === 'invalid_state' ? 'stale' : decision.reason, target.email);
  }

  // 5. The authenticator code is spent, as at login: it cannot be used for
  //    a second deletion, nor can a code already used to sign in.
  const claimed = await tx<{ id: number }[]>`
    UPDATE auth_users SET totp_last_step = ${input.totpStep}
     WHERE id = ${actorId} AND (totp_last_step IS NULL OR totp_last_step < ${input.totpStep})
    RETURNING id
  `;
  if (claimed.length !== 1) return fail('reauth_failed', target.email);

  // 6. Invitations: every open one to this address (it would recreate the
  //    account) or from this account (its holder may know the link) is
  //    revoked, and half-finished enrolment credentials for the address are
  //    wiped from open and already revoked ones alike. The rows stay.
  const revoked = await tx<{ id: number }[]>`
    UPDATE admin_invites SET revoked_at = now()
     WHERE (lower(email) = lower(${target.email}) OR invited_by = ${targetId})
       AND used_at IS NULL AND revoked_at IS NULL
    RETURNING id
  `;
  await tx`
    UPDATE admin_invites SET pending_password_hash = NULL, pending_totp_secret = NULL
     WHERE (lower(email) = lower(${target.email}) OR invited_by = ${targetId})
       AND (pending_password_hash IS NOT NULL OR pending_totp_secret IS NOT NULL)
  `;

  // 7. What is being kept, counted for the audit row, and the sessions that
  //    go with the account.
  const references = await listAccountReferences(tx, targetId);
  const recordsKept = references.reduce((sum, ref) => sum + ref.count, 0);
  const [{ sessions }] = await tx<{ sessions: number }[]>`
    SELECT count(*)::int AS sessions FROM auth_sessions WHERE user_id = ${targetId}
  `;

  // 8. The deletion. The observed state is repeated so that a wrong
  //    assumption is a rollback, not a silent no-op.
  const deleted = await tx<{ id: number }[]>`
    DELETE FROM auth_users
     WHERE id = ${targetId} AND role = ${target.role}
       AND (disabled_at IS NULL) = ${isActive(target)}
    RETURNING id
  `;
  if (deleted.length !== 1) throw new Error(CONFLICT_MARKER);

  // 9. The required audit row, in this transaction: no row, no deletion.
  //    It names the actor id, not the address: the address is what the
  //    person asked to have removed.
  const detail: Record<string, unknown> = {
    targetUserId: targetId,
    role: target.role,
    wasActive: isActive(target),
    sessionsRemoved: sessions,
    invitesRevoked: revoked.length,
    recordsKept,
  };
  await auditInTransaction(
    tx,
    'admin.deleted',
    (hooks.auditDetail === undefined ? detail : hooks.auditDetail) as Record<string, unknown>,
    { userId: actorId, label: input.actorLabel },
  );

  return {
    ok: true, email: target.email, sessionsRemoved: sessions, invitesRevoked: revoked.length, recordsKept,
  };
}

/** One deletion, never throwing: success only for a committed transaction. */
export async function deleteAdminAccount(
  sql: postgres.Sql,
  input: AccountDeletionInput,
): Promise<AccountDeletionResult> {
  try {
    return await sql.begin((tx) => runAccountDeletionSteps(tx, input));
  } catch (error) {
    const code = error instanceof Error && error.message === CONFLICT_MARKER
      ? 'conflict' : classifyLifecycleFailure(error);
    // Never the driver's message or error object: it can carry bound
    // parameters, which here include credentials.
    console.error(`[admin-deletion] deletion of user ${input.targetId} failed (${code}, `
      + `${String((error as { code?: unknown } | null)?.code ?? 'no SQLSTATE')})`);
    return { ok: false, code, error: deletionMessage(code) };
  }
}
