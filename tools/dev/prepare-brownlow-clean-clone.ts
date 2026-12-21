// tools-ops | Reset derived match_id on a Brownlow clean clone
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
/**
 * AFLDB-ISSUE-412 round 2, S9b. Prepares the dedicated Brownlow policy clone (`afldb_v2_brownlow_policy_final_test`,
 * a CREATE DATABASE ... TEMPLATE copy of the clean seeded base) for tests/integration/v2-brownlow-production-correction
 * .test.ts, whose backfill cases (2 and 8) start from the state this suite calls "pre-correction": the 1984-2025
 * `brownlow_round_votes` rows carrying `match_id` NULL.
 *
 *   isolated-pg run afldb_v2_brownlow_policy_final_test -- node --import tsx tools/dev/prepare-brownlow-clean-clone.ts
 *
 * WHY THIS IS NOT SYNTHETIC DATA. Nothing is invented. Every row is the authentic row of the clean base; only the
 * DERIVED column `match_id` is cleared. `match_id` is not a recorded fact of the vote source: it is the product of the
 * deterministic rule of migration 094 section 27.5 (src/db/queries/brownlow-round-vote-match-backfill.ts,
 * `BACKFILL_RULE`: the one home-and-away match of that season and round that holds a player_match_stats row for the
 * player). That classifier, which the tests then run, reproduces the current mapping for all 9,522 2025 rows (measured
 * on the clean base, BROWNLOW-S9-DISPOSITION.md), so resetting the column and letting the production backfill refill it
 * is the same reset the production correction was designed for (the production archive rows were loaded unmapped). The
 * historical pins the suite asserts (9,522 rows, 621 positive, 8,901 zero, 207 sets) are properties of the vote values
 * themselves, which this script never reads or changes.
 *
 * WHAT IT REFUSES. It refuses unless every one of these holds, before it writes anything: AFLDB_V2_ISOLATED_PG=1 (the
 * marked isolated launcher), the DSN's database AND the connected `current_database()` are exactly the dedicated name,
 * the DSN and server pass the same isolated-target checks tests/integration/guard.ts applies (loopback, isolated
 * port, marked cluster and database), and nothing else derives from the column: `brownlow_round_votes` has no
 * user-defined trigger, no materialised view depends on it, and the only foreign key on `match_id` is the one to
 * `matches`. If anything else derives from `match_id` it stops and reports, rather than resetting the column.
 *
 * WHAT IT WRITES. One transaction: `UPDATE brownlow_round_votes SET match_id = NULL WHERE season <= 2025`, then
 * ANALYZE. Rows after 2025 are not touched (there are none on the clean base). Prints counts only. The DSN is read
 * from the environment (`AFLDB_TEST_DATABASE_URL`, set by `isolated-pg run`) and is never printed or put on a command line.
 */
import postgres from 'postgres';

import { ISOLATED_SERVER_FACTS_SQL, checkIsolatedTestDsn, checkIsolatedTestServer } from '@afldb/domain';

export const DEDICATED_DATABASE = 'afldb_v2_brownlow_policy_final_test';
export const LAST_RESET_SEASON = 2025;

export interface PrepareCounts {
  readonly rowsInScope: number;
  readonly mappedBefore: number;
  readonly reset: number;
  readonly nullAfter: number;
  readonly outOfScopeRows: number;
  readonly outOfScopeChanged: number;
}

/** Everything that must hold before the reset; any failure throws a sentence containing no DSN. */
export async function assertResettable(sql: postgres.Sql): Promise<void> {
  const [db] = await sql`SELECT current_database() AS name`;
  if (db.name !== DEDICATED_DATABASE) throw new Error(`refused: connected database is not ${DEDICATED_DATABASE}`);
  const triggers = await sql`SELECT tgname FROM pg_trigger
    WHERE tgrelid = 'brownlow_round_votes'::regclass AND NOT tgisinternal`;
  if (triggers.length) throw new Error(`stopped: brownlow_round_votes has ${triggers.length} user trigger(s); something may derive from match_id`);
  const matviews = await sql`SELECT DISTINCT c.relname FROM pg_depend d
    JOIN pg_rewrite r ON r.oid = d.objid JOIN pg_class c ON c.oid = r.ev_class
    WHERE d.refobjid = 'brownlow_round_votes'::regclass AND c.relkind = 'm'`;
  if (matviews.length) throw new Error(`stopped: ${matviews.length} materialised view(s) depend on brownlow_round_votes`);
  const fks = await sql`SELECT confrelid::regclass::text AS referenced FROM pg_constraint
    WHERE conrelid = 'brownlow_round_votes'::regclass AND contype = 'f'
      AND (SELECT attnum FROM pg_attribute WHERE attrelid = conrelid AND attname = 'match_id') = ANY (conkey)`;
  if (fks.length !== 1 || fks[0].referenced !== 'matches') throw new Error('stopped: match_id is not governed by exactly the matches foreign key');
  const referencing = await sql`SELECT count(*)::int AS n FROM pg_constraint
    WHERE confrelid = 'brownlow_round_votes'::regclass AND contype = 'f'`;
  if (referencing[0].n !== 0) throw new Error('stopped: another table references brownlow_round_votes');
}

/** The reset itself: one transaction, derived column only, out-of-scope rows proven untouched. */
export async function resetMatchIds(sql: postgres.Sql): Promise<PrepareCounts> {
  const counts = await sql.begin(async (tx) => {
    await tx`SET LOCAL lock_timeout = '30s'`;
    await tx`LOCK TABLE brownlow_round_votes IN SHARE ROW EXCLUSIVE MODE`;
    const [before] = await tx`SELECT count(*) FILTER (WHERE season <= ${LAST_RESET_SEASON})::int AS "rowsInScope",
      count(*) FILTER (WHERE season <= ${LAST_RESET_SEASON} AND match_id IS NOT NULL)::int AS "mappedBefore",
      count(*) FILTER (WHERE season > ${LAST_RESET_SEASON})::int AS "outOfScopeRows",
      md5(coalesce(string_agg(r::text, '|' ORDER BY r.id) FILTER (WHERE season > ${LAST_RESET_SEASON}), '')) AS "outHash"
      FROM brownlow_round_votes r`;
    const reset = await tx`UPDATE brownlow_round_votes SET match_id = NULL
      WHERE season <= ${LAST_RESET_SEASON} AND match_id IS NOT NULL`;
    const [after] = await tx`SELECT count(*) FILTER (WHERE season <= ${LAST_RESET_SEASON} AND match_id IS NULL)::int AS "nullAfter",
      md5(coalesce(string_agg(r::text, '|' ORDER BY r.id) FILTER (WHERE season > ${LAST_RESET_SEASON}), '')) AS "outHash"
      FROM brownlow_round_votes r`;
    if (after.nullAfter !== before.rowsInScope) throw new Error('postcondition failed: not every in-scope row has a NULL match_id');
    if (after.outHash !== before.outHash) throw new Error('postcondition failed: a row after the reset seasons changed');
    return {
      rowsInScope: before.rowsInScope as number, mappedBefore: before.mappedBefore as number, reset: reset.count,
      nullAfter: after.nullAfter as number, outOfScopeRows: before.outOfScopeRows as number,
      outOfScopeChanged: after.outHash === before.outHash ? 0 : 1,
    } satisfies PrepareCounts;
  });
  await sql`ANALYZE brownlow_round_votes`;
  return counts;
}

async function main(): Promise<void> {
  if (process.env.AFLDB_V2_ISOLATED_PG !== '1') throw new Error('refused: run under `isolated-pg run` (AFLDB_V2_ISOLATED_PG=1)');
  const dsn = process.env.AFLDB_TEST_DATABASE_URL;
  if (!dsn) throw new Error('refused: AFLDB_TEST_DATABASE_URL is not set (run under isolated-pg run)');
  const database = new URL(dsn).pathname.replace(/^\//, '');
  if (database !== DEDICATED_DATABASE) throw new Error(`refused: the DSN names a database other than ${DEDICATED_DATABASE}`);
  const findings = checkIsolatedTestDsn(dsn, Number(process.env.AFLDB_V2_ISOLATED_PORT));
  const sql = postgres(dsn, { connect_timeout: 5, max: 1, onnotice: () => {} });
  try {
    if (!findings.length) {
      const [row] = await sql.unsafe(ISOLATED_SERVER_FACTS_SQL);
      findings.push(...checkIsolatedTestServer(database, {
        clusterName: row?.cluster_name ?? null, databaseComment: row?.database_comment ?? null, currentDatabase: row?.current_database ?? null,
      }));
    }
    if (findings.length) throw new Error(`refused: isolated target checks failed (${findings.map((f) => f.check).join(', ')})`);
    await assertResettable(sql);
    const c = await resetMatchIds(sql);
    console.log(`prepare-brownlow-clean-clone: ${DEDICATED_DATABASE}: rows<=${LAST_RESET_SEASON}=${c.rowsInScope} mappedBefore=${c.mappedBefore} reset=${c.reset} nullAfter=${c.nullAfter} rows>${LAST_RESET_SEASON}=${c.outOfScopeRows} changed=${c.outOfScopeChanged}`);
  } finally {
    await sql.end({ timeout: 5 });
  }
}

if (process.argv[1] && /prepare-brownlow-clean-clone\.[cm]?[jt]s$/.test(process.argv[1])) {
  main().catch((error: unknown) => {
    console.error(`prepare-brownlow-clean-clone: ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 1;
  });
}
