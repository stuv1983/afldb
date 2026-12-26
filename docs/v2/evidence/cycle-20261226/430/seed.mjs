// AFLDB-ISSUE-430: synthetic access code, invites, beta links and three 2027 fixtures in a disposable isolated database
// (under isolated-pg.ts run). seed.mjs <code file> <journeys.json to write>
import { createHash, randomBytes } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const postgres = createRequire(`${process.cwd()}/package.json`)('postgres');
if (process.env.AFLDB_V2_ISOLATED_PG !== '1') throw new Error('REFUSE: not under isolated-pg.ts run');
const sql = postgres(process.env.AFLDB_OWNER_DATABASE_URL ?? process.env.AFLDB_TEST_DATABASE_URL, { max: 1 });
const [{ db }] = await sql`SELECT current_database() AS db`;
if (!/^afldb_v2_.*_test$/.test(db)) throw new Error(`REFUSE: ${db}`);
const hash = createHash('sha256').update(readFileSync(process.argv[2], 'utf8').trim()).digest('hex');
await sql`INSERT INTO beta_access_codes (code_hash, label, max_uses) VALUES (${hash}, 'issue430 synthetic', NULL)`;
for (const [n, home, away] of [[1, 'richmond', 'carlton'], [1, 'essendon', 'collingwood'], [2, 'geelong', 'richmond']]) {
  await sql`INSERT INTO fixtures (fixture_key, season, round_code, round_number, round_type, home_club_id, away_club_id, source_id, source_record_id)
    SELECT ${`i430-${n}-${home}`}, 2027, ${String(n)}, ${n}, 'home_and_away', h.id, a.id, (SELECT min(id) FROM sources), ${`i430-${n}-${home}`}
      FROM clubs h, clubs a WHERE h.slug = ${home} AND a.slug = ${away}`;
}
const sha = (t) => createHash('sha256').update(t).digest('hex');
const token = () => `zqtoken${randomBytes(27).toString('base64url')}`;
const [issuer] = await sql`INSERT INTO auth_users (email, role) VALUES ('zqissuer@example.invalid', 'super_admin') RETURNING id`;
const invites = [], links = [];
for (let i = 0; i < 12; i++) {
  const invite = { email: `zqinvitee${i}@example.invalid`, token: token() }, link = token();
  await sql`INSERT INTO admin_invites (email, role, can_manage_admins, token_hash, invited_by, expires_at) VALUES (${invite.email}, 'admin', false, ${sha(invite.token)}, ${issuer.id}, now() + interval '7 days')`;
  await sql`INSERT INTO beta_allowed_emails (email) VALUES (${`zqvisitor${i}@example.invalid`})`;
  await sql`INSERT INTO beta_login_tokens (email, token_hash, expires_at) VALUES (${`zqvisitor${i}@example.invalid`}, ${sha(link)}, now() + interval '7 days')`;
  invites.push(invite); links.push(link);
}
const password = `zqpass-${randomBytes(12).toString('hex')}`, code = readFileSync(process.argv[2], 'utf8').trim();
writeFileSync(process.argv[3], JSON.stringify({ next: 0, invites, links, password, secrets: [...invites.map((x) => x.token), ...links, password, code] }), { mode: 0o600 });
console.log(`seeded ${db}: ${(await sql`SELECT count(*)::int AS n FROM fixtures WHERE season = 2027`)[0].n} fixtures`);
await sql.end();
