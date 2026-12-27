/** AFLDB-ISSUE-440 X4: refresh statistics, then plan the round-vote backfill, on one role's connection. `backfill-plan.ts <import|owner> <seasons|all>` */
import { performance } from 'node:perf_hooks';

import { postgresExecutor } from '@afldb/db';
import postgres from 'postgres';

import { planRoundVoteMatchBackfill, refreshBackfillStatistics } from '@/db/queries/brownlow-round-vote-match-backfill';

async function main(): Promise<void> {
  const [role, seasons] = process.argv.slice(2);
  const notices: string[] = [];
  const sql = postgres(role === 'owner' ? process.env.AFLDB_TEST_DATABASE_URL! : process.env.AFLDB_IMPORT_DATABASE_URL!,
    { max: 1, connection: { statement_timeout: 300_000 }, onnotice: (n) => { notices.push(`${n.code} ${n.message}`); } });
  const ex = postgresExecutor(sql);
  let result: Record<string, unknown> = {};
  const refresh = performance.now(); await refreshBackfillStatistics(ex); const refreshMs = Math.round(performance.now() - refresh);
  const t = performance.now();
  try {
    const plan = await planRoundVoteMatchBackfill(ex, { seasons: seasons === 'all' ? undefined : seasons.split(',').map(Number) });
    result = { nullRows: plan.nullRows, repairable: plan.repairable, digest: plan.digest.slice(0, 12) };
  } catch (e) { result = { error: String((e as { code?: string }).code ?? (e as Error).message).slice(0, 200) }; }
  console.log(`X4RESULT ${JSON.stringify({ role, seasons, refreshMs, planMs: Math.round(performance.now() - t), ...result, notices })}`);
  await sql.end({ timeout: 2 });
}
main().then(() => process.exit(0), (e) => { console.error(e); process.exit(1); });
