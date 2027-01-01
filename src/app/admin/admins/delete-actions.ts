'use server';

import { revalidatePath } from 'next/cache';

import { authSql } from '@/db/authClient';
import { deleteAdminAccount, listAccountReferences, type AccountReference } from '@/db/queries/admin-deletion';
import {
  deletionMessage,
  isLifecycleRole,
  type DeletionFailureCode,
} from '@/lib/auth/admin-lifecycle';
import { verifyPassword, verifyTotpStep } from '@/lib/auth/crypto';
import { RateLimiter } from '@/lib/auth/rate-limit';
import {
  audit, currentAdminSessionTokenHash, requireCapability, requireSuperAdmin,
} from '@/lib/auth/session';

/**
 * Permanent account deletion (AFLDB-ISSUE-452): the two Server Actions.
 *
 * The same boundary as the lifecycle actions (requireSuperAdmin, with the
 * capability asserted beside it), plus one more: the super admin proves
 * both factors again, with this request. A session cookie alone, or an
 * unattended browser, cannot delete an account; neither can a forged
 * cross-site form, which also fails Next's Server Action origin check.
 */

export type DeletionState = {
  error?: string;
  message?: string;
  code?: DeletionFailureCode;
  /** The deleted account, so the list can report it once its card is gone. */
  deletedId?: number;
};

export type DeletionPreviewState = {
  error?: string;
  accountId?: number;
  references?: AccountReference[];
};

/** Refusals about a real account or a real credential check; the rest say nothing. */
const AUDITED_REFUSALS: ReadonlySet<DeletionFailureCode> = new Set([
  'self', 'forbidden', 'stale', 'last_super_admin', 'reauth_failed', 'reauth_stale', 'confirmation',
]);

/**
 * Failed credential checks per super admin and worker. Only failures count,
 * so deleting ten stale accounts in a row is not an attack; the key is the
 * signed-in account, which a caller cannot vary.
 */
const REAUTH_ATTEMPTS = new RateLimiter(5, 15 * 60 * 1000);

/** A positive int4 written plainly, or null: no sign, space, exponent or overflow. */
function parseAccountId(raw: FormDataEntryValue | null): number | null {
  if (typeof raw !== 'string' || !/^[1-9]\d{0,9}$/.test(raw)) return null;
  const id = Number(raw);
  return id <= 2_147_483_647 ? id : null;
}

async function requireDeletionAuthority() {
  const admin = await requireSuperAdmin();
  // Beside the role guard, not instead of it (lifecycle-actions.ts).
  await requireCapability('people.admins.lifecycle');
  return admin;
}

/** What the account is named in, shown before anything is asked for. */
export async function previewAccountDeletion(
  _previous: DeletionPreviewState,
  formData: FormData,
): Promise<DeletionPreviewState> {
  await requireDeletionAuthority();
  const targetId = parseAccountId(formData.get('userId'));
  if (targetId === null) return { error: deletionMessage('invalid') };
  try {
    const [target] = await authSql<{ id: number }[]>`SELECT id FROM auth_users WHERE id = ${targetId}`;
    if (!target) return { error: deletionMessage('not_found') };
    return { accountId: targetId, references: await listAccountReferences(authSql, targetId) };
  } catch {
    console.error(`[admin-deletion] preview of user ${targetId} failed`);
    return { error: 'The records of this account could not be counted. Try again.' };
  }
}

export async function deleteAccount(
  _previous: DeletionState,
  formData: FormData,
): Promise<DeletionState> {
  const admin = await requireDeletionAuthority();

  const targetId = parseAccountId(formData.get('userId'));
  const expectedRole = formData.get('expectedRole');
  const expectedActive = formData.get('expectedActive');
  if (targetId === null || !isLifecycleRole(expectedRole)
      || (expectedActive !== '1' && expectedActive !== '0')) {
    return { error: deletionMessage('invalid'), code: 'invalid' };
  }

  const refuse = async (code: DeletionFailureCode, error = deletionMessage(code)): Promise<DeletionState> => {
    if (AUDITED_REFUSALS.has(code)) {
      await audit('admin.delete_refused', { targetUserId: targetId, code },
        { userId: admin.id, label: admin.email });
    }
    return { error, code };
  };

  const limiterKey = `user:${admin.id}`;
  // Charged before the slow check, so parallel requests cannot outrun it, and
  // given back once the credentials are good.
  if (REAUTH_ATTEMPTS.check(limiterKey)) return refuse('rate_limited');

  const sessionTokenHash = await currentAdminSessionTokenHash();
  const [actor] = await authSql<{ passwordHash: string | null; totpSecret: string | null }[]>`
    SELECT password_hash AS "passwordHash", totp_secret AS "totpSecret"
      FROM auth_users WHERE id = ${admin.id}
  `;
  if (sessionTokenHash === null || !actor?.passwordHash || !actor.totpSecret) {
    return refuse('reauth_stale');
  }
  // Both are always evaluated and answered alike, as at login.
  const passwordOk = await verifyPassword(String(formData.get('password') ?? ''), actor.passwordHash);
  const totpStep = verifyTotpStep(actor.totpSecret, String(formData.get('totp') ?? ''));
  if (!passwordOk || totpStep === null) return refuse('reauth_failed');
  REAUTH_ATTEMPTS.refund(limiterKey);

  const result = await deleteAdminAccount(authSql, {
    actorId: admin.id,
    actorLabel: admin.email,
    actorSessionTokenHash: sessionTokenHash,
    verifiedPasswordHash: actor.passwordHash,
    verifiedTotpSecret: actor.totpSecret,
    totpStep,
    targetId,
    expectedRole,
    expectedActive: expectedActive === '1',
    confirmEmail: String(formData.get('confirmEmail') ?? ''),
  });
  if (!result.ok) return refuse(result.code, result.error);

  revalidatePath('/admin/admins');
  const s = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
  return {
    deletedId: targetId,
    message: `${result.email} is permanently deleted: the account, its password, its authenticator and `
      + `${s(result.sessionsRemoved, 'session record')}. ${s(result.invitesRevoked, 'open invitation')} revoked. `
      + `${s(result.recordsKept, 'historical record')} kept, now shown as “Deleted account #${targetId}”.`,
  };
}
