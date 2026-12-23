// Read-only SQL probe. Usage (from $V/src, under isolated-pg run <db>): node $V/scripts/q.cjs "<sql>" ["<sql>" ...]
const { createRequire } = require('module');
const req = createRequire(process.cwd() + '/');
const postgres = req('postgres');
const s = postgres(process.env.AFLDB_TEST_DATABASE_URL, { max: 1, connection: { default_transaction_read_only: 'on' } });
(async () => {
  for (const q of process.argv.slice(2)) {
    const rows = await s.unsafe(q);
    console.log('## ' + q.replace(/\s+/g, ' ').slice(0, 160));
    for (const r of rows) console.log(JSON.stringify(r));
  }
  await s.end();
})().catch(async (e) => { console.error('ERR', e.message); await s.end(); process.exit(1); });
