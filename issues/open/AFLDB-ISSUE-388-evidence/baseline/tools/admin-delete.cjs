'use strict';
/**
 * ISSUE-388 P1.0: delete the ONE throwaway admin created for the baseline, and only its own rows.
 *
 * The application has no account-delete path and the auth role (afldb_auth) holds no DELETE on
 * auth_users or auth_audit_log (migration 023), so the only way to remove the account is the owner
 * role, as the ISSUE-248 DEV fixture cleanup does (tools/maintenance/issue248-cleanup-dev-auth-fixtures.ts):
 * one transaction, bound to afldb_dev, the exact id and email, a catalogue FK census proving the
 * account owns nothing but its own sessions and audit rows, then delete those, then the account,
 * then re-read the postcondition. Any mismatch throws and rolls everything back.
 * The DSN is read from the workspace .env (AFLDB_OWNER_DATABASE_URL) and never printed.
 *
 * Usage: node admin-delete.cjs <repo> <email> <expected-id> [--apply]
 */
const fs = require('node:fs');
const path = require('node:path');
const { createRequire } = require('node:module');
const [repo, email, idText, flag] = process.argv.slice(2);
const expectedId = Number(idText);
const apply = flag === '--apply';
const req = createRequire(path.join(repo, 'package.json'));
const postgres = req('postgres');
const env = {};
for (const line of fs.readFileSync(path.join(repo, '.env'), 'utf8').split('\n')) {
  const t = line.trim();
  if (!t || t.startsWith('#') || !t.includes('=')) continue;
  const i = t.indexOf('=');
  let v = t.slice(i + 1).trim();
  if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
  env[t.slice(0, i).trim()] = v;
}
if (!/@example\.invalid$/.test(email) || !email.startsWith('afldb-i388-p10-')) throw new Error('refusing: not the P1.0 throwaway address');
if (new URL(env.AFLDB_OWNER_DATABASE_URL).pathname !== '/afldb_dev') throw new Error('refusing: owner DSN is not afldb_dev');

(async () => {
  const sql = postgres(env.AFLDB_OWNER_DATABASE_URL, { max: 1, onnotice: () => {} });
  const report = { apply, at: new Date().toISOString() };
  class Rollback extends Error {}
  try {
    await sql.begin(async (tx) => {
      const [db] = await tx`SELECT current_database() AS db, current_user AS usr`;
      if (db.db !== 'afldb_dev') throw new Error('refusing: not afldb_dev');
      report.db = db;
      const users = await tx`SELECT id, role FROM auth_users WHERE email = ${email}`;
      if (users.length !== 1 || users[0].id !== expectedId || users[0].role !== 'super_admin') {
        throw new Error(`refusing: expected exactly id ${expectedId} super_admin, found ${JSON.stringify(users)}`);
      }
      // Catalogue census: every single-column FK into auth_users.
      const fks = await tx`
        SELECT c.conrelid::regclass::text AS tbl, a.attname AS col
          FROM pg_constraint c
          JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = c.conkey[1]
         WHERE c.contype = 'f' AND c.confrelid = 'auth_users'::regclass AND array_length(c.conkey, 1) = 1`;
      const census = {};
      for (const fk of fks) {
        const [{ n }] = await tx.unsafe(`SELECT count(*)::int AS n FROM ${fk.tbl} WHERE "${fk.col}" = $1`, [expectedId]);
        if (n > 0) census[`${fk.tbl}.${fk.col}`] = n;
      }
      report.fkCensus = census;
      report.fkCount = fks.length;
      const allowed = new Set(['auth_sessions.user_id', 'auth_audit_log.actor_user_id']);
      const blocked = Object.keys(census).filter((k) => !allowed.has(k));
      if (blocked.length) throw new Error(`refusing: account referenced by ${blocked.join(', ')}`);
      report.auditByAction = await tx`SELECT action, count(*)::int AS n FROM auth_audit_log WHERE actor_user_id = ${expectedId} GROUP BY action ORDER BY action`;
      report.auditLabelOnly = (await tx`SELECT count(*)::int AS n FROM auth_audit_log WHERE actor_user_id IS NULL AND (actor_label = ${email} OR detail::text LIKE ${'%' + email + '%'})`)[0].n;
      report.deleted = {
        audit: (await tx`DELETE FROM auth_audit_log WHERE actor_user_id = ${expectedId}`).count,
        sessions: (await tx`DELETE FROM auth_sessions WHERE user_id = ${expectedId}`).count,
        users: (await tx`DELETE FROM auth_users WHERE id = ${expectedId} AND email = ${email} AND role = 'super_admin'`).count,
      };
      if (report.deleted.users !== 1) throw new Error('postcondition: account delete count != 1');
      const [post] = await tx`SELECT
          (SELECT count(*)::int FROM auth_users WHERE id = ${expectedId} OR email = ${email}) AS users,
          (SELECT count(*)::int FROM auth_sessions WHERE user_id = ${expectedId}) AS sessions,
          (SELECT count(*)::int FROM auth_audit_log WHERE actor_user_id = ${expectedId}) AS audit`;
      report.post = post;
      if (post.users || post.sessions || post.audit) throw new Error('postcondition failed');
      if (!apply) throw new Rollback('validate only: rolled back');
    });
    report.committed = apply;
  } catch (e) {
    if (e instanceof Rollback) report.committed = false; else { report.error = e.message; }
  } finally {
    await sql.end({ timeout: 5 });
  }
  console.log(JSON.stringify(report, null, 1));
  if (report.error) process.exit(1);
})();
