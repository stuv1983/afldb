'use strict';
// ISSUE-388 P1a: census of the throwaway admin, and (with --revoke) revocation of ALL its sessions through the same
// statement tools/admin/create-admin.ts uses (`UPDATE auth_sessions SET revoked_at = now() ... AND revoked_at IS NULL`),
// on the application's auth role (AFLDB_AUTH_DATABASE_URL), in one transaction bound to afldb_dev.
// Owner decision 8 Dec 2026: KEEP the account, its sessions rows and its auth_audit_log rows; revoke sessions only.
// Usage: node admin-sessions.cjs <workspace-repo> <email-file> [--revoke]
// Prints counts only; never a secret or a DSN.
const fs = require('node:fs');
const path = require('node:path');
const { createRequire } = require('node:module');

const repo = process.argv[2];
const email = fs.readFileSync(process.argv[3], 'utf8').trim();
const REVOKE = process.argv.includes('--revoke');
if (!email.endsWith('@example.invalid')) throw new Error('refuse: not the throwaway address');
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
    let revoked = null;
    if (REVOKE && before.user) {
      revoked = await sql.begin(async (tx) => {
        const [{ db: d }] = await tx`SELECT current_database() AS db`;
        if (d !== 'afldb_dev') throw new Error('refuse: database changed');
        const rows = await tx`
          UPDATE auth_sessions SET revoked_at = now()
           WHERE user_id = (SELECT id FROM auth_users WHERE email = ${email})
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
