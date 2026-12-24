// Stream 429 (c24b): which played matches carry an authoritative provider match id, by season and owner.
// READ ONLY session and transaction on shared DEV as the app role; prints counts and public football rows only.
const fs = require('fs');
const postgres = require('/home/arm/projects/afldb/node_modules/postgres');
const env = fs.readFileSync('/home/arm/projects/afldb/.env', 'utf8');
const dsn = /^DATABASE_URL=(.*)$/m.exec(env)[1].trim().replace(/^["']|["']$/g, '');
const sql = postgres(dsn, { max: 1, connection: { default_transaction_read_only: 'on', application_name: 'c24b-429-readonly' } });
(async () => {
  await sql.begin('read only', async (tx) => {
    const show = async (label, q) => console.log(label, JSON.stringify(await tx.unsafe(q)));
    await show('role', `select current_user u, current_setting('transaction_read_only') ro`);
    await show('owner census', `select m.season, s.key, count(*)::int n, count(m.source_record_id)::int with_id,
        count(*) filter (where m.source_record_id ~ '^CD_M[0-9]+$')::int cd_m, count(distinct m.source_record_id)::int distinct_ids
      from matches m left join sources s on s.id = m.source_id where m.season >= 2021 group by 1,2 order by 1,2`);
    await show('owner totals', `select s.key, count(*)::int n, count(*) filter (where m.source_record_id ~ '^CD_M[0-9]+$')::int cd_m
      from matches m left join sources s on s.id = m.source_id group by 1 order by 1`);
    await show('non-CD id shapes', `select s.key, left(m.source_record_id, 12) sample, count(*)::int n from matches m left join sources s on s.id = m.source_id
      where m.season >= 2025 and m.source_record_id is not null and m.source_record_id !~ '^CD_M' group by 1,2 order by 3 desc limit 5`);
    await show('2025 examples', `select m.id::int, s.key, m.source_record_id, m.round_code, m.match_date::text, hc.slug home, ac.slug away
      from matches m left join sources s on s.id = m.source_id join clubs hc on hc.id=m.home_club_id join clubs ac on ac.id=m.away_club_id
      where m.season = 2025 and ((hc.slug = 'gold-coast' and ac.slug='essendon') or (hc.slug like 'brisbane%' and ac.slug='geelong')) order by 5`);
    await show('fixtures', `select f.season, s.key, f.status, count(*)::int n from fixtures f join sources s on s.id=f.source_id group by 1,2,3 order by 1`);
    await show('repeated pairs in one round_code (2024+)', `select count(*)::int from (select 1 from matches where season>=2024
      group by season, round_code, least(home_club_id,away_club_id), greatest(home_club_id,away_club_id) having count(*)>1) x`);
    await show('privileges', `select r, has_table_privilege(r,'public.matches','select') matches,
      has_table_privilege(r,'public.sources','select') sources, has_table_privilege(r,'public.fixtures','select') fixtures,
      has_schema_privilege(r,'staging','usage') staging, has_table_privilege(r,'public.canonical_applications','select') ledger
      from unnest(array['afldb_app','afldb_import','afldb_auth']) r where exists (select 1 from pg_roles where rolname=r)`);
    await show('column privileges', `select has_column_privilege('afldb_app','public.matches','source_id','select') src,
      has_column_privilege('afldb_app','public.matches','source_record_id','select') rec`);
    await show('ledger', `select max(name) from (select name from afldb_meta.schema_migrations) x`).catch(() => {});
  });
  await sql.end();
})().catch((e) => { console.error('ERR', e.message); process.exit(1); });
