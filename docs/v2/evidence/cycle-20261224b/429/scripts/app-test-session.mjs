// Stream 429 (c24b): a synthetic staff session in the DISPOSABLE app database only (example.test address, no password,
// one hour), signed with the disposable server's own random secret. Never a real account. Prints nothing but the outcome.
import { createHash, createHmac, randomBytes } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const sql = createRequire(process.cwd() + '/package.json')('postgres')(process.env.AFLDB_TEST_DATABASE_URL, { max: 1, onnotice: () => {} });
const [{ db }] = await sql`SELECT current_database() AS db`;
if (db !== 'afldb_v2_c24b429app_test') throw new Error('wrong database');
const email = 'c24b429-visual@example.test';
await sql`INSERT INTO auth_users (email, role) VALUES (${email}, 'super_admin') ON CONFLICT (email) DO NOTHING`;
const [u] = await sql`SELECT id FROM auth_users WHERE email = ${email}`;
const token = randomBytes(32).toString('base64url');
await sql`INSERT INTO auth_sessions (token_hash, user_id, expires_at)
          VALUES (${createHash('sha256').update(token).digest('hex')}, ${u.id}, now() + interval '1 hour')`;
const payload = Buffer.from(JSON.stringify({ v: 1, kind: 'admin', sub: `${u.id}:${token}`, exp: Math.floor(Date.now() / 1000) + 3600, epoch: 1 }));
const sig = createHmac('sha256', process.env.AFLDB_SESSION_SECRET).update(payload).digest('base64url');
writeFileSync(process.argv[2], `${payload.toString('base64url')}.${sig}`, { mode: 0o600 });
await sql.end();
console.log('session ready');
