// AFLDB-ISSUE-411 Stream D, review RD M-1: turn two already-seeded synthetic round-4 rows (seed.mjs, g=6 and g=7)
// into PROVIDER cancellations carrying the AFL API writer's own reason strings, so the screenshots show what a
// provider cancellation looks like publicly. Disposable private database only.
// Run as (cwd = the checkout): IR run <db> -- node --import tsx <this file> (.mts: top-level await needs ESM)
import postgres from 'postgres';

import { transitionReason } from '@/lib/acquisition/afl-api-fixture-writer';

const SEASON = 2027;
const sql = postgres(process.env.AFLDB_TEST_DATABASE_URL!, { max: 1, onnotice: () => {} });
const db = (await sql<{ d: string }[]>`SELECT current_database() AS d`)[0].d;
if (!db.endsWith('_test')) throw new Error(`refusing: ${db} is not a disposable _test database`);

const cancelled = transitionReason({
  kind: 'cancelled', providerId: 'CD_M20270140406', providerStatus: 'CANCELLED', season: SEASON, homeClubHist: 'x', awayClubHist: 'y',
})!;
const abandoned = transitionReason({
  kind: 'abandoned', providerId: 'CD_M20270140407', providerStatus: 'ABANDONED', season: SEASON, homeClubHist: 'x', awayClubHist: 'y',
})!;

await sql.begin(async (tx) => {
  const [{ id: aflApi }] = await tx<{ id: number }[]>`SELECT id::int AS id FROM sources WHERE key = 'afl_api'`;
  // Rounds 1-3 are rows 1-27, so round 4's g=6 and g=7 are rows 34 and 35 (seed.mjs insertion order).
  for (const [record, reason] of [['issue411-synthetic-34', cancelled], ['issue411-synthetic-35', abandoned]] as const) {
    const updated = await tx`
      UPDATE fixtures SET source_id = ${aflApi}, status = 'cancelled', status_reason = ${reason}
       WHERE season = ${SEASON} AND round_code = '4' AND source_record_id = ${record}
      RETURNING fixture_key`;
    if (updated.length !== 1) throw new Error(`expected one round-4 row for ${record}, got ${updated.length}`);
  }
  console.log(`provider cancellations seeded into ${db}: ${JSON.stringify([cancelled, abandoned])}`);
});
await sql.end();
