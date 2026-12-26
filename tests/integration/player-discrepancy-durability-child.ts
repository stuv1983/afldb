/**
 * The administrator's process for player-discrepancy-durability.test.ts: one decision through the real mutation, then
 * the real activity row, in the order the Server Actions run them. The test kills it (SIGKILL) at a chosen point.
 * Spawned with `--import tsx`; the job is one JSON argument and holds no credential.
 */
import { createRequire } from 'node:module';
import { join } from 'node:path';

export type ChildJob = {
  op: 'accept' | 'reopen' | 'activity' | 'activity-in-transaction';
  kind: 'dob' | 'backlog';
  issueId: string;
  evidenceToken: string;
  reportedGames: number;
  reason: string;
  actor: { userId: number; label: string };
  /** Run the activity INSERT once first, so that its statement is already prepared on the pooled connection. */
  warm: boolean;
};

// As Next's router server does. postgres.js 3.4.9 needs it: when the server closes the connection in the middle of a
// transaction, the driver still writes its ROLLBACK, to a socket that is gone, and throws outside every promise.
process.on('uncaughtException', (error) => { console.error('uncaughtException:', error); });

async function main(): Promise<void> {
  // `server-only` refuses to load outside the react-server build; vitest.config.mts replaces it for the same reason.
  const require = createRequire(join(process.cwd(), 'package.json'));
  const marker = require.resolve('server-only');
  require.cache[marker] = { id: marker, filename: marker, loaded: true, exports: {} } as unknown as NodeJS.Module;
  const { authSql } = await import('@/db/authClient');
  const { acceptBacklogDiscrepancy, acceptBirthDateDiscrepancy, reopenDiscrepancy } = await import('@/db/queries/player-discrepancies');
  const { audit, auditInTransaction } = await import('@/lib/auth/session');

  const job = JSON.parse(process.argv[2]) as ChildJob;
  const action = job.op === 'reopen' ? 'data_issue.reopened' : 'data_issue.accepted';
  // Same statement and parameter types as the decision's own row, so the driver reuses the prepared statement.
  if (job.warm) await audit('i419.durability.warm', { issueId: job.issueId }, job.actor);
  else await authSql`SELECT 1`;
  // The test takes its lock only now, so that the warm-up above is over and the wait is that of the statement under test.
  const go = new Promise((resolve) => { process.stdin.once('data', resolve); });
  console.log('READY');
  await go;
  process.stdin.destroy();

  if (job.op === 'activity') await audit(action, { issueId: job.issueId }, job.actor);
  else if (job.op === 'activity-in-transaction') {
    await authSql.begin((tx) => auditInTransaction(tx, action, { issueId: job.issueId }, job.actor));
  } else {
    const input = { issueId: job.issueId, reason: job.reason, adminUserId: job.actor.userId };
    let result;
    if (job.op === 'reopen') {
      result = await reopenDiscrepancy({ ...input, issueType: job.kind === 'dob' ? 'dob_conflict' : 'unlinked_player_with_games' });
    } else if (job.kind === 'dob') result = await acceptBirthDateDiscrepancy({ ...input, evidenceToken: job.evidenceToken });
    else result = await acceptBacklogDiscrepancy({ ...input, expectedReportedGames: job.reportedGames });
    if (result.ok) await audit(action, { issueId: job.issueId }, job.actor);
    console.log(JSON.stringify(result));
  }
  await authSql.end({ timeout: 5 });
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
