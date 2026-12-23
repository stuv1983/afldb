# Stream V: read-only snapshot of pg_stat_activity on the V cluster (query text truncated; no DSN printed).
source /mnt/ssd/afldb-cycle-20261223/M/V/scripts/env.sh >/dev/null
IR run afldb_v2_vc23schema_test -- node -e "
const s=require('postgres')(process.env.AFLDB_TEST_DATABASE_URL,{max:1});
s.unsafe(\"SELECT pid, datname, usename, application_name, state, wait_event_type, wait_event, now()-xact_start AS xact_age, now()-state_change AS since, left(regexp_replace(query, '\\\\s+', ' ', 'g'), 160) AS q FROM pg_stat_activity WHERE backend_type='client backend' AND pid <> pg_backend_pid() ORDER BY xact_start NULLS LAST\").then(r=>{for(const x of r)console.log(JSON.stringify(x));return s.end()})" 2>&1 | grep -v "^isolated-pg"
