// deploy | read-only census of temporary DEV admin id 21
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
'use strict';
// Shared-fixes run (adapted from the ISSUE-388 P6 admin21-census.cjs; the --baseline / reset verdicts are dropped). Read-only census of the temporary DEV admin
// auth_users.id 21 by id. Asserts afldb_dev and that the account is the throwaway example.invalid address. Auth role (AFLDB_AUTH_DATABASE_URL) from the
// workspace .env, never printed; the session is set read-only and every statement is a SELECT. Prints counts and state only: never the address, a secret or a DSN.
// Usage: node admin21-census.cjs <workspace-repo> [--expect after-deactivation]   (pass: disabled and 0 active sessions)
const path = require('node:path');
const { createRequire } = require('node:module');
const { readEnv } = require('./lib-telemetry.cjs');

const repo = process.argv[2];
const flag = (n) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : null; };
const EXPECT = flag('--expect');
const ID = 21;
const postgres = createRequire(path.join(repo, 'package.json'))('postgres');

async function main() {
  const env = readEnv(path.join(repo, '.env'));
  const sql = postgres(env.AFLDB_AUTH_DATABASE_URL, { max: 1, onnotice: () => {} });
  try {
    await sql`SET default_transaction_read_only = on`;
    const [{ db }] = await sql`SELECT current_database() AS db`;
    if (db !== 'afldb_dev') throw new Error(`refuse: database is ${db}`);
    const [u] = await sql`SELECT id, role, email LIKE '%@example.invalid' AS throwaway, disabled_at, must_change_password FROM auth_users WHERE id = ${ID}`;
    if (!u) throw new Error('refuse: no auth_users row 21');
    if (!u.throwaway) throw new Error('refuse: id 21 is not the throwaway example.invalid account');
    const [{ n: authUsers }] = await sql`SELECT count(*)::int AS n FROM auth_users`;
    const [s] = await sql`
      SELECT count(*)::int AS total,
             count(*) FILTER (WHERE revoked_at IS NULL)::int AS not_revoked,
             count(*) FILTER (WHERE revoked_at IS NULL AND expires_at > now())::int AS active
        FROM auth_sessions WHERE user_id = ${ID}`;
    const census = {
      at: new Date().toISOString(), database: db, throwaway: u.throwaway,
      user: { id: u.id, role: u.role, disabled: u.disabled_at !== null, disabledAt: u.disabled_at, mustChangePassword: u.must_change_password },
      authUsers, sessions: s,
    };
    const verdict = EXPECT === 'after-deactivation' ? { expect: EXPECT, pass: census.user.disabled && s.active === 0 } : null;
    console.log(JSON.stringify({ ...census, verdict }));
    if (verdict && !verdict.pass) process.exitCode = 1;
  } finally {
    await sql.end({ timeout: 5 });
  }
}
main().catch((e) => { console.error('FAILED', e && e.message); process.exit(1); });
