// Stream Q (cycle 23 Dec 2026 b): the ISSUE-421 promotion gates, read-only, on one database, plus the migration 120
// facts (adapted from stream V's gates421.mts / stream P's e2e-gates.mts). The checker's CLI refuses isolated names by
// design (assertDatabaseForPhase), so the exported gate functions are called directly over the checker's own read-only
// session setup. Run under `isolated-pg.ts run <db>` (Q disposable database), or with Q_DEV=1 and the DEV owner DSN in
// AFLDB_OWNER_DATABASE_URL for shared DEV (read-only session; afldb_dev only). cwd = the checkout. One JSON line. No DSN printed.
import { createRequire } from 'node:module';

const SRC = process.env.Q_SRC ?? '/mnt/ssd/afldb-cycle-20261223b/Q/co';
const postgres = (await import(createRequire(`${SRC}/package.json`).resolve('postgres'))).default;
const pc = await import(`${SRC}/tools/db/promotion-check.ts`);
const lib = await import(`${SRC}/src/lib/data-issue-adjudication.ts`);

const sql = postgres(process.env.AFLDB_OWNER_DATABASE_URL!, { max: 1, onnotice: () => {} });
try {
  await sql.unsafe(pc.READ_ONLY_SQL);
  const [{ db, ro }] = await sql.unsafe(`SELECT current_database() AS db, current_setting('default_transaction_read_only') AS ro`) as unknown as { db: string; ro: string }[];
  const ok = process.env.Q_DEV === '1' ? db === 'afldb_dev' : /^afldb_v2_[a-z0-9_]*q(120|419)[a-z0-9_]*_test$/.test(db);
  if (!ok) throw new Error(`refusing: ${db} is not a Q database for this mode`);
  if (ro !== 'on') throw new Error('refusing: the session is not read-only');
  const q = (text: string, params?: unknown[]) => sql.unsafe(text, (params ?? []) as never[]) as unknown as Promise<Record<string, unknown>[]>;
  const present = (await q(`SELECT c.relname AS name FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
                             WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p')`)).map((r) => String(r.name));
  const ledger = await q(`SELECT count(*)::int AS n, max(name) AS last,
                                 bool_or(name LIKE '120_%') AS has120 FROM afldb_meta.schema_migrations`);
  const has = present.includes('data_issue_adjudications');
  const adj = has ? await q(`SELECT count(*)::int AS n FROM data_issue_adjudications`) : [{ n: null }];
  const triggers = await q(`SELECT tgname FROM pg_trigger WHERE tgrelid = to_regclass('public.data_issue_adjudications')
                             AND NOT tgisinternal ORDER BY 1`);
  const issues = await q(`SELECT issue_type, (resolved_at IS NOT NULL) AS resolved, count(*)::int AS n FROM data_issues
                           WHERE issue_type IN ('unlinked_player_with_games', 'dob_conflict') GROUP BY 1, 2 ORDER BY 1, 2`);
  const replayable = has ? await q(lib.REPLAYABLE_ACCEPTANCES_SQL) : null;
  const unledgered = await q(lib.UNLEDGERED_RESOLUTIONS_SQL);
  const silent = console.log;
  console.log = () => {};
  const r1 = new pc.Report();
  let pending: unknown = null;
  let replayErr: string | null = null;
  try { pending = await pc.gateAdjudicationReplay(q, present, db, true, r1); } catch (e) { replayErr = String((e as Error).message ?? e); }
  const r2 = new pc.Report();
  const count = await pc.gateUnledgeredResolutions(q, present, undefined, r2);
  console.log = silent;
  console.log(JSON.stringify({
    db, sessionReadOnly: ro, ledger: ledger[0], adjudicationRows: adj[0].n,
    adjudicationTriggers: triggers.map((t) => t.tgname), dataIssues: issues,
    replayablePrediction: replayable === null ? 'table absent' : replayable.length, unledgeredRows: unledgered.length,
    replay: r1.results[0] ? { gate: r1.results[0].gate, verdict: r1.results[0].verdict, pending, lines: r1.results[0].lines.slice(0, 12) } : { error: replayErr },
    unledgered: { gate: r2.results[0].gate, verdict: r2.results[0].verdict, count, lines: r2.results[0].lines.slice(0, 12) },
  }));
} finally {
  await sql.end({ timeout: 5 });
}
