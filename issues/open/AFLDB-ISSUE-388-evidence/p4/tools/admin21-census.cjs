// deploy | ISSUE-388 P4 read-only census of temporary DEV admin id 21
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
'use strict';
// ISSUE-388 P4 (copied 11 Dec 2026 from p3/tools/admin21-census.cjs, itself from the P2 tool; P2 12.6 items 1 and 3 apply to every E8
// use; the P2 evidence copy is p2/tools/admin21-census.cjs and is identical in behaviour): read-only census of the temporary DEV admin
// auth_users.id 21 by id (no address needed). Asserts afldb_dev and that the account is the throwaway example.invalid address.
// Operates on id 21 only; never creates an account.
// Auth role (AFLDB_AUTH_DATABASE_URL), as admin-sessions.cjs. Prints counts and state only; never the address, a secret or a DSN.
// Usage: node admin21-census.cjs <workspace-repo> [--expect <label>]
//   --expect after-reactivation   pass when the account is enabled and has 0 active sessions
//   --expect after-revoke         pass when it has 0 active and 0 not-revoked sessions (audit counts are in the output)
//   --expect after-deactivation   pass when the account is disabled and has 0 active sessions
//   any other label               printed only (no verdict)
// Exit 0 on success (and on a passing verdict), 1 on a refusal, an error or a failing verdict. It never writes.
const fs = require('node:fs');
const path = require('node:path');
const { createRequire } = require('node:module');

const repo = process.argv[2];
const ei = process.argv.indexOf('--expect');
const EXPECT = ei > 0 ? process.argv[ei + 1] : null;
const ID = 21;
const postgres = createRequire(path.join(repo, 'package.json'))('postgres');

function readEnv(file) {
  const env = {};
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    const t = line.trim();
    if (!t || t.startsWith('#') || !t.includes('=')) continue;
    const i = t.indexOf('=');
    let v = t.slice(i + 1).trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
    env[t.slice(0, i).trim()] = v;
  }
  return env;
}

function verdict(label, disabled, s) {
  if (label === 'after-reactivation') return { expect: label, pass: !disabled && s.active === 0 };
  if (label === 'after-revoke') return { expect: label, pass: s.active === 0 && s.not_revoked === 0 };
  if (label === 'after-deactivation') return { expect: label, pass: disabled && s.active === 0 };
  return null;
}

async function main() {
  const env = readEnv(path.join(repo, '.env'));
  const sql = postgres(env.AFLDB_AUTH_DATABASE_URL, { max: 1, onnotice: () => {} });
  try {
    await sql`SET default_transaction_read_only = on`;
    const [{ db }] = await sql`SELECT current_database() AS db`;
    if (db !== 'afldb_dev') throw new Error(`refuse: database is ${db}`);
    const [u] = await sql`SELECT id, role, email LIKE '%@example.invalid' AS throwaway, disabled_at FROM auth_users WHERE id = ${ID}`;
    if (!u) throw new Error('refuse: no auth_users row 21');
    if (!u.throwaway) throw new Error('refuse: id 21 is not the throwaway example.invalid account');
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
    const disabled = u.disabled_at !== null;
    const v = EXPECT ? verdict(EXPECT, disabled, s) : null;
    console.log(JSON.stringify({
      at: new Date().toISOString(), database: db,
      user: { id: u.id, role: u.role, disabled, disabledAt: u.disabled_at },
      sessions: s, audit, otherActiveSuperAdmins: supers[0].n, verdict: v,
    }, null, 2));
    if (v && !v.pass) process.exitCode = 1;
  } finally {
    await sql.end({ timeout: 5 });
  }
}
main().catch((e) => { console.error('FAILED', e && e.message); process.exit(1); });
