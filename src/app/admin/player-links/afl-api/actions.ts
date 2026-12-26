'use server';

import { revalidatePath } from 'next/cache';

import { revalidatePublicLinkPages } from '@/app/admin/player-links/public-link-pages';
import { confirmDebutants, type DebutantConfirmation } from '@/db/queries/afl-api-debutants';
import {
  linkAflApiProvider,
  revokeAflApiLink,
} from '@/db/queries/afl-api-player-links';
import { audit, requireCapability } from '@/lib/auth/session';

/**
 * AFLDB-ISSUE-235 §7.3. Neither single-provider action calls `revalidatePath` (E32/A8): the
 * detail page reads live on every navigation, and the client calls
 * `router.refresh()` itself, the `SuggestionControls` pattern.
 *
 * Every posted field the query module does not explicitly read (a name, a
 * score, a status) is ignored here too — only providerId/playerId/note/
 * acknowledgement/fingerprint ever reach `linkAflApiProvider`/
 * `revokeAflApiLink` (A7, D12).
 */

export type AflApiAdjudicationActionState = { error?: string; message?: string; warning?: string };

// Same wording as the sibling actions in ../actions.ts (AFLDB-ISSUE-311). Not shared: a
// 'use server' module may export only async functions.
const ACTIVITY_AUDIT_WARNING =
  'The change succeeded, but its administrative activity audit failed. '
  + 'Do not submit it again; ask an administrator to reconcile the audit log.';

function stringField(formData: FormData, name: string): string {
  return String(formData.get(name) ?? '').trim();
}

export async function linkAflApiPlayer(
  _prev: AflApiAdjudicationActionState,
  formData: FormData,
): Promise<AflApiAdjudicationActionState> {
  const admin = await requireCapability('data.playerLinks');

  const providerId = stringField(formData, 'providerId');
  const playerId = Number(formData.get('playerId'));
  const note = stringField(formData, 'note');
  const surnameAcknowledged = formData.get('surnameAcknowledged') === 'on'
    || formData.get('surnameAcknowledged') === 'true';
  const fingerprint = stringField(formData, 'fingerprint');

  if (!providerId || !Number.isInteger(playerId) || playerId <= 0 || !fingerprint) {
    return { error: 'Missing or invalid submission — reload the page and try again.' };
  }

  const result = await linkAflApiProvider({
    providerId, playerId, adminUserId: admin.id, note, surnameAcknowledged, fingerprint,
  });
  if (!result.ok) return { error: result.error };

  let warning: string | undefined;
  try {
    await audit('player_link.afl_api_linked', { providerId, playerId },
      { userId: admin.id, label: admin.email });
  } catch (error) {
    console.error('Failed to log administrative audit for afl_api link', error);
    warning = ACTIVITY_AUDIT_WARNING;
  }

  return { message: `Linked ${providerId} — awaiting the next settle.`, warning };
}

export async function revokeAflApiPlayerLink(
  _prev: AflApiAdjudicationActionState,
  formData: FormData,
): Promise<AflApiAdjudicationActionState> {
  const admin = await requireCapability('data.playerLinks');

  const providerId = stringField(formData, 'providerId');
  const note = stringField(formData, 'note');
  const fingerprint = stringField(formData, 'fingerprint');

  if (!providerId || !fingerprint) {
    return { error: 'Missing or invalid submission — reload the page and try again.' };
  }

  const result = await revokeAflApiLink({ providerId, adminUserId: admin.id, note, fingerprint });
  if (!result.ok) return { error: result.error };

  let warning: string | undefined;
  try {
    await audit('player_link.afl_api_revoked', { providerId }, { userId: admin.id, label: admin.email });
  } catch (error) {
    console.error('Failed to log administrative audit for afl_api revoke', error);
    warning = ACTIVITY_AUDIT_WARNING;
  }

  return { message: `Revoked the link for ${providerId}.`, warning };
}

export type AflApiDebutantActionState = {
  error?: string;
  warning?: string;
  results?: { providerId: string; name: string; registered: boolean; error: string | null }[];
};

function parseConfirmations(raw: string): DebutantConfirmation[] | null {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return null;
    return parsed.map((entry: Record<string, unknown>) => {
      const { providerId, group, targetId, fingerprint } = entry;
      if (typeof providerId !== 'string' || typeof fingerprint !== 'string' || !Number.isInteger(targetId)
        || (group !== 'link' && group !== 'register')) throw new Error('malformed');
      return { providerId, group, targetId: targetId as number, fingerprint };
    });
  } catch {
    return null;
  }
}

/**
 * AFLDB-ISSUE-332: the ticked rows of the list page. `confirmDebutants()` evaluates the rule again and
 * takes nothing from the browser but which rows, against which target, on which evidence. One activity
 * audit row per write, the same events the single-provider and create-and-link actions record.
 */
export async function confirmAflApiDebutants(
  _prev: AflApiDebutantActionState,
  formData: FormData,
): Promise<AflApiDebutantActionState> {
  const admin = await requireCapability('data.playerLinks');

  const confirmations = parseConfirmations(stringField(formData, 'confirmations'));
  if (confirmations === null) return { error: 'Missing or invalid submission — reload the page and try again.' };

  const outcome = await confirmDebutants({ confirmations, adminUserId: admin.id, note: stringField(formData, 'note') });
  if (!outcome.ok) return { error: outcome.error };

  let warning: string | undefined;
  for (const { providerId, name, registeredPlayerId, linkedPlayerId } of outcome.results) {
    const asked = confirmations.find((c) => c.providerId === providerId)!;
    try {
      if (registeredPlayerId !== null) {
        await audit('player_link.created_and_linked',
          { targetTable: 'draft_picks', targetId: asked.targetId, playerId: registeredPlayerId, playerName: name },
          { userId: admin.id, label: admin.email });
      }
      if (linkedPlayerId !== null) {
        await audit('player_link.afl_api_linked', { providerId, playerId: linkedPlayerId, confirmedFromList: true },
          { userId: admin.id, label: admin.email });
      }
    } catch (error) {
      console.error('Failed to log administrative audit for an afl_api list confirmation', error);
      warning = ACTIVITY_AUDIT_WARNING;
    }
  }
  if (outcome.results.some((result) => result.registeredPlayerId !== null)) {
    // A registered player is public at once, exactly as from the create-and-link form.
    revalidatePublicLinkPages();
    revalidatePath('/players');
    revalidatePath('/admin/data-editor');
  }
  return {
    warning,
    results: outcome.results.map(({ providerId, name, registeredPlayerId, error }) => ({
      providerId, name, registered: registeredPlayerId !== null, error,
    })),
  };
}
