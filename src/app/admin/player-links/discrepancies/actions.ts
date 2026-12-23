'use server';

import {
  BACKLOG_ISSUE_TYPE,
  DOB_ISSUE_TYPE,
  acceptBacklogDiscrepancy,
  acceptBirthDateDiscrepancy,
  isIssueId,
  reopenDiscrepancy,
  validateAcceptanceReason,
} from '@/db/queries/player-discrepancies';
import { audit, requireCapability } from '@/lib/auth/session';

/**
 * AFLDB-ISSUE-419: the two acceptance actions of /admin/player-links/discrepancies.
 *
 * Each checks its capability on the server before reading the form (the page's own guard is not a
 * gate for a Server Action): a backlog acceptance is a player-links decision (`data.playerLinks`),
 * a birth-date acceptance is a player-data decision (`data.dataEditor`). Both are Super Admin only
 * (src/lib/auth/capabilities.ts). The decision and its durable record (the AFLDB-ISSUE-421 ledger row,
 * `data_issue_adjudications`) commit in one import-role transaction (`src/db/queries/player-discrepancies.ts`);
 * the administrative activity row follows on the auth pool, as every player-links action writes it.
 * The audited reopen (AFLDB-ISSUE-419 Q2) takes the same capability as the acceptance it reverses. Nothing is revalidated here: the form
 * refreshes its route after the action settles (the player-links pattern, AFLDB-ISSUE-308).
 */

export type DiscrepancyActionState = {
  error?: string;
  message?: string;
  warning?: string;
};

const ACTIVITY_AUDIT_WARNING =
  'The acceptance was recorded, but its administrative activity audit failed. '
  + 'Do not submit it again; ask an administrator to reconcile the audit log.';

export async function acceptBacklogDiscrepancyAction(
  _prev: DiscrepancyActionState,
  formData: FormData,
): Promise<DiscrepancyActionState> {
  const admin = await requireCapability('data.playerLinks');

  const issueId = String(formData.get('issueId') ?? '');
  const gamesRaw = String(formData.get('reportedGames') ?? '');
  const reportedGames = /^\d{1,6}$/.test(gamesRaw) ? Number(gamesRaw) : NaN;
  if (!isIssueId(issueId) || !Number.isInteger(reportedGames)) {
    return { error: 'The form is incomplete. Reload the page and try again. Nothing was changed.' };
  }
  const reason = validateAcceptanceReason(formData.get('reason'));
  if (!reason.ok) return { error: reason.error };

  const result = await acceptBacklogDiscrepancy({
    issueId, expectedReportedGames: reportedGames, reason: reason.reason, adminUserId: admin.id,
  });
  if (!result.ok) return { error: result.error };

  let warning: string | undefined;
  try {
    await audit('data_issue.accepted', {
      issueType: 'unlinked_player_with_games', issueId, reportedGames, resolution: result.resolution,
      adjudicationId: result.adjudicationId, subjectKey: result.subjectKey, workflow: 'AFLDB-ISSUE-419',
    }, { userId: admin.id, label: admin.email });
  } catch (error) {
    console.error('Failed to log administrative audit for a data-issue acceptance', error);
    warning = ACTIVITY_AUDIT_WARNING;
  }
  return {
    message: `Accepted issue ${issueId}. It stands while the source reports ${reportedGames} game(s); a change reopens it.`,
    warning,
  };
}

export async function acceptBirthDateDiscrepancyAction(
  _prev: DiscrepancyActionState,
  formData: FormData,
): Promise<DiscrepancyActionState> {
  const admin = await requireCapability('data.dataEditor');

  const issueId = String(formData.get('issueId') ?? '');
  const evidenceToken = String(formData.get('evidenceToken') ?? '');
  if (!isIssueId(issueId) || !/^[0-9a-f]{32}$/.test(evidenceToken)) {
    return { error: 'The form is incomplete. Reload the page and try again. Nothing was changed.' };
  }
  const reason = validateAcceptanceReason(formData.get('reason'));
  if (!reason.ok) return { error: reason.error };

  const result = await acceptBirthDateDiscrepancy({
    issueId, evidenceToken, reason: reason.reason, adminUserId: admin.id,
  });
  if (!result.ok) return { error: result.error };

  let warning: string | undefined;
  try {
    await audit('data_issue.accepted', {
      issueType: 'dob_conflict', issueId, resolution: result.resolution, dataEditId: result.dataEditId ?? null,
      adjudicationId: result.adjudicationId, subjectKey: result.subjectKey, workflow: 'AFLDB-ISSUE-419',
    }, { userId: admin.id, label: admin.email });
  } catch (error) {
    console.error('Failed to log administrative audit for a data-issue acceptance', error);
    warning = ACTIVITY_AUDIT_WARNING;
  }
  return {
    message: `Accepted issue ${issueId}. The stored date is kept; the assertions shown are adjudicated.`,
    warning,
  };
}

const REOPEN_AUDIT_WARNING =
  'The reopen was recorded, but its administrative activity audit failed. '
  + 'Do not submit it again; ask an administrator to reconcile the audit log.';

/**
 * Reopen a standing acceptance (AFLDB-ISSUE-419 Q2, audited reversal). The form names the issue kind; the capability is
 * the one the acceptance needed. The ledger keeps the acceptance and records the reopen beside it; the resolved row is
 * kept and a new open row carries the same evidence.
 */
export async function reopenDiscrepancyAction(
  _prev: DiscrepancyActionState,
  formData: FormData,
): Promise<DiscrepancyActionState> {
  const kind = String(formData.get('kind') ?? '');
  if (kind !== 'backlog' && kind !== 'dob') {
    return { error: 'The form is incomplete. Reload the page and try again. Nothing was changed.' };
  }
  const admin = await requireCapability(kind === 'backlog' ? 'data.playerLinks' : 'data.dataEditor');

  const issueId = String(formData.get('issueId') ?? '');
  if (!isIssueId(issueId)) return { error: 'The form is incomplete. Reload the page and try again. Nothing was changed.' };
  const reason = validateAcceptanceReason(formData.get('reason'));
  if (!reason.ok) return { error: reason.error };

  const issueType = kind === 'backlog' ? BACKLOG_ISSUE_TYPE : DOB_ISSUE_TYPE;
  const result = await reopenDiscrepancy({ issueType, issueId, reason: reason.reason, adminUserId: admin.id });
  if (!result.ok) return { error: result.error };

  let warning: string | undefined;
  try {
    await audit('data_issue.reopened', {
      issueType, issueId, openIssueId: result.openIssueId, adjudicationId: result.adjudicationId,
      subjectKey: result.subjectKey, dataEditId: result.dataEditId ?? null, reason: reason.reason, workflow: 'AFLDB-ISSUE-419',
    }, { userId: admin.id, label: admin.email });
  } catch (error) {
    console.error('Failed to log administrative audit for a data-issue reopen', error);
    warning = REOPEN_AUDIT_WARNING;
  }
  return {
    message: `Reopened: issue ${result.openIssueId} is open again with the same evidence; the acceptance on issue ${issueId} is kept in the history.`,
    warning,
  };
}
