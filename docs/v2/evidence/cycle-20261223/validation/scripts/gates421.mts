// Stream V (cycle 23 Dec 2026): the ISSUE-421 promotion gates, read-only, on one isolated database, plus the
// migration 120 facts. The checker's CLI refuses isolated names by design (assertDatabaseForPhase: adjudications and
// pre-cutover inspect only afldb_prod / afldb_dev), so the exported gate functions are called directly over the
// checker's own read-only session setup (adapted from stream P's e2e-gates.mts). Run under `isolated-pg.ts run <db>`,
// cwd = the checkout. Prints one JSON line. No DSN printed.
import { createRequire } from 'node:module';

const SRC = '/mnt/ssd/afldb-cycle-20261223/M/V/src';
// the script lives outside the checkout: resolve the checkout's own postgres package
const postgres = (await import(createRequire(`${SRC}/package.json`).resolve('postgres'))).default;
const pc = await import(`${SRC}/tools/db/promotion-check.ts`);

const sql = postgres(process.env.AFLDB_OWNER_DATABASE_URL!, { max: 1, onnotice: () => {} });
try {
  await sql.unsafe(pc.READ_ONLY_SQL);
  const [{ db, ro }] = await sql.unsafe(`SELECT current_database() AS db, current_setting('default_transaction_read_only') AS ro`) as unknown as { db: string; ro: string }[];
  if (!/^afldb_v2_[a-z0-9_]*vc23[a-z0-9_]*_test$/.test(db)) throw new Error(`refusing: ${db} is not a V disposable database`);
  const q = (text: string, params?: unknown[]) => sql.unsafe(text, (params ?? []) as never[]) as unknown as Promise<Record<string, unknown>[]>;
  const present = (await q(`SELECT c.relname AS name FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
                             WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p')`)).map((r) => String(r.name));
  const ledger = await q(`SELECT count(*)::int AS n, max(name) AS last,
                                 bool_or(name LIKE '120_%') AS has120 FROM afldb_meta.schema_migrations`);
  const adj = present.includes('data_issue_adjudications')
    ? await q(`SELECT count(*)::int AS n FROM data_issue_adjudications`) : [{ n: null }];
  const triggers = await q(`SELECT tgname FROM pg_trigger WHERE tgrelid = to_regclass('public.data_issue_adjudications')
                             AND NOT tgisinternal ORDER BY 1`);
  const issues = await q(`SELECT issue_type, (resolved_at IS NOT NULL) AS resolved, count(*)::int AS n FROM data_issues
                           WHERE issue_type IN ('unlinked_player_with_games', 'dob_conflict') GROUP BY 1, 2 ORDER BY 1, 2`);
  const silent = console.log;
  console.log = () => {};
  const r1 = new pc.Report();
  const pending = await pc.gateAdjudicationReplay(q, present, db, true, r1);
  const r2 = new pc.Report();
  const count = await pc.gateUnledgeredResolutions(q, present, undefined, r2);
  console.log = silent;
  console.log(JSON.stringify({
    db, sessionReadOnly: ro, ledger: ledger[0], adjudicationRows: adj[0].n,
    adjudicationTriggers: triggers.map((t) => t.tgname), dataIssues: issues,
    replay: { gate: r1.results[0].gate, verdict: r1.results[0].verdict, pending, lines: r1.results[0].lines.slice(0, 12) },
    unledgered: { gate: r2.results[0].gate, verdict: r2.results[0].verdict, count, lines: r2.results[0].lines.slice(0, 12) },
  }));
} finally {
  await sql.end({ timeout: 5 });
}
