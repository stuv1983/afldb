import postgres from 'postgres';

import { E2E_SEED_SETTINGS } from './fixtures';
import { seededTargetName, verifySeededServer } from './target';

/**
 * The E2E seed: `npm run e2e:seed`, under `tools/v2/isolated-pg.ts run <copy-of-seeded-base> --`.
 *
 * Applies what the seeded lane needs that a rebuilt base does not carry (E2E_SEED_SETTINGS in fixtures.ts) to a
 * DISPOSABLE copy, before the build and the server start (a running server may already hold the old setting).
 * Idempotent. Before any write it proves the target is an isolated disposable copy, both halves (target.ts, the
 * tests/integration/guard.ts standard): run under tools/v2/isolated-pg.ts, an `afldb_v2_*_test` database on loopback
 * at the isolated port, not the seeded base itself, and a server reporting the isolated cluster name, the marker
 * comment and that database. It never touches players, matches or any other data; global-setup.ts refuses to run
 * the seeded lane until the seed is present.
 */
async function main(): Promise<void> {
  const purpose = 'The E2E seed (a writer)';
  const name = seededTargetName(process.env, purpose);
  const sql = postgres(process.env.AFLDB_TEST_DATABASE_URL!, { max: 1, onnotice: () => {} });
  try {
    await verifySeededServer(sql, name, purpose);
    await sql.begin(async (tx) => {
      for (const [key, value] of Object.entries(E2E_SEED_SETTINGS)) {
        // The same binding as the admin writer (src/app/admin/settings/actions.ts), so the stored row has the form a
        // setting saved through /admin/settings has (AFLDB-ISSUE-393 double encoding; fromStore decodes both).
        // No admin exists in a seeded base, so updated_by is NULL.
        await tx`
          INSERT INTO site_settings (key, value, updated_by)
          VALUES (${key}, ${JSON.stringify(value)}::jsonb, NULL)
          ON CONFLICT (key) DO UPDATE
            SET value = EXCLUDED.value, updated_by = EXCLUDED.updated_by, updated_at = now()`;
        console.log(`[e2e:seed] ${name}: ${key} = ${JSON.stringify(value)}`);
      }
    });
  } finally {
    await sql.end({ timeout: 5 });
  }
}

main().catch((error: unknown) => {
  console.error(`[e2e:seed] ${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
});
