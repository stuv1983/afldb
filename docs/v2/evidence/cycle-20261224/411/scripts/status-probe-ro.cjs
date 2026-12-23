// Read-only DEV probe for ISSUE-411 D-411-5 (Stream F, cycle c24): does any stored AFL API payload, fixture
// column or import record carry postponement / cancellation / rescheduling information?
// Reads the DSN from the DEV .env without printing it; READ ONLY session and transaction; prints COUNTS and
// key names only (public provider payload structure), never a row's content, never admin free text.
const fs = require('fs');
const postgres = require('/home/arm/projects/afldb/node_modules/postgres');
const env = fs.readFileSync('/home/arm/projects/afldb/.env', 'utf8');
const m = /^DATABASE_URL=(.*)$/m.exec(env);
if (!m) { console.error('no DATABASE_URL'); process.exit(2); }
const dsn = m[1].trim().replace(/^["']|["']$/g, '');
const sql = postgres(dsn, { max: 1, connection: { default_transaction_read_only: 'on', application_name: 'f411-c24-readonly-status' } });
const AFL = `join sources s on s.id = p.source_id where s.key = 'afl_api'`;
const HEADS = `
  with heads as (
    select p.raw_payload, r.family from staging.source_records r
    join staging.source_record_versions v on v.source_id = r.source_id and v.family = r.family
     and v.external_record_id = r.external_record_id and v.version_seq = r.current_version_seq
    join staging.source_payloads p on p.source_id = v.source_id and p.family = v.family and p.payload_hash = v.payload_hash
    join sources s on s.id = r.source_id
    where s.key = 'afl_api' and r.family = 'match')`;
(async () => {
  try {
    await sql.begin('read only', async (tx) => {
      const q = async (label, text) => {
        // A savepoint per query, so a privilege refusal (fail-closed app role) is reported and the probe continues.
        try { const r = await tx.savepoint((sp) => sp.unsafe(text)); console.log(label, JSON.stringify(r)); } catch (e) { console.log(label, 'ERR', e.message); }
      };
      await q('db', `select current_database() db, current_user u, current_setting('transaction_read_only') ro`);
      await q('afl_api payloads by family (all stored versions)', `select p.family, count(*)::int n from staging.source_payloads p ${AFL} group by 1 order by 1`);
      await q('match payload status (all stored versions)', `select p.raw_payload->>'status' status, count(*)::int n from staging.source_payloads p ${AFL} and p.family = 'match' group by 1 order by 1`);
      await q('match payload status (current heads)', `${HEADS} select raw_payload->>'status' status, count(*)::int n from heads group by 1 order by 1`);
      await q('match payload season (current heads)', `${HEADS} select raw_payload->'compSeason'->>'providerId' season, count(*)::int n from heads group by 1 order by 1`);
      await q('match payload top-level keys (all versions, key -> payloads)', `select k, count(*)::int n from (select p.raw_payload from staging.source_payloads p ${AFL} and p.family = 'match') x, jsonb_object_keys(x.raw_payload) k group by 1 order by 1`);
      await q('match payload metadata keys', `select k, count(*)::int n from (select p.raw_payload from staging.source_payloads p ${AFL} and p.family = 'match' and jsonb_typeof(p.raw_payload->'metadata') = 'object') x, jsonb_object_keys(x.raw_payload->'metadata') k group by 1 order by 1`);
      await q('match payload round keys', `select k, count(*)::int n from (select p.raw_payload from staging.source_payloads p ${AFL} and p.family = 'match' and jsonb_typeof(p.raw_payload->'round') = 'object') x, jsonb_object_keys(x.raw_payload->'round') k group by 1 order by 1`);
      await q('match payload home keys', `select k, count(*)::int n from (select p.raw_payload from staging.source_payloads p ${AFL} and p.family = 'match' and jsonb_typeof(p.raw_payload->'home') = 'object') x, jsonb_object_keys(x.raw_payload->'home') k group by 1 order by 1`);
      // Any key anywhere in a match payload (recursive) whose NAME mentions a lifecycle word.
      await q('match payload: any nested key named like postpon/resched/cancel/abandon/original/previous/delay', `
        with recursive walk(j) as (
          select p.raw_payload from staging.source_payloads p ${AFL} and p.family = 'match'
          union all
          select e.value from walk, jsonb_each(case when jsonb_typeof(walk.j) = 'object' then walk.j else '{}'::jsonb end) e
           where jsonb_typeof(e.value) in ('object')
        )
        select k, count(*)::int n from walk, jsonb_object_keys(case when jsonb_typeof(walk.j) = 'object' then walk.j else '{}'::jsonb end) k
         where k ~* '(postpon|resched|cancel|abandon|original|previous|delay|status)' group by 1 order by 1`);
      // Any payload of any afl_api family whose TEXT mentions a lifecycle word (counts per family and word).
      for (const w of ['POSTPON', 'RESCHEDUL', 'CANCEL', 'ABANDON', 'ORIGINAL']) {
        await q(`afl_api payloads whose text contains '${w}' (case-insensitive), by family`,
          `select p.family, count(*)::int n from staging.source_payloads p ${AFL} and p.raw_payload::text ilike '%${w}%' group by 1 order by 1`);
      }
      await q('match records with >1 stored version', `select count(*)::int records, coalesce(max(n),0)::int max_versions from (select v.external_record_id, count(*)::int n from staging.source_record_versions v join sources s on s.id = v.source_id where s.key = 'afl_api' and v.family = 'match' group by 1 having count(*) > 1) x`);
      await q('match records whose utcStartTime differs across stored versions', `
        select count(*)::int n from (
          select v.external_record_id from staging.source_record_versions v
          join staging.source_payloads p on p.source_id = v.source_id and p.family = v.family and p.payload_hash = v.payload_hash
          join sources s on s.id = v.source_id where s.key = 'afl_api' and v.family = 'match'
          group by 1 having count(distinct p.raw_payload->>'utcStartTime') > 1) x`);
      await q('match records whose venue differs across stored versions', `
        select count(*)::int n from (
          select v.external_record_id from staging.source_record_versions v
          join staging.source_payloads p on p.source_id = v.source_id and p.family = v.family and p.payload_hash = v.payload_hash
          join sources s on s.id = v.source_id where s.key = 'afl_api' and v.family = 'match'
          group by 1 having count(distinct p.raw_payload->'venue'->>'providerId') > 1) x`);
      await q('fixtures columns', `select column_name from information_schema.columns where table_schema = 'public' and table_name = 'fixtures' order by ordinal_position`);
      await q('fixtures status x source x confirmation', `select f.status, s.key, f.confirmation, count(*)::int n from fixtures f left join sources s on s.id = f.source_id group by 1, 2, 3 order by 1, 2, 3`);
      await q('fixtures status_reason class (counts only)', `select f.status, case when f.status_reason is null then 'null' when f.status_reason like 'abandoned:%' then 'abandoned: marker' when f.status_reason like 'postponed:%' then 'postponed: marker' when f.status_reason like 'rescheduled:%' then 'rescheduled: marker' when f.status_reason like 'AFL API status %' then 'AFL API status ...' else 'other text' end cls, count(*)::int n from fixtures f group by 1, 2 order by 1, 2`);
      await q('fixtures: date/time NULL counts by status', `select status, count(*) filter (where match_date is null)::int date_null, count(*) filter (where match_time is null)::int time_null, count(*)::int n from fixtures group by 1 order by 1`);
      await q('fixture import batches', `select count(*)::int n from import_batches where target_table = 'fixtures'`);
      await q('fixture data_edits by field_group', `select field_group, count(*)::int n from data_edits where table_name = 'fixtures' group by 1 order by 1`);
      await q('any public/staging column named like postpon/resched/abandon/original', `select table_schema, table_name, column_name from information_schema.columns where table_schema in ('public','staging','staging_aflw') and column_name ~* '(postpon|resched|abandon|original_|cancel)' order by 1, 2, 3`);
      await q('matches status-like columns', `select column_name from information_schema.columns where table_schema = 'public' and table_name = 'matches' and column_name ~* '(status|abandon|postpon|resched|void|cancel)' order by 1`);
      await q('staging_aflw.fixtures fixture_status values (AFLW staging, counts)', `select fixture_status, is_played, count(*)::int n from staging_aflw.fixtures group by 1, 2 order by 1, 2`);
      await q('staging_aflw.fixtures columns', `select column_name from information_schema.columns where table_schema = 'staging_aflw' and table_name = 'fixtures' order by ordinal_position`);
    });
  } finally { await sql.end(); }
})().catch((e) => { console.error('ERR', e.message); process.exit(1); });
