const fs = require('fs');
const postgres = require('/home/arm/projects/afldb/node_modules/postgres');
const env = fs.readFileSync('/home/arm/projects/afldb/.env', 'utf8');
const dsn = /^DATABASE_URL=(.*)$/m.exec(env)[1].trim().replace(/^["']|["']$/g, '');
const sql = postgres(dsn, { max: 1, connection: { default_transaction_read_only: 'on', application_name: 'f411-c24-readonly-2025' } });
(async () => {
  await sql.begin('read only', async (tx) => {
    const r = await tx.unsafe(`select m.season, m.round_code, m.round_number, m.round_type::text, m.match_date::text, hc.slug home, ac.slug away
      from matches m join clubs hc on hc.id = m.home_club_id join clubs ac on ac.id = m.away_club_id
      where m.season = 2025 and ((hc.slug, ac.slug) in (('gold-coast','essendon'),('brisbane-lions','geelong'),('brisbane','geelong')))
      order by m.match_date`);
    console.log(JSON.stringify(r));
    const o = await tx.unsafe(`select round_code, count(*)::int n from matches where season = 2025 and round_number = 0 or (season=2025 and round_code in ('0','OR')) group by 1`);
    console.log(JSON.stringify(o));
  });
  await sql.end();
})().catch((e) => { console.error('ERR', e.message); process.exit(1); });
