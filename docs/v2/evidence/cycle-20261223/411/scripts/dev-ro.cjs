// Read-only DEV census for ISSUE-411 (Stream X). Reads the DSN from the DEV .env without printing it.
const fs = require('fs');
const postgres = require('/mnt/ssd/afldb-cycle-20261223/X/src/node_modules/postgres');
const env = fs.readFileSync('/home/arm/projects/afldb/.env', 'utf8');
const m = /^DATABASE_URL=(.*)$/m.exec(env);
if (!m) { console.error('no DATABASE_URL'); process.exit(2); }
const dsn = m[1].trim().replace(/^["']|["']$/g, '');
const sql = postgres(dsn, { max: 1, connection: { default_transaction_read_only: 'on', application_name: 'x411-readonly-census' } });
(async () => {
  try {
    await sql.begin('read only', async (tx) => {
      const q = async (label, text) => { const r = await tx.unsafe(text); console.log(label, JSON.stringify(r)); };
      await q('db', `select current_database() db, current_setting('transaction_read_only') ro`);
      await q('seasons>=2025', `select year, league from seasons where year >= 2025 order by year`);
      await q('fixtures by season/status', `select season, status, confirmation, count(*)::int n from fixtures group by 1,2,3 order by 1,2,3`);
      await q('fixtures null date/time/venue', `select season, count(*) filter (where match_date is null)::int nodate, count(*) filter (where match_time is null)::int notime, count(*) filter (where venue_id is null and venue_raw is null)::int novenue from fixtures group by 1`);
      await q('venues state', `select count(*)::int n, count(state)::int with_state, count(country)::int with_country from venues`);
      await q('design setting', `select key, value from site_settings where key like '%design%'`);
    });
  } finally { await sql.end(); }
})().catch((e) => { console.error('ERR', e.message); process.exit(1); });
