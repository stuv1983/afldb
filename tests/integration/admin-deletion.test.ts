/**
 * Permanent account deletion against a real PostgreSQL (AFLDB-ISSUE-452).
 *
 * What only a database can prove: that the account really goes and nothing
 * attributed to it does; that the actor's credentials, session and code are
 * judged under the lock; that two deletions, or a deletion and a demotion,
 * cannot together remove the last super admin; that a failed audit row undoes
 * the deletion; and that a reused address is a new actor.
 *
 * Every deletion in this file is made over an `afldb_auth` connection, the
 * application's own role, so a missing grant fails here and not in production.
 * The Server Actions in front of it are tests/admin-deletion-actions.test.ts.
 *
 * Fixtures have random addresses and are cleaned up by id. `countScope`
 * narrows the last-super-admin count to them, as in admin-lifecycle.test.ts.
 */
import './guard';

import { randomUUID } from 'node:crypto';

import postgres from 'postgres';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

vi.mock('next/headers', () => ({
  headers: async () => ({ get: () => null }),
  cookies: async () => ({ get: () => undefined, delete: () => undefined }),
}));

import {
  listAccountReferences,
  runAccountDeletionSteps,
  type AccountDeletionInput,
  type AccountDeletionResult,
  type AccountDeletionTestHooks,
} from '@/db/queries/admin-deletion';
import { issueTemporaryPasswordInTransaction } from '@/db/queries/admin-credentials';
import { redeemInviteInTransaction, revokeOpenInvite, storePendingEnrolment } from '@/db/queries/admin-invites';
import { runLifecycleSteps } from '@/db/queries/admin-users';

import { readLedger } from '../../tools/migration/rebuild_afl_api_adjudications';
import { readLiveRegistrationState } from '../../tools/migration/rebuild_manual_registrations';

const url = process.env.AFLDB_TEST_DATABASE_URL!;
const authUrl = process.env.AFLDB_TEST_AUTH_DATABASE_URL;
if (!authUrl) {
  throw new Error('AFLDB_TEST_AUTH_DATABASE_URL is not set: run this file under isolated-pg, which supplies it. '
    + 'As the owner it would not prove the grants the application needs.');
}
/** The application's own role; fixtures and assertions use the owner. */
const sql1 = postgres(authUrl, { max: 1 });
const sql2 = postgres(authUrl, { max: 1 });
const observer = postgres(url, { max: 1 });

const users: number[] = [];
const invites: number[] = [];
const overrideKeys: string[] = [];

const PASSWORD_HASH = 'scrypt$test$dummy';
const TOTP_SECRET = 'JBSWY3DPEHPK3PXP';

type Role = 'contributor' | 'admin' | 'super_admin';
type Account = { id: number; email: string; role: Role; active: boolean; token: string };

async function account(
  role: Role, over: { disabled?: boolean; email?: string; hasTotp?: boolean } = {},
): Promise<Account> {
  const [row] = await observer<{ id: number; email: string }[]>`
    INSERT INTO auth_users (email, role, password_hash, totp_secret, disabled_at)
    VALUES (${over.email ?? `i452-${randomUUID()}@example.test`}, ${role}, ${PASSWORD_HASH},
            ${over.hasTotp === false ? null : TOTP_SECRET},
            ${over.disabled ? new Date('2026-09-01T00:00:00Z') : null})
    RETURNING id, email
  `;
  users.push(row.id);
  const token = randomUUID();
  await observer`
    INSERT INTO auth_sessions (token_hash, user_id, expires_at, ip, user_agent)
    VALUES (${token}, ${row.id}, now() + interval '1 day', '192.0.2.1', 'test')
  `;
  return { ...row, role, active: !over.disabled, token };
}

async function invite(
  email: string, invitedBy: number,
  over: { role?: Role; revoked?: boolean; pending?: boolean } = {},
): Promise<number> {
  const [row] = await observer<{ id: number }[]>`
    INSERT INTO admin_invites (token_hash, email, role, invited_by, expires_at, revoked_at,
                               pending_password_hash, pending_totp_secret)
    VALUES (${randomUUID()}, ${email}, ${over.role ?? 'admin'}, ${invitedBy}, now() + interval '1 day',
            ${over.revoked ? new Date() : null},
            ${over.pending ? 'pending-hash' : null}, ${over.pending ? 'pending-secret' : null})
    RETURNING id
  `;
  invites.push(row.id);
  return row.id;
}

function input(actor: Account, target: Account, over: Partial<AccountDeletionInput> = {}): AccountDeletionInput {
  return {
    actorId: actor.id,
    actorLabel: actor.email,
    actorSessionTokenHash: actor.token,
    verifiedPasswordHash: PASSWORD_HASH,
    verifiedTotpSecret: TOTP_SECRET,
    totpStep: 1000,
    targetId: target.id,
    expectedRole: target.role,
    expectedActive: target.active,
    confirmEmail: target.email,
    ...over,
  };
}

/** The production transaction body, as the application's own role. */
function remove(
  sql: postgres.Sql, deletion: AccountDeletionInput, hooks: AccountDeletionTestHooks = {},
): Promise<AccountDeletionResult> {
  return sql.begin((tx) => runAccountDeletionSteps(tx, deletion, hooks)) as Promise<AccountDeletionResult>;
}

const exists = async (id: number) =>
  (await observer`SELECT 1 FROM auth_users WHERE id = ${id}`).length === 1;

async function actorRow(id: number) {
  const [row] = await observer<{ deletedAt: Date | null }[]>`
    SELECT deleted_at AS "deletedAt" FROM auth_actors WHERE id = ${id}
  `;
  return row;
}

async function deletionAudit(targetId: number) {
  return observer<{ actorUserId: number; actorLabel: string; detail: Record<string, unknown> }[]>`
    SELECT actor_user_id AS "actorUserId", actor_label AS "actorLabel", detail
      FROM auth_audit_log
     WHERE action = 'admin.deleted' AND detail->>'targetUserId' = ${String(targetId)}
  `;
}

/** Waits until `blockedPid` is waiting on a lock held by `holderPid`. */
async function waitForBlock(holderPid: number, blockedPid: number): Promise<void> {
  for (let i = 0; i < 200; i += 1) {
    const [{ blocked }] = await observer<{ blocked: boolean }[]>`
      SELECT ${holderPid} = ANY(pg_blocking_pids(${blockedPid})) AS blocked
    `;
    if (blocked) return;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  throw new Error(`backend ${blockedPid} never waited for ${holderPid}`);
}

const pidOf = async (sql: postgres.Sql) =>
  (await sql<{ pid: number }[]>`SELECT pg_backend_pid() AS pid`)[0].pid;

beforeAll(async () => {
  const [{ role, db }] = await sql1<{ role: string; db: string }[]>`SELECT current_user AS role, current_database() AS db`;
  const [{ database }] = await observer<{ database: string }[]>`SELECT current_database() AS database`;
  if (!database.endsWith('_test')) throw new Error(`Refusing to write fixtures: connected to ${database}.`);
  expect({ role, db }).toEqual({ role: 'afldb_auth', db: database });
});

afterEach(async () => {
  if (overrideKeys.length > 0) {
    await observer`DELETE FROM data_overrides WHERE entity_key = ANY(${overrideKeys})`;
    overrideKeys.length = 0;
  }
  if (users.length === 0) return;
  await observer`DELETE FROM admin_invites WHERE id = ANY(${invites}) OR invited_by = ANY(${users})`;
  await observer`
    DELETE FROM auth_audit_log
     WHERE actor_user_id = ANY(${users}) OR detail->>'targetUserId' = ANY(${users.map(String)})
  `;
  await observer`DELETE FROM auth_users WHERE id = ANY(${users})`;
  users.length = 0;
  invites.length = 0;
});

afterAll(async () => { await Promise.all([sql1.end(), sql2.end(), observer.end()]); });

describe('migration 121: accounts and actors', () => {
  it('only the sessions of an account still reference auth_users; every attribution references auth_actors', async () => {
    const rows = await observer<{ child: string; parent: string; on_delete: string }[]>`
      SELECT conrelid::regclass::text AS child, confrelid::regclass::text AS parent, confdeltype AS on_delete
        FROM pg_constraint
       WHERE contype = 'f' AND confrelid IN ('auth_users'::regclass, 'auth_actors'::regclass)
    `;
    expect(rows.filter((r) => r.parent === 'auth_users')).toEqual([
      { child: 'auth_sessions', parent: 'auth_users', on_delete: 'c' },
    ]);
    const children = rows.filter((r) => r.parent === 'auth_actors').map((r) => r.child);
    for (const table of ['auth_users', 'auth_audit_log', 'admin_invites', 'data_edits', 'data_overrides',
      'data_submissions', 'data_issue_adjudications', 'brownlow_vote_entry_state']) {
      expect(children, table).toContain(table);
    }
    // No attribution may disappear with, or be blanked by, its actor.
    expect(rows.filter((r) => r.parent === 'auth_actors' && r.on_delete !== 'a')).toEqual([]);
  });

  it('holds no personal data: three columns, and no account is without its actor', async () => {
    const columns = await observer<{ name: string }[]>`
      SELECT attname AS name FROM pg_attribute
       WHERE attrelid = 'auth_actors'::regclass AND attnum > 0 AND NOT attisdropped ORDER BY attnum
    `;
    expect(columns.map((c) => c.name)).toEqual(['id', 'created_at', 'deleted_at']);
    expect(await observer`
      SELECT u.id FROM auth_users u LEFT JOIN auth_actors a ON a.id = u.id AND a.deleted_at IS NULL
       WHERE a.id IS NULL
    `).toEqual([]);
  });

  it('registers no actor for an upsert that updates an existing account', async () => {
    const target = await account('contributor');
    const [{ before }] = await observer<{ before: number }[]>`SELECT count(*)::int AS before FROM auth_actors`;
    await observer`
      INSERT INTO auth_users (email, role) VALUES (${target.email}, 'admin')
      ON CONFLICT (email) DO UPDATE SET role = EXCLUDED.role
    `;
    const [{ after }] = await observer<{ after: number }[]>`SELECT count(*)::int AS after FROM auth_actors`;
    expect(after).toBe(before);
  });

  it('never reuses the id of a deleted account, and never revives or renumbers an actor', async () => {
    const gone = await account('admin');
    await observer`DELETE FROM auth_users WHERE id = ${gone.id}`;
    await expect(observer`
      INSERT INTO auth_users (id, email, role) OVERRIDING SYSTEM VALUE
      VALUES (${gone.id}, ${`i452-${randomUUID()}@example.test`}, 'admin')
    `).rejects.toMatchObject({ code: '23505' });
    await expect(observer`UPDATE auth_actors SET deleted_at = NULL WHERE id = ${gone.id}`)
      .rejects.toThrow(/auth_actors is permanent/);
    const live = await account('admin');
    await expect(observer`UPDATE auth_actors SET id = -1 WHERE id = ${live.id}`)
      .rejects.toThrow(/auth_actors is permanent/);
  });
});

describe('a deletion removes the account and keeps its history', () => {
  it('deletes an admin: account, credentials and sessions go; one audit row without the address stays', async () => {
    const actor = await account('super_admin');
    const target = await account('admin');

    const result = await remove(sql1, input(actor, target));

    expect(result).toMatchObject({ ok: true, email: target.email, sessionsRemoved: 1 });
    expect(await exists(target.id)).toBe(false);
    expect(await observer`SELECT 1 FROM auth_sessions WHERE user_id = ${target.id}`).toEqual([]);
    expect((await actorRow(target.id)).deletedAt).toBeInstanceOf(Date);
    const audit = await deletionAudit(target.id);
    expect(audit).toHaveLength(1);
    expect(audit[0]).toMatchObject({
      actorUserId: actor.id,
      actorLabel: actor.email,
      detail: { targetUserId: target.id, role: 'admin', wasActive: true, sessionsRemoved: 1 },
    });
    expect(JSON.stringify(audit[0].detail)).not.toContain(target.email);
    // The actor keeps their own account and session.
    expect(await exists(actor.id)).toBe(true);
    expect(await observer`SELECT 1 FROM auth_sessions WHERE user_id = ${actor.id} AND revoked_at IS NULL`).toHaveLength(1);
  });

  it('deletes a super admin while another usable one remains', async () => {
    const actor = await account('super_admin');
    const target = await account('super_admin');
    expect(await remove(sql1, input(actor, target), { countScope: [actor.id, target.id] }))
      .toMatchObject({ ok: true });
    expect(await exists(target.id)).toBe(false);
  });

  it.each(['admin', 'super_admin', 'contributor'] as const)('deletes a deactivated %s', async (role) => {
    const actor = await account('super_admin');
    const target = await account(role, { disabled: true });
    expect(await remove(sql1, input(actor, target))).toMatchObject({ ok: true });
    expect(await exists(target.id)).toBe(false);
    expect((await deletionAudit(target.id))[0].detail).toMatchObject({ wasActive: false, role });
  });

  it('leaves every attributed row byte for byte: audit, overrides, edits, invitations', async () => {
    const actor = await account('super_admin');
    const target = await account('admin');
    const key = `i452:${randomUUID()}`;
    overrideKeys.push(key);
    await observer`
      INSERT INTO data_overrides (entity_type, entity_key, field_group, override_values, admin_user_id)
      VALUES ('players', ${key}, 'i452_fixture', ${observer.json({ value: 1 })}, ${target.id})
    `;
    await observer`
      INSERT INTO auth_audit_log (actor_user_id, actor_label, action, detail)
      VALUES (${target.id}, ${target.email}, 'admin.login', ${observer.json({ historical: true })})
    `;
    const used = await invite('someone@example.test', target.id);
    await observer`UPDATE admin_invites SET used_at = now() WHERE id = ${used}`;
    const snapshot = async () => observer<{ row: string }[]>`
      SELECT o::text AS row FROM data_overrides o WHERE entity_key = ${key}
      UNION ALL SELECT a::text FROM auth_audit_log a WHERE actor_user_id = ${target.id}
      UNION ALL SELECT i::text FROM admin_invites i WHERE id = ${used}
    `;
    const before = [...await snapshot()];
    expect(before).toHaveLength(3);

    expect(await listAccountReferences(sql1, target.id)).toEqual(expect.arrayContaining([
      { table: 'data_overrides', column: 'admin_user_id', count: 1 },
      { table: 'auth_audit_log', column: 'actor_user_id', count: 1 },
      { table: 'admin_invites', column: 'invited_by', count: 1 },
    ]));

    expect(await remove(sql1, input(actor, target))).toMatchObject({ ok: true, recordsKept: 3 });
    expect([...await snapshot()]).toEqual(before);
  });

  it('the rebuild capture still names a deleted author, without the address', async () => {
    const actor = await account('super_admin');
    const target = await account('admin');
    const key = `i452:${randomUUID()}`;
    overrideKeys.push(key);
    await observer`
      INSERT INTO data_overrides (entity_type, entity_key, field_group, override_values, admin_user_id)
      VALUES ('players', ${key}, 'i452_fixture', ${observer.json({ value: 1 })}, ${target.id})
    `;
    const captured = async () => (await observer.begin((tx) => readLiveRegistrationState(tx)))
      .overrides.find((row) => row.entityKey === key);
    expect(await captured()).toMatchObject({ adminUserId: target.id, adminEmail: target.email, adminRole: 'admin' });
    await remove(sql1, input(actor, target));
    expect(await captured()).toMatchObject({
      adminUserId: target.id, adminEmail: `deleted-account-${target.id}@deleted.invalid`, adminRole: 'contributor',
    });
  });

  it('the rebuild ledger capture keeps a row whose author was deleted', async () => {
    const target = await account('admin');
    await observer.begin(async (tx) => {
      // Constraints on evidence and identities are not the subject: a copy of the table that only the capture reads.
      await tx`CREATE TEMP TABLE afl_api_identity_adjudications (LIKE public.afl_api_identity_adjudications) ON COMMIT DROP`;
      const columns = await tx<{ name: string }[]>`
        SELECT attname AS name FROM pg_attribute
         WHERE attrelid = 'pg_temp.afl_api_identity_adjudications'::regclass AND attnum > 0 AND attnotnull
      `;
      for (const { name } of columns) {
        await tx`ALTER TABLE pg_temp.afl_api_identity_adjudications ALTER COLUMN ${tx(name)} DROP NOT NULL`;
      }
      await tx`INSERT INTO pg_temp.afl_api_identity_adjudications (id, admin_user_id, created_at) VALUES (1, ${target.id}, now())`;
      await tx`DELETE FROM public.auth_users WHERE id = ${target.id}`;
      const { rows } = await readLedger(tx);
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({
        adminUserId: target.id, adminEmail: `deleted-account-${target.id}@deleted.invalid`, adminRole: 'contributor',
      });
    });
  });

  it('a reused address is a new account: new id, no history, no role from the old one', async () => {
    const actor = await account('super_admin');
    const target = await account('super_admin');
    await remove(sql1, input(actor, target));
    const again = await account('contributor', { email: target.email });
    expect(again.id).toBeGreaterThan(target.id);
    expect(await observer`SELECT 1 FROM auth_audit_log WHERE actor_user_id = ${again.id}`).toEqual([]);
    const [row] = await observer<{ role: string; manage: boolean }[]>`
      SELECT role, can_manage_admins AS manage FROM auth_users WHERE id = ${again.id}
    `;
    expect(row).toEqual({ role: 'contributor', manage: false });
    expect((await actorRow(target.id)).deletedAt).not.toBeNull();
  });
});

describe('nothing is left that could bring the account back', () => {
  it('revokes open invitations to the address and from the account, and wipes half-finished credentials', async () => {
    const actor = await account('super_admin');
    const target = await account('super_admin');
    const toTarget = await invite(target.email.toUpperCase(), actor.id, { pending: true });
    const fromTarget = await invite('friend@example.test', target.id);
    const alreadyRevoked = await invite(target.email, actor.id, { revoked: true, pending: true });
    const unrelated = await invite('unrelated@example.test', actor.id, { pending: true });

    expect(await remove(sql1, input(actor, target))).toMatchObject({ ok: true, invitesRevoked: 2 });

    const rows = await observer<{ id: number; revoked: boolean; pending: boolean }[]>`
      SELECT id, revoked_at IS NOT NULL AS revoked,
             (pending_password_hash IS NOT NULL OR pending_totp_secret IS NOT NULL) AS pending
        FROM admin_invites WHERE id = ANY(${[toTarget, fromTarget, alreadyRevoked, unrelated]}) ORDER BY id
    `;
    expect(rows).toEqual([
      { id: toTarget, revoked: true, pending: false },
      { id: fromTarget, revoked: true, pending: false },
      { id: alreadyRevoked, revoked: true, pending: false },
      { id: unrelated, revoked: false, pending: true },
    ]);
  });

  it('an enrolment that read its invitation before the deletion cannot recreate the account', async () => {
    const actor = await account('super_admin');
    const target = await account('admin');
    const id = await invite(target.email, actor.id);
    await remove(sql1, input(actor, target));
    // What confirmEnrolment holds in memory: the invitation as it was read.
    await expect(sql2.begin((tx) => redeemInviteInTransaction(tx, {
      invite: { id, email: target.email, role: 'admin', canManageAdmins: false, invitedBy: actor.id },
      passwordHash: 'x', totpSecret: 'y', totpStep: 1,
    } as Parameters<typeof redeemInviteInTransaction>[1]))).rejects.toThrow(/INVITE_CLOSED/);
    expect(await observer`SELECT 1 FROM auth_users WHERE lower(email) = lower(${target.email})`).toEqual([]);
  });
});

describe('the two writes of an invitation outside a deletion', () => {
  const pending = async (id: number) => (await observer<{ revoked: boolean; hash: string | null; secret: string | null }[]>`
    SELECT revoked_at IS NOT NULL AS revoked, pending_password_hash AS hash, pending_totp_secret AS secret
      FROM admin_invites WHERE id = ${id}`)[0];

  it('a revocation wipes the credentials of a half-finished enrolment, once, and of that invitation only', async () => {
    const issuer = await account('super_admin');
    const closed = await invite(`i452-${randomUUID()}@example.test`, issuer.id, { pending: true });
    const other = await invite(`i452-${randomUUID()}@example.test`, issuer.id, { pending: true });
    expect(await revokeOpenInvite(sql1, closed)).not.toBeNull();
    expect(await pending(closed)).toEqual({ revoked: true, hash: null, secret: null });
    expect(await pending(other)).toEqual({ revoked: false, hash: 'pending-hash', secret: 'pending-secret' });
    expect(await revokeOpenInvite(sql1, closed)).toBeNull();
  });

  it('an enrolment stores credentials in an open invitation, and nothing in a revoked or used one', async () => {
    const issuer = await account('super_admin');
    const open = await invite(`i452-${randomUUID()}@example.test`, issuer.id);
    const revoked = await invite(`i452-${randomUUID()}@example.test`, issuer.id, { revoked: true });
    const used = await invite(`i452-${randomUUID()}@example.test`, issuer.id);
    await observer`UPDATE admin_invites SET used_at = now() WHERE id = ${used}`;
    const store = (inviteId: number) => storePendingEnrolment(sql1, { inviteId, passwordHash: 'new-hash', totpSecret: 'new-secret' });
    expect([await store(open), await store(revoked), await store(used)]).toEqual([true, false, false]);
    expect(await pending(open)).toEqual({ revoked: false, hash: 'new-hash', secret: 'new-secret' });
    for (const id of [revoked, used]) expect(await pending(id)).toMatchObject({ hash: null, secret: null });
  });
});

describe('an enrolment and a deletion of the same address at the same time', () => {
  const redemption = (id: number, target: Account, actor: Account) => ({
    invite: { id, email: target.email, role: 'admin', canManageAdmins: false, invitedBy: actor.id },
    passwordHash: 'x', totpSecret: 'y', totpStep: 1,
  } as Parameters<typeof redeemInviteInTransaction>[1]);
  const byEmail = (email: string) => observer`SELECT 1 FROM auth_users WHERE lower(email) = lower(${email})`;

  it('the deletion first: the waiting enrolment creates nothing', async () => {
    const actor = await account('super_admin');
    const target = await account('admin');
    const id = await invite(target.email, actor.id);
    const [holder, waiter] = [await pidOf(sql1), await pidOf(sql2)];
    let enrolment: Promise<unknown> | undefined;
    const deletion = await remove(sql1, input(actor, target), {
      afterLock: async () => {
        enrolment = sql2.begin((tx) => redeemInviteInTransaction(tx, redemption(id, target, actor)))
          .then((value) => value, (error: Error) => error);
        await waitForBlock(holder, waiter);
      },
    });
    expect(deletion).toMatchObject({ ok: true });
    expect(String(await enrolment)).toMatch(/INVITE_CLOSED/);
    expect(await byEmail(target.email)).toEqual([]);
  });

  it('the enrolment first: the waiting deletion removes the account it reset', async () => {
    const actor = await account('super_admin');
    const target = await account('admin');
    const id = await invite(target.email, actor.id);
    const [holder, waiter] = [await pidOf(sql2), await pidOf(sql1)];
    let deletion: Promise<AccountDeletionResult> | undefined;
    const enrolment = await sql2.begin((tx) => redeemInviteInTransaction(tx, redemption(id, target, actor), {
      afterLock: async () => {
        deletion = remove(sql1, input(actor, target));
        deletion.catch(() => undefined);
        await waitForBlock(holder, waiter);
      },
    }));
    expect(enrolment).toMatchObject({ ok: true });
    expect(await deletion).toMatchObject({ ok: true });
    expect(await byEmail(target.email)).toEqual([]);
  });
});

describe('refusals change nothing', () => {
  const refused = async (
    deletion: AccountDeletionInput, code: string, target: Account, hooks: AccountDeletionTestHooks = {},
  ) => {
    expect(await remove(sql1, deletion, hooks)).toMatchObject({ ok: false, code });
    expect(await exists(target.id)).toBe(true);
    expect(await deletionAudit(target.id)).toEqual([]);
    expect(await observer`SELECT 1 FROM auth_sessions WHERE user_id = ${target.id}`).toHaveLength(1);
  };

  it('one\'s own account', async () => {
    const actor = await account('super_admin');
    await account('super_admin');
    await refused(input(actor, actor), 'self', actor);
  });

  it('the last usable super admin: a deactivated or unenrolled one does not count', async () => {
    const actor = await account('super_admin');
    const target = await account('super_admin');
    const disabled = await account('super_admin', { disabled: true });
    const unenrolled = await account('super_admin', { hasTotp: false });
    // The actor is left out of the scope, standing for one who stops counting.
    await refused(input(actor, target), 'last_super_admin', target,
      { countScope: [target.id, disabled.id, unenrolled.id] });
  });

  it.each(['admin', 'contributor'] as const)('an actor who is only a %s', async (role) => {
    const actor = await account(role);
    const target = await account('admin');
    await refused(input(actor, target), 'forbidden', target);
  });

  it('an actor deactivated, or made to change their password, since the page was rendered', async () => {
    const target = await account('admin');
    const disabled = await account('super_admin', { disabled: true });
    await refused(input(disabled, target), 'forbidden', target);
    const forced = await account('super_admin');
    await observer`UPDATE auth_users SET must_change_password = true WHERE id = ${forced.id}`;
    await refused(input(forced, target), 'forbidden', target);
  });

  it('a revoked or expired session, or credentials rotated after they were checked', async () => {
    const actor = await account('super_admin');
    const target = await account('admin');
    await refused(input(actor, target, { verifiedPasswordHash: 'older' }), 'reauth_stale', target);
    await refused(input(actor, target, { verifiedTotpSecret: 'older' }), 'reauth_stale', target);
    await refused(input(actor, target, { actorSessionTokenHash: target.token }), 'reauth_stale', target);
    await observer`UPDATE auth_sessions SET expires_at = now() - interval '1 second' WHERE user_id = ${actor.id}`;
    await refused(input(actor, target), 'reauth_stale', target);
    await observer`UPDATE auth_sessions SET expires_at = now() + interval '1 day', revoked_at = now() WHERE user_id = ${actor.id}`;
    await refused(input(actor, target), 'reauth_stale', target);
  });

  it('a code already used to sign in, and the same code for a second deletion', async () => {
    const actor = await account('super_admin');
    const first = await account('admin');
    const second = await account('admin');
    await observer`UPDATE auth_users SET totp_last_step = 1000 WHERE id = ${actor.id}`;
    await refused(input(actor, first), 'reauth_failed', first);
    expect(await remove(sql1, input(actor, first, { totpStep: 1001 }))).toMatchObject({ ok: true });
    await refused(input(actor, second, { totpStep: 1001 }), 'reauth_failed', second);
  });

  it('a mistyped address, a stale role or status, and an id that does not exist', async () => {
    const actor = await account('super_admin');
    const target = await account('admin');
    await refused(input(actor, target, { confirmEmail: `x${target.email}` }), 'confirmation', target);
    await refused(input(actor, target, { confirmEmail: '' }), 'confirmation', target);
    await refused(input(actor, target, { expectedRole: 'super_admin' }), 'stale', target);
    await refused(input(actor, target, { expectedActive: false }), 'stale', target);
    await refused(input(actor, target, { targetId: 2_147_483_647 }), 'not_found', target);
  });

  it('a repeated request finds no account and writes no second audit row', async () => {
    const actor = await account('super_admin');
    const target = await account('admin');
    await remove(sql1, input(actor, target));
    expect(await remove(sql1, input(actor, target, { totpStep: 1001 }))).toMatchObject({ ok: false, code: 'not_found' });
    expect(await deletionAudit(target.id)).toHaveLength(1);
  });

  it('a failed audit row rolls everything back, the spent code and the invitations included', async () => {
    const actor = await account('super_admin');
    const target = await account('admin');
    const open = await invite(target.email, actor.id, { pending: true });
    // Migration 082 refuses a detail that is not an object.
    await expect(remove(sql1, input(actor, target), { auditDetail: 'not an object' }))
      .rejects.toMatchObject({ code: '23514' });
    expect(await exists(target.id)).toBe(true);
    expect((await actorRow(target.id)).deletedAt).toBeNull();
    const [state] = await observer<{ step: number | null; revoked: boolean; pending: boolean }[]>`
      SELECT (SELECT totp_last_step FROM auth_users WHERE id = ${actor.id}) AS step,
             revoked_at IS NOT NULL AS revoked, pending_password_hash IS NOT NULL AS pending
        FROM admin_invites WHERE id = ${open}
    `;
    expect(state).toEqual({ step: null, revoked: false, pending: true });
  });
});

describe('two administrators at once', () => {
  /** Runs `second` while `first` holds its locks, proven blocked. */
  async function race<F, T>(
    first: (hooks: { afterLock: () => Promise<void> }) => Promise<F>,
    second: () => Promise<T>,
    waitsFor = 'advisory',
  ): Promise<[F, T]> {
    const [holder, waiter] = [await pidOf(sql1), await pidOf(sql2)];
    let later: Promise<T> | undefined;
    const one = await first({
      afterLock: async () => {
        later = second();
        later.catch(() => undefined);
        await waitForBlock(holder, waiter);
        // The row locks alone would block a lifecycle change too: it is the lifecycle lock that it waits for.
        const waiting = await observer<{ type: string }[]>`
          SELECT locktype AS type FROM pg_locks WHERE pid = ${waiter} AND NOT granted
        `;
        expect(waiting.map((w) => w.type)).toEqual([waitsFor]);
      },
    });
    return [one, await later!];
  }

  it('deleting each other: one succeeds, the other is refused, one super admin is left', async () => {
    const a = await account('super_admin');
    const b = await account('super_admin');
    const scope = { countScope: [a.id, b.id] };
    const [one, two] = await race(
      (hooks) => remove(sql1, input(a, b), { ...hooks, ...scope }),
      () => remove(sql2, input(b, a), scope),
    );
    expect(one).toMatchObject({ ok: true });
    expect(two).toMatchObject({ ok: false, code: 'forbidden' });
    expect([await exists(a.id), await exists(b.id)]).toEqual([true, false]);
  });

  it('the same account twice: the second finds nothing to delete', async () => {
    const a = await account('super_admin');
    const b = await account('super_admin');
    const target = await account('admin');
    const [one, two] = await race(
      (hooks) => remove(sql1, input(a, target), hooks),
      () => remove(sql2, input(b, target)),
    );
    expect(one).toMatchObject({ ok: true });
    expect(two).toMatchObject({ ok: false, code: 'not_found' });
    expect(await deletionAudit(target.id)).toHaveLength(1);
  });

  it('a deletion and a demotion cannot together remove the last super admin', async () => {
    const a = await account('super_admin');
    const b = await account('super_admin');
    const scope = { countScope: [a.id, b.id] };
    const [one, two] = await race(
      (hooks) => remove(sql1, input(a, b), { ...hooks, ...scope }),
      () => sql2.begin((tx) => runLifecycleSteps(tx, {
        action: 'demote', actorId: b.id, actorLabel: b.email, targetId: a.id,
        expectedRole: 'super_admin', expectedActive: true,
      }, scope)),
    );
    expect(one).toMatchObject({ ok: true });
    expect(two).toMatchObject({ ok: false, code: 'forbidden' });
    const [left] = await observer<{ role: string }[]>`SELECT role FROM auth_users WHERE id = ${a.id}`;
    expect(left.role).toBe('super_admin');
  });

  /** b changes a while a deletes b: whoever is second is refused, and one super admin who can sign in is left. */
  async function againstTheActor(
    change: (sql: postgres.Sql, b: Account, a: Account, hooks: object) => Promise<unknown>,
    deletionFirst: boolean, refusal: object, waitsFor?: string,
  ) {
    const a = await account('super_admin');
    const b = await account('super_admin');
    const scope = { countScope: [a.id, b.id] };
    const [one, two] = deletionFirst
      ? await race((hooks) => remove(sql1, input(a, b), { ...hooks, ...scope }), () => change(sql2, b, a, scope), waitsFor)
      : await race((hooks) => change(sql1, b, a, { ...hooks, ...scope }), () => remove(sql2, input(a, b), scope), waitsFor);
    expect(one).toMatchObject({ ok: true });
    expect(two).toMatchObject({ ok: false, ...refusal });
    expect([await exists(a.id), await exists(b.id)]).toEqual([true, !deletionFirst]);
    const [{ usable }] = await observer<{ usable: number }[]>`
      SELECT count(*)::int AS usable FROM auth_users
       WHERE id = ANY(${[a.id, b.id]}) AND role = 'super_admin' AND disabled_at IS NULL AND NOT must_change_password`;
    expect(usable).toBe(1);
  }

  const deactivate = (sql: postgres.Sql, actor: Account, target: Account, hooks: object) =>
    sql.begin((tx) => runLifecycleSteps(tx, {
      action: 'deactivate', actorId: actor.id, actorLabel: actor.email, targetId: target.id,
      expectedRole: 'super_admin', expectedActive: true, reason: 'race test', confirmEmail: target.email,
    }, hooks));
  it('a deactivation of the deleting administrator: after the deletion it is refused', () =>
    againstTheActor(deactivate, true, { code: 'forbidden' }));
  it('a deactivation of the deleting administrator: before the deletion it stops the deletion', () =>
    againstTheActor(deactivate, false, { code: 'forbidden' }));

  // A password reset takes the two row locks and not the lifecycle lock.
  const reset = (sql: postgres.Sql, actor: Account, target: Account, hooks: object) =>
    sql.begin((tx) => issueTemporaryPasswordInTransaction(tx, {
      actorId: actor.id, actorSessionTokenHash: actor.token, targetId: target.id, newPasswordHash: 'scrypt$test$temporary',
    }, hooks));
  it('a password reset of the deleting administrator: after the deletion it is refused', () =>
    againstTheActor(reset, true, { reason: 'actor_stale' }, 'transactionid'));
  it('a password reset of the deleting administrator: before the deletion it stops the deletion', () =>
    againstTheActor(reset, false, { code: 'forbidden' }, 'transactionid'));
});

describe('who may do it in the database', () => {
  it('afldb_auth deletes accounts and only reads actors; the other roles hold nothing', async () => {
    const rows = await observer<{ role: string; held: string[] }[]>`
      SELECT r.role, array_agg(t.name || ':' || p.priv ORDER BY t.name, p.priv)
               FILTER (WHERE has_table_privilege(r.role, t.name, p.priv)) AS held
        FROM unnest(ARRAY['afldb_app', 'afldb_auth', 'afldb_import']) AS r(role)
       CROSS JOIN unnest(ARRAY['auth_actors', 'auth_users']) AS t(name)
       CROSS JOIN unnest(ARRAY['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE']) AS p(priv)
       GROUP BY r.role ORDER BY r.role
    `;
    expect([...rows]).toEqual([
      { role: 'afldb_app', held: null },
      { role: 'afldb_auth', held: ['auth_actors:SELECT', 'auth_users:DELETE', 'auth_users:INSERT', 'auth_users:SELECT', 'auth_users:UPDATE'] },
      { role: 'afldb_import', held: null },
    ]);
  });

  it('the counting function is afldb_auth\'s alone, with a pinned search_path; PUBLIC executes none of the four', async () => {
    const rows = await observer<{ name: string; definer: boolean; config: string[]; public: boolean; auth: boolean }[]>`
      SELECT p.proname AS name, p.prosecdef AS definer, p.proconfig AS config,
             (p.proacl IS NULL OR EXISTS (SELECT 1 FROM aclexplode(p.proacl) a WHERE a.grantee = 0)) AS public,
             has_function_privilege('afldb_auth', p.oid, 'EXECUTE') AS auth
        FROM pg_proc p
       WHERE p.pronamespace = 'public'::regnamespace
         AND p.proname IN ('auth_actor_reference_counts', 'register_auth_actor', 'retire_auth_actor', 'guard_auth_actor')
       ORDER BY 1
    `;
    const config = ['search_path=pg_catalog, pg_temp'];
    expect([...rows]).toEqual([
      { name: 'auth_actor_reference_counts', definer: true, config, public: false, auth: true },
      { name: 'guard_auth_actor', definer: false, config, public: false, auth: false },
      { name: 'register_auth_actor', definer: true, config, public: false, auth: false },
      { name: 'retire_auth_actor', definer: true, config, public: false, auth: false },
    ]);
  });
});
