/**
 * What `deleteAdminAccount` answers and logs when its transaction fails (AFLDB-ISSUE-452): never "nothing was deleted" when that is
 * not known, and never the driver's error, which can carry the bound credentials. The transaction itself is
 * tests/integration/admin-deletion.test.ts; the action around it, which mocks this module, is tests/admin-deletion-actions.test.ts.
 */
import type postgres from 'postgres';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));
vi.mock('@/db/authClient', () => ({ authSql: () => { throw new Error('the pool is not used here'); } }));

import { deleteAdminAccount, type AccountDeletionInput } from '@/db/queries/admin-deletion';

const input: AccountDeletionInput = {
  actorId: 1, actorLabel: 'super@example.test', actorSessionTokenHash: 'SESSION-HASH', verifiedPasswordHash: 'PASSWORD-HASH',
  verifiedTotpSecret: 'TOTP-SECRET', totpStep: 1, targetId: 2, expectedRole: 'admin', expectedActive: true,
  confirmEmail: 'target@example.test',
};
const SENSITIVE = ['SESSION-HASH', 'PASSWORD-HASH', 'TOTP-SECRET', 'target@example.test', 'super@example.test'];

/** A driver error as postgres.js makes it: message, query and bound values on the error object. */
const driverError = (code?: string) => Object.assign(new Error(`failed near ${SENSITIVE.join(' ')}`), {
  ...(code ? { code } : {}), query: 'UPDATE auth_users', parameters: [...SENSITIVE], detail: SENSITIVE.join(' '),
});

async function failWith(error: unknown) {
  const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
  const sql = { begin: () => Promise.reject(error) } as unknown as postgres.Sql;
  const result = await deleteAdminAccount(sql, input);
  return { result, logged: log.mock.calls };
}

afterEach(() => vi.restoreAllMocks());

describe('deleteAdminAccount when the transaction fails', () => {
  it.each([
    ['a lost connection', driverError('CONNECTION_CLOSED')],
    ['an error without a code', driverError()],
    ['a refused constraint', driverError('23514')],
    ['something that is no Error', null],
  ])('%s: says that the result is not confirmed', async (_name, error) => {
    const { result } = await failWith(error);
    expect(result).toMatchObject({ ok: false, code: 'failed' });
    expect((result as { error: string }).error).toMatch(/could not be confirmed.*Reload/);
    expect((result as { error: string }).error).not.toMatch(/nothing was/i);
  });

  it.each(['57014', '55P03', '40001', '40P01'])('SQLSTATE %s, which PostgreSQL rolled back: a conflict', async (code) => {
    expect((await failWith(driverError(code))).result).toMatchObject({ ok: false, code: 'conflict' });
  });

  it('logs the target id and the SQLSTATE in one string, and nothing that was bound', async () => {
    const { result, logged } = await failWith(driverError('57014'));
    expect(logged).toEqual([['[admin-deletion] deletion of user 2 failed (conflict, 57014)']]);
    for (const value of SENSITIVE) expect(JSON.stringify([logged, result])).not.toContain(value);
  });
});
