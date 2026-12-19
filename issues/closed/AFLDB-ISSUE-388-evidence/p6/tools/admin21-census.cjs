// deploy | ISSUE-388 P5 read-only census of temporary DEV admin id 21
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
'use strict';
// ISSUE-388 P5 (adapted 12 Dec 2026 from p4/tools/admin21-census.cjs; P2 12.6 items 1 and 3 apply to every E8 use; amendment 15.9, R11-388-02):
// read-only census of the temporary DEV admin auth_users.id 21 by id (no address needed). Asserts afldb_dev and that the account is the throwaway
// example.invalid address. Operates on id 21 only; never creates an account. Auth role (AFLDB_AUTH_DATABASE_URL), as admin-sessions.cjs.
// Prints counts and state only; never the address, a secret or a DSN.
// P5 adds: user.mustChangePassword (auth_users.must_change_password, migration 040) and authUsers (the number of auth_users rows, 5 on 12 Dec 2026)
// so the reset wrapper can refuse on the wrong role or an unexpected password obligation and prove, afterwards, that nothing else moved.
// Usage: node admin21-census.cjs <workspace-repo> [--expect <label>] [--baseline <census.json>]
//   --expect after-reactivation   pass when the account is enabled and has 0 active sessions
//   --expect before-reset         pass when ALL reset guards hold: throwaway, enabled, 0 active sessions, role exactly super_admin,
//                                 must_change_password false (the wrapper additionally proves the address resolves to id 21)
//   --expect after-reset          with --baseline <the before-reset census file>: role, enabled state and the auth_users count are unchanged
//   --expect after-revoke         pass when it has 0 active and 0 not-revoked sessions (audit counts are in the output)
//   --expect after-deactivation   pass when the account is disabled and has 0 active sessions
//   any other label               printed only (no verdict)
// Exit 0 on success (and on a passing verdict), 1 on a refusal, an error or a failing verdict. It never writes.
const fs = require('node:fs');
const path = require('node:path');
const { createRequire } = require('node:module');
const { readEnv } = require('./lib-telemetry.cjs');

const repo = process.argv[2];
const flag = (n) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : null; };
const EXPECT = flag('--expect');
const BASELINE = flag('--baseline');
const ID = 21;
const postgres = createRequire(path.join(repo, 'package.json'))('postgres');

function verdict(label, c) {
  const u = c.user; const s = c.sessions;
  if (label === 'after-reactivation') return { expect: label, pass: !u.disabled && s.active === 0 };
  if (label === 'before-reset') {
    const guards = { throwaway: c.throwaway, enabled: !u.disabled, noActiveSessions: s.active === 0, roleSuperAdmin: u.role === 'super_admin', mustChangePasswordFalse: u.mustChangePassword === false };
    return { expect: label, guards, pass: Object.values(guards).every(Boolean) };
  }
  if (label === 'after-reset') {
    if (!BASELINE) throw new Error('refuse: --expect after-reset needs --baseline <the before-reset census>');
    const b = JSON.parse(fs.readFileSync(BASELINE, 'utf8'));
    const same = { role: b.user.role === u.role, enabled: b.user.disabled === u.disabled, authUsers: b.authUsers === c.authUsers };
    return { expect: label, same, pass: Object.values(same).every(Boolean) };
  }
  if (label === 'after-revoke') return { expect: label, pass: s.active === 0 && s.not_revoked === 0 };
  if (label === 'after-deactivation') return { expect: label, pass: u.disabled && s.active === 0 };
  return null;
}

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
    let audit;
    try {
      audit = await sql`SELECT action, count(*)::int AS n FROM auth_audit_log WHERE actor_user_id = ${ID} OR target_user_id = ${ID} GROUP BY action ORDER BY action`;
    } catch (e) {
      try {
        audit = await sql`SELECT action, count(*)::int AS n FROM auth_audit_log WHERE actor_user_id = ${ID} GROUP BY action ORDER BY action`;
      } catch (e2) {
        audit = `unreadable on this role (${e2.code || 'error'})`;
      }
    }
    const supers = await sql`SELECT count(*)::int AS n FROM auth_users WHERE role = 'super_admin' AND disabled_at IS NULL AND id <> ${ID}`;
    const census = {
      at: new Date().toISOString(), database: db, throwaway: u.throwaway,
      user: { id: u.id, role: u.role, disabled: u.disabled_at !== null, disabledAt: u.disabled_at, mustChangePassword: u.must_change_password },
      authUsers, sessions: s, audit, otherActiveSuperAdmins: supers[0].n,
    };
    const v = EXPECT ? verdict(EXPECT, census) : null;
    console.log(JSON.stringify({ ...census, verdict: v }, null, 2));
    if (v && !v.pass) process.exitCode = 1;
  } finally {
    await sql.end({ timeout: 5 });
  }
}
main().catch((e) => { console.error('FAILED', e && e.message); process.exit(1); });
