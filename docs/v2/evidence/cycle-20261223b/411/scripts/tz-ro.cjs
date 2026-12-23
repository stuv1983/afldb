// Read-only DEV probe for ISSUE-411 C (Stream F, c23b): provider venue.timezone availability in stored AFL API payloads.
// Reads the DSN from the DEV .env without printing it; READ ONLY transaction; prints aggregates only.
const fs = require('fs');
const postgres = require('/mnt/ssd/afldb-cycle-20261223b/F/src/node_modules/postgres');
const env = fs.readFileSync('/home/arm/projects/afldb/.env', 'utf8');
const m = /^DATABASE_URL=(.*)$/m.exec(env);
if (!m) { console.error('no DATABASE_URL'); process.exit(2); }
const dsn = m[1].trim().replace(/^["']|["']$/g, '');
const sql = postgres(dsn, { max: 1, connection: { default_transaction_read_only: 'on', application_name: 'f411-readonly-tz' } });
(async () => {
  try {
    await sql.begin('read only', async (tx) => {
      const q = async (label, text) => {
        try { const r = await tx.unsafe(text); console.log(label, JSON.stringify(r)); } catch (e) { console.log(label, 'ERR', e.message); throw e; }
      };
      await q('db', `select current_database() db, current_user u, current_setting('transaction_read_only') ro`);
      await q('afl_api payload families', `select p.family, count(*)::int n from staging.source_payloads p join sources s on s.id = p.source_id where s.key = 'afl_api' group by 1 order by 1`);
      await q('match payload top-level keys (sample of 1)', `select (select array_agg(k order by k) from jsonb_object_keys(p.raw_payload) k) keys from staging.source_payloads p join sources s on s.id = p.source_id where s.key = 'afl_api' and p.family = 'match' limit 1`);
      await q('match payload venue keys (sample of 1)', `select (select array_agg(k order by k) from jsonb_object_keys(p.raw_payload->'venue') k) keys from staging.source_payloads p join sources s on s.id = p.source_id where s.key = 'afl_api' and p.family = 'match' and jsonb_typeof(p.raw_payload->'venue') = 'object' limit 1`);
      await q('venue timezone coverage (current heads)', `
        with heads as (
          select p.raw_payload from staging.source_records r
          join staging.source_record_versions v on v.source_id = r.source_id and v.family = r.family
           and v.external_record_id = r.external_record_id and v.version_seq = r.current_version_seq
          join staging.source_payloads p on p.source_id = v.source_id and p.family = v.family and p.payload_hash = v.payload_hash
          join sources s on s.id = r.source_id
          where s.key = 'afl_api' and r.family = 'match')
        select count(*)::int matches,
               count(*) filter (where raw_payload->'venue'->>'timezone' is not null)::int with_tz,
               count(distinct raw_payload->'venue'->>'providerId')::int venues,
               count(distinct (raw_payload->'venue'->>'providerId') || '|' || coalesce(raw_payload->'venue'->>'timezone','')) ::int venue_tz_pairs
          from heads`);
      await q('per venue (providerId, name, timezone, matches)', `
        with heads as (
          select p.raw_payload from staging.source_records r
          join staging.source_record_versions v on v.source_id = r.source_id and v.family = r.family
           and v.external_record_id = r.external_record_id and v.version_seq = r.current_version_seq
          join staging.source_payloads p on p.source_id = v.source_id and p.family = v.family and p.payload_hash = v.payload_hash
          join sources s on s.id = r.source_id
          where s.key = 'afl_api' and r.family = 'match')
        select raw_payload->'venue'->>'providerId' pid, min(raw_payload->'venue'->>'name') name,
               raw_payload->'venue'->>'timezone' tz, count(*)::int n
          from heads group by 1, 3 order by 1, 3`);
      await q('venues columns', `select column_name from information_schema.columns where table_schema = 'public' and table_name = 'venues' order by ordinal_position`);
      await q('venues state/country', `select count(*)::int n, count(state)::int with_state, count(country)::int with_country from venues`);
      await q('fixtures by season/source', `select f.season, s.key, count(*)::int n from fixtures f left join sources s on s.id = f.source_id group by 1, 2 order by 1, 2`);
    });
  } finally { await sql.end(); }
})().catch((e) => { console.error('ERR', e.message); process.exit(1); });
