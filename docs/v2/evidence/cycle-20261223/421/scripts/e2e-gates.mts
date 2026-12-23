// Stream P (ISSUE-421 review RP MED-2/MED-3 E2E): run the promotion checker's two new gates, read-only, against one
// isolated database. The checker's CLI refuses isolated names (assertDatabaseForPhase), so the exported gate functions
// are called directly over the same read-only session setup. Run under `isolated-pg.ts run <db>`, cwd the checkout.
// Prints one JSON line: {db, replay: {verdict, pending, lines}, unledgered: {verdict, count, lines}}. No DSN printed.
import postgres from 'postgres';

const SRC = '/mnt/ssd/afldb-cycle-20261223/P/src';
const pc = await import(`${SRC}/tools/db/promotion-check.ts`);

const sql = postgres(process.env.AFLDB_OWNER_DATABASE_URL!, { max: 1, onnotice: () => {} });
try {
  await sql.unsafe(pc.READ_ONLY_SQL);
  const [{ db }] = await sql<{ db: string }[]>`SELECT current_database() AS db`;
  if (!/^afldb_v2_[a-z0-9_]*p421[a-z0-9_]*_test$/.test(db)) throw new Error(`refusing: ${db} is not a P421 disposable database`);
  const q = (text: string, params?: unknown[]) => sql.unsafe(text, (params ?? []) as never[]) as unknown as Promise<Record<string, unknown>[]>;
  const present = (await q(`SELECT c.relname AS name FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
                             WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p')`)).map((r) => String(r.name));
  const silent = console.log;
  console.log = () => {};
  const r1 = new pc.Report();
  const pending = await pc.gateAdjudicationReplay(q, present, db, true, r1);
  const r2 = new pc.Report();
  const count = await pc.gateUnledgeredResolutions(q, present, undefined, r2);
  console.log = silent;
  console.log(JSON.stringify({
    db,
    replay: { verdict: r1.results[0].verdict, pending, lines: r1.results[0].lines.slice(0, 12) },
    unledgered: { verdict: r2.results[0].verdict, count, lines: r2.results[0].lines.slice(0, 12) },
  }));
} finally {
  await sql.end({ timeout: 5 });
}
