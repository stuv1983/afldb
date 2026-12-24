// Stream 429 (c24b): run a SQL file (argv[2]) against the isolated database of this run; refuses any other database.
const postgres = require('module').createRequire(process.cwd() + '/package.json')('postgres'); // cwd = checkout
const sql = postgres(process.env.AFLDB_TEST_DATABASE_URL, { max: 1, onnotice: () => {} });
(async () => {
  const [{ db }] = await sql`SELECT current_database() AS db`;
  if (!/^afldb_v2_c24b429\w*_test$/.test(db)) throw new Error('wrong database');
  const r = await sql.unsafe(require('fs').readFileSync(process.argv[2], 'utf8'));
  for (const set of Array.isArray(r[0]) ? r : [r]) for (const row of set) console.log(JSON.stringify(row));
  await sql.end();
})().catch((e) => { console.error('ERR', e.message); process.exit(1); });
