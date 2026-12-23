import type postgres from 'postgres';

import { ISOLATED_SERVER_FACTS_SQL, checkIsolatedTestServer } from '@afldb/domain';

import { assertSeededTarget, type E2eEnv } from './lane';

/**
 * The seeded lane's isolated-target proof, both halves (tests/integration/guard.ts is the model): the DSN checks in
 * lane.ts before connecting, then, on the SAME connection the caller goes on to use, what the server says about
 * itself (cluster_name, the isolated-test marker comment, current_database()). Throws, naming the failed checks.
 */
export function seededTargetName(env: E2eEnv, purpose: string): string {
  return assertSeededTarget(env, purpose);
}

export async function verifySeededServer(sql: postgres.Sql, name: string, purpose: string): Promise<void> {
  const [facts] = await sql.unsafe<{ cluster_name: string | null; database_comment: string | null; current_database: string | null }[]>(
    ISOLATED_SERVER_FACTS_SQL,
  );
  const findings = checkIsolatedTestServer(name, {
    clusterName: facts?.cluster_name ?? null,
    databaseComment: facts?.database_comment ?? null,
    currentDatabase: facts?.current_database ?? null,
  });
  if (findings.length > 0) {
    throw new Error(`${purpose} refused: ${findings.map((f) => `${f.check} (${f.detail})`).join('; ')}.`);
  }
}
