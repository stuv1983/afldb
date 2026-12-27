// tools-ops | Read-only identity probe of one isolated test database for the integration suite runner
/**
 * Run by tools/dev/integration-suites.ts inside `isolated-pg run <db> --`, which has already proven the cluster, the marker
 * and the name. It reads what the database HOLDS and exits 1 unless that is exactly `--expect <data class>`: a seeded base
 * is not accepted for tier P, and a tier P overlay is not accepted as the basic-data base.
 */
import postgres from 'postgres';

import { classifyDatabase, PROBE_PREFIX } from './integration-suites-core';
import {
  classifySeedTier, SEED_COUNTS_SQL, TIER_P_SIGNAL_SQL, type SeedCounts, type TierPSignal,
} from './test-preflight-core';

async function main(argv: string[]): Promise<number> {
  const expected = argv[0] === '--expect' ? argv[1] : undefined;
  const dsn = process.env.AFLDB_TEST_DATABASE_URL;
  if (!expected || !dsn || process.env.AFLDB_V2_ISOLATED_PG !== '1') {
    console.error('usage: isolated-pg run <db> -- node --import tsx tools/dev/integration-suites-probe.ts --expect <data class>');
    return 2;
  }
  const sql = postgres(dsn, { max: 1, connect_timeout: 5, onnotice: () => {} });
  try {
    await sql.unsafe('SET default_transaction_read_only = on');
    const [who] = await sql`SELECT datname AS database, oid::text AS oid FROM pg_database WHERE datname = current_database()`;
    const [counts] = await sql.unsafe<SeedCounts[]>(SEED_COUNTS_SQL);
    const [signal] = classifySeedTier(counts) === 'seeded' ? await sql.unsafe<TierPSignal[]>(TIER_P_SIGNAL_SQL) : [];
    const data = classifyDatabase(counts, signal ?? null);
    console.log(PROBE_PREFIX + JSON.stringify({ database: who.database, oid: who.oid, data, expected, counts, signal: signal ?? null }));
    return data === expected ? 0 : 1;
  } finally {
    await sql.end({ timeout: 5 });
  }
}

main(process.argv.slice(2)).then((code) => { process.exitCode = code; }, (error: unknown) => {
  console.error(`integration-suites-probe failed: ${(error as { code?: string }).code ?? 'error'}`);
  process.exitCode = 2;
});
