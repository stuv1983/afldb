// Stream G: active client backends of the G cluster (own cluster only). Optional --cancel <pid> (own disposable DBs).
import { createRequire } from 'node:module';
const require = createRequire('/mnt/ssd/afldb-cycle-20261224/G/src/package.json');
const postgres = require('postgres');
const sql = postgres(process.env.AFLDB_TEST_DATABASE_URL, { max: 1, onnotice: () => {} });
const i = process.argv.indexOf('--cancel');
if (i > 0) console.log('cancel', (await sql`SELECT pg_cancel_backend(${Number(process.argv[i + 1])}) AS ok`)[0]);
const rows = await sql`
  SELECT pid, datname, state, wait_event_type, wait_event, (now() - query_start)::text AS running,
         left(regexp_replace(query, '\\s+', ' ', 'g'), 200) AS q
    FROM pg_stat_activity WHERE backend_type = 'client backend' AND pid <> pg_backend_pid()`;
for (const r of rows) console.log(JSON.stringify(r));
await sql.end();
