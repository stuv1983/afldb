// Stream J: run a PostgreSQL client binary against the isolated database named by AFLDB_TEST_DATABASE_URL, passing the
// connection through PG* environment variables, never argv (the DSN carries a password).
//   node pgenv.mjs <binary> [args...]      e.g. node pgenv.mjs pg_dump -Fc --data-only -t public.x -f out.dump
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';

const url = new URL(process.env.AFLDB_TEST_DATABASE_URL);
const name = url.pathname.slice(1);
if (!/^afldb_v2_j426[a-z0-9_]*_test$/.test(name) || url.hostname !== '127.0.0.1') throw new Error('refusing: not a J disposable database');
const [bin, ...args] = process.argv.slice(2);
if (!['pg_dump', 'pg_restore'].includes(bin)) throw new Error('refusing: only pg_dump / pg_restore');
const env = { ...process.env, PGHOST: url.hostname, PGPORT: url.port, PGUSER: decodeURIComponent(url.username),
  PGPASSWORD: decodeURIComponent(url.password), PGDATABASE: name };
for (const k of Object.keys(env)) if (/DATABASE_URL$/.test(k)) delete env[k];
const r = spawnSync(join(process.env.AFLDB_V2_PG_BIN, bin), [...args, ...(bin === 'pg_restore' ? ['-d', name] : [])], { env, stdio: 'inherit' });
process.exit(r.status ?? 1);
