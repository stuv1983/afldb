/**
 * The permanent-deletion policy and its Server Actions (AFLDB-ISSUE-452),
 * with the database, the guards and the credential checks mocked. What is
 * proven here is the boundary: that nothing runs unless the guards return,
 * that both factors are asked for again, what a manipulated form does, and
 * what is audited. What PostgreSQL does is
 * tests/integration/admin-deletion.test.ts.
 */
import { readFileSync } from 'node:fs';

import { revalidatePath } from 'next/cache';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
  guardThrows: false,
  capabilityThrows: false,
  adminId: 1,
  tokenHash: 'session-hash' as string | null,
  actorRow: [{ passwordHash: 'stored-hash', totpSecret: 'stored-secret' }] as unknown[],
  targetRow: [{ id: 2 }] as unknown[],
  passwordOk: true,
  totpStep: 77 as number | null,
  deletion: {
    ok: true, email: 'target@example.test', sessionsRemoved: 1, invitesRevoked: 0, recordsKept: 3,
  } as Record<string, unknown>,
}));

vi.mock('server-only', () => ({}));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('@/db/authClient', () => ({
  authSql: (strings: TemplateStringsArray) => Promise.resolve(
    /password_hash/.test(strings.join('?')) ? state.actorRow : state.targetRow,
  ),
}));
vi.mock('@/db/queries/admin-deletion', () => ({
  deleteAdminAccount: vi.fn(async () => state.deletion),
  listAccountReferences: vi.fn(async () => [{ table: 'data_edits', column: 'admin_user_id', count: 3 }]),
}));
vi.mock('@/lib/auth/crypto', () => ({
  verifyPassword: vi.fn(async () => state.passwordOk),
  verifyTotpStep: vi.fn(() => state.totpStep),
}));
vi.mock('@/lib/auth/session', () => ({
  requireSuperAdmin: vi.fn(async () => {
    if (state.guardThrows) throw new Error('NEXT_REDIRECT');
    return { id: state.adminId, email: 'super@example.test', role: 'super_admin' };
  }),
  requireCapability: vi.fn(async () => {
    if (state.capabilityThrows) throw new Error('NEXT_REDIRECT');
  }),
  currentAdminSessionTokenHash: vi.fn(async () => state.tokenHash),
  audit: vi.fn(async () => undefined),
}));

import { deleteAccount, previewAccountDeletion } from '@/app/admin/admins/delete-actions';
import { deleteAdminAccount, listAccountReferences } from '@/db/queries/admin-deletion';
import { deletedAccountLabel, deletionEligibility, type LifecycleAccountState } from '@/lib/auth/admin-lifecycle';
import { verifyPassword, verifyTotpStep } from '@/lib/auth/crypto';
import { audit, requireCapability } from '@/lib/auth/session';

function form(over: Record<string, string | null> = {}): FormData {
  const data = new FormData();
  const fields: Record<string, string | null> = {
    userId: '2', expectedRole: 'admin', expectedActive: '1', confirmEmail: 'target@example.test',
    password: 'the password', totp: '123456', ...over,
  };
  for (const [key, value] of Object.entries(fields)) if (value !== null) data.set(key, value);
  return data;
}

let nextAdmin = 100;
beforeEach(() => {
  vi.clearAllMocks();
  Object.assign(state, {
    guardThrows: false, capabilityThrows: false, adminId: nextAdmin, tokenHash: 'session-hash',
    actorRow: [{ passwordHash: 'stored-hash', totpSecret: 'stored-secret' }], targetRow: [{ id: 2 }],
    passwordOk: true, totpStep: 77,
    deletion: { ok: true, email: 'target@example.test', sessionsRemoved: 1, invitesRevoked: 0, recordsKept: 3 },
  });
  nextAdmin += 1; // the failure limiter is per administrator and lives as long as the module
});

describe('deletionEligibility', () => {
  const who = (over: Partial<LifecycleAccountState> = {}): LifecycleAccountState => ({
    id: 2, role: 'admin', disabledAt: null, canManageAdmins: false, hasPassword: true, hasTotp: true, ...over,
  });
  const boss = who({ id: 1, role: 'super_admin' });

  it('lets a super admin delete any other account, active or not', () => {
    for (const target of [who(), who({ disabledAt: new Date() }), who({ role: 'contributor' }), who({ hasPassword: false })]) {
      expect(deletionEligibility(boss, target, 0)).toEqual({ allowed: true });
    }
    expect(deletionEligibility(boss, who({ role: 'super_admin' }), 1)).toEqual({ allowed: true });
  });

  it('refuses self, other roles, a disabled actor and the last usable super admin, in that order', () => {
    expect(deletionEligibility(boss, boss, 5)).toMatchObject({ reason: 'self' });
    for (const actor of [who({ id: 1 }), who({ id: 1, role: 'admin', canManageAdmins: true }),
      who({ id: 1, role: 'contributor' }), { ...boss, disabledAt: new Date() }]) {
      expect(deletionEligibility(actor, who(), 5)).toMatchObject({ reason: 'forbidden' });
    }
    for (const disabledAt of [null, new Date()]) {
      expect(deletionEligibility(boss, who({ role: 'super_admin', disabledAt }), 0))
        .toMatchObject({ reason: 'last_super_admin' });
    }
  });
});

describe('deleteAccount', () => {
  it.each([['the role guard', 'guardThrows'], ['the capability', 'capabilityThrows']] as const)(
    'does nothing when %s turns the caller away', async (_name, key) => {
      state[key] = true;
      await expect(deleteAccount({}, form())).rejects.toThrow('NEXT_REDIRECT');
      await expect(previewAccountDeletion({}, form())).rejects.toThrow('NEXT_REDIRECT');
      for (const fn of [verifyPassword, deleteAdminAccount, listAccountReferences, audit]) {
        expect(fn).not.toHaveBeenCalled();
      }
    });

  it('passes exactly what was verified, and the session it arrived on, to the transaction', async () => {
    const result = await deleteAccount({}, form());
    expect(requireCapability).toHaveBeenCalledWith('people.admins.lifecycle');
    expect(verifyPassword).toHaveBeenCalledWith('the password', 'stored-hash');
    expect(verifyTotpStep).toHaveBeenCalledWith('stored-secret', '123456');
    expect(vi.mocked(deleteAdminAccount).mock.calls[0][1]).toEqual({
      actorId: state.adminId, actorLabel: 'super@example.test', actorSessionTokenHash: 'session-hash',
      verifiedPasswordHash: 'stored-hash', verifiedTotpSecret: 'stored-secret', totpStep: 77,
      targetId: 2, expectedRole: 'admin', expectedActive: true, confirmEmail: 'target@example.test',
    });
    expect(result.deletedId).toBe(2);
    expect(result.message).toContain('target@example.test is permanently deleted');
    expect(result.message).toContain('3 historical records kept');
    expect(result.message).toContain(deletedAccountLabel(2));
    expect(revalidatePath).toHaveBeenCalledWith('/admin/admins');
    // The success row is written inside the transaction, never here.
    expect(audit).not.toHaveBeenCalled();
  });

  it.each([
    ['', 'empty'], ['0', 'zero'], ['-2', 'negative'], ['2.0', 'decimal'], ['2e3', 'exponent'], [' 2', 'space'],
    ['0x2', 'hex'], ['2;DROP', 'text'], ['2147483648', 'over int4'], ['99999999999', 'too long'],
  ])('refuses the account id "%s" (%s) before any credential check', async (userId) => {
    expect(await deleteAccount({}, form({ userId }))).toMatchObject({ code: 'invalid' });
    expect(await previewAccountDeletion({}, form({ userId }))).toHaveProperty('error');
    expect(verifyPassword).not.toHaveBeenCalled();
    expect(deleteAdminAccount).not.toHaveBeenCalled();
    expect(listAccountReferences).not.toHaveBeenCalled();
  });

  it.each<Record<string, string | null>>([
    { expectedRole: 'owner' }, { expectedRole: null }, { expectedActive: 'yes' }, { expectedActive: null },
  ])(
    'refuses a manipulated form: %o', async (over) => {
      expect(await deleteAccount({}, form(over))).toMatchObject({ code: 'invalid' });
      expect(deleteAdminAccount).not.toHaveBeenCalled();
    });

  it('answers a wrong password and a wrong code alike, and audits without the address or the input', async () => {
    state.passwordOk = false;
    const password = await deleteAccount({}, form());
    state.passwordOk = true;
    state.totpStep = null;
    const code = await deleteAccount({}, form());
    expect(password).toEqual(code);
    expect(password.code).toBe('reauth_failed');
    expect(deleteAdminAccount).not.toHaveBeenCalled();
    expect(vi.mocked(audit).mock.calls.map((c) => [c[0], c[1]])).toEqual(
      Array(2).fill(['admin.delete_refused', { targetUserId: 2, code: 'reauth_failed' }]),
    );
  });

  it('stops checking credentials after repeated failures, and successes do not count', async () => {
    for (let i = 0; i < 8; i += 1) expect((await deleteAccount({}, form())).deletedId).toBe(2);
    state.passwordOk = false;
    for (let i = 0; i < 5; i += 1) expect((await deleteAccount({}, form())).code).toBe('reauth_failed');
    state.passwordOk = true;
    vi.mocked(verifyPassword).mockClear();
    vi.mocked(deleteAdminAccount).mockClear();
    expect((await deleteAccount({}, form())).code).toBe('rate_limited');
    expect(verifyPassword).not.toHaveBeenCalled();
    expect(deleteAdminAccount).not.toHaveBeenCalled();
  });

  it('refuses without a session token, or for an account with no credentials to check', async () => {
    state.tokenHash = null;
    expect((await deleteAccount({}, form())).code).toBe('reauth_stale');
    state.tokenHash = 'x';
    state.actorRow = [{ passwordHash: 'stored-hash', totpSecret: null }];
    expect((await deleteAccount({}, form())).code).toBe('reauth_stale');
    expect(deleteAdminAccount).not.toHaveBeenCalled();
  });

  it('reports a refusal of the transaction, audits it, and refreshes nothing', async () => {
    state.deletion = { ok: false, code: 'last_super_admin', error: 'refused' };
    expect(await deleteAccount({}, form())).toEqual({ error: 'refused', code: 'last_super_admin' });
    expect(audit).toHaveBeenCalledWith('admin.delete_refused', { targetUserId: 2, code: 'last_super_admin' },
      expect.anything());
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});

describe('previewAccountDeletion', () => {
  it('returns counts for an existing account and a plain refusal for a missing one', async () => {
    expect(await previewAccountDeletion({}, form())).toEqual({
      accountId: 2, references: [{ table: 'data_edits', column: 'admin_user_id', count: 3 }],
    });
    state.targetRow = [];
    expect((await previewAccountDeletion({}, form())).error).toMatch(/No such account/);
  });
});

describe('source contract', () => {
  const read = (path: string) => readFileSync(path, 'utf8');

  it('one statement in the application deletes an account, and the audit row is written beside it', () => {
    const source = read('src/db/queries/admin-deletion.ts');
    expect(source.match(/DELETE FROM/g)).toHaveLength(1);
    expect(source.indexOf("'admin.deleted'")).toBeGreaterThan(source.indexOf('DELETE FROM auth_users'));
    expect(source).not.toMatch(/console\.[a-z]+\([^)]*\berror\)/);
  });

  it('migration 121 disables nothing and cascades nothing', () => {
    const sql = read('src/db/migrations/121_auth_actors.sql').replace(/--.*$/gm, '');
    expect(sql).not.toMatch(/CASCADE|DISABLE TRIGGER|session_replication_role|NOT VALID|SET NULL/i);
    expect(sql).not.toMatch(/\b(UPDATE|DELETE FROM)\s+(public\.)?(data_|brownlow|award|auth_audit)/i);
  });
});
