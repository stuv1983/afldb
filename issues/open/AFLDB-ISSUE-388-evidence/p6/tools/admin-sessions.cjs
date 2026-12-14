// deploy | ISSUE-388 P5 census and session revocation of admin id 21
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
'use strict';
// ISSUE-388 P5 (copied 12 Dec 2026 from p4/tools/admin-sessions.cjs (identical behaviour), itself from the P2 tool; P2 12.6 applies to every E8 use): census
// of the throwaway admin by address file, and (with --revoke) revocation of ALL its sessions through the same statement
// tools/admin/create-admin.ts uses (`UPDATE auth_sessions SET revoked_at = now() ... AND revoked_at IS NULL`), on the application's
// auth role (AFLDB_AUTH_DATABASE_URL), in one transaction bound to afldb_dev and to the id given by --expect-id. Sessions only: the
// account, its session rows and its auth_audit_log rows are kept; the owner deactivates the account afterwards. Never creates an
// account and never touches another id.
// Usage: node admin-sessions.cjs <workspace-repo> <email-file> [--expect-id <n>] [--revoke]
//   --expect-id 21  refuse (exit 1, nothing written) unless the address resolves to that auth_users.id and the account exists
//   --revoke        requires --expect-id; revokes every live session of that account only
// Prints counts only; never a secret, an address or a DSN.
const fs = require('node:fs');
const path = require('node:path');
const { createRequire } = require('node:module');

const repo = process.argv[2];
const email = fs.readFileSync(process.argv[3], 'utf8').trim();
const REVOKE = process.argv.includes('--revoke');
const ei = process.argv.indexOf('--expect-id');
const EXPECT_ID = ei > 0 ? Number(process.argv[ei + 1]) : null;
if (!email.endsWith('@example.invalid')) throw new Error('refuse: not the throwaway address');
if (REVOKE && !Number.isInteger(EXPECT_ID)) throw new Error('refuse: --revoke needs --expect-id <n>');
const req = createRequire(path.join(repo, 'package.json'));
const postgres = req('postgres');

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

async function census(sql) {
  const [u] = await sql`SELECT id, role, created_at, disabled_at FROM auth_users WHERE email = ${email}`;
  if (!u) return { user: null };
  const [s] = await sql`
    SELECT count(*)::int AS total,
           count(*) FILTER (WHERE revoked_at IS NULL)::int AS not_revoked,
           count(*) FILTER (WHERE revoked_at IS NULL AND expires_at > now())::int AS active
      FROM auth_sessions WHERE user_id = ${u.id}`;
  let audit = null;
  try {
    audit = await sql`SELECT action, count(*)::int AS n FROM auth_audit_log WHERE actor_user_id = ${u.id} GROUP BY action ORDER BY action`;
  } catch (e) {
    audit = `unreadable on this role (${e.code || 'error'})`;
  }
  return { user: { id: u.id, role: u.role, createdAt: u.created_at, disabled: u.disabled_at !== null }, sessions: s, audit };
}

async function main() {
  const env = readEnv(path.join(repo, '.env'));
  const sql = postgres(env.AFLDB_AUTH_DATABASE_URL, { max: 1, onnotice: () => {} });
  try {
    const [{ db }] = await sql`SELECT current_database() AS db`;
    if (db !== 'afldb_dev') throw new Error(`refuse: database is ${db}`);
    const before = await census(sql);
    if (EXPECT_ID !== null && (!before.user || before.user.id !== EXPECT_ID)) {
      throw new Error(`refuse: the address resolves to ${before.user ? `id ${before.user.id}` : 'no account'}, not id ${EXPECT_ID}`);
    }
    let revoked = null;
    if (REVOKE && before.user) {
      revoked = await sql.begin(async (tx) => {
        const [{ db: d }] = await tx`SELECT current_database() AS db`;
        if (d !== 'afldb_dev') throw new Error('refuse: database changed');
        const rows = await tx`
          UPDATE auth_sessions SET revoked_at = now()
           WHERE user_id = (SELECT id FROM auth_users WHERE email = ${email} AND id = ${EXPECT_ID})
             AND revoked_at IS NULL
          RETURNING id`;
        return rows.length;
      });
    }
    const after = await census(sql);
    console.log(JSON.stringify({ at: new Date().toISOString(), database: db, before, revoked, after }, null, 2));
  } finally {
    await sql.end({ timeout: 5 });
  }
}
main().catch((e) => { console.error('FAILED', e && e.message); process.exit(1); });
