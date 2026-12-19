'use strict';
// ISSUE-388 P1.0: READ-ONLY census of the throwaway admin's rows (auth role, never prints the DSN).
// Usage: node admin-census.cjs <repo> <email>
const fs = require('node:fs');
const path = require('node:path');
const { createRequire } = require('node:module');
const [repo, email] = process.argv.slice(2);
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
(async () => {
  const sql = postgres(env.AFLDB_AUTH_DATABASE_URL, { max: 1, onnotice: () => {} });
  try {
    await sql.begin('READ ONLY', async (tx) => {
      const db = await tx`SELECT current_user, current_database()`;
      const users = await tx`SELECT id, role, created_at, disabled_at, must_change_password FROM auth_users WHERE email = ${email}`;
      const ids = users.map((u) => u.id);
      const sessions = ids.length ? await tx`SELECT count(*)::int AS n, count(revoked_at)::int AS revoked FROM auth_sessions WHERE user_id = ANY(${ids})` : [{ n: 0, revoked: 0 }];
      const audit = ids.length
        ? await tx`SELECT action, count(*)::int AS n FROM auth_audit_log WHERE actor_user_id = ANY(${ids}) GROUP BY action ORDER BY action`
        : [];
      const auditByLabel = await tx`SELECT action, count(*)::int AS n FROM auth_audit_log WHERE actor_user_id IS NULL AND (actor_label = ${email} OR detail::text LIKE ${'%' + email + '%'}) GROUP BY action ORDER BY action`;
      const nl = await tx`SELECT count(*)::int AS n FROM nl_search_log WHERE run_tag = 'afldb-issue388-p10'`.catch((e) => [{ error: e.message }]);
      console.log(JSON.stringify({ db: db[0], users, sessions: sessions[0], auditByActor: audit, auditByLabelOrDetail: auditByLabel, nlRunTagRows: nl[0] }, null, 1));
    });
  } finally {
    await sql.end({ timeout: 5 });
  }
})().catch((e) => { console.error('ERR', e.message); process.exit(1); });
