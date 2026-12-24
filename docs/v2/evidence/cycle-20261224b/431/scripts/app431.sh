#!/usr/bin/env bash
# ISSUE-431 (c24b): one Classic production build on a disposable database, then the whole void through the browser.
# Reuses the stream 429 helper scripts and synthetic 2027 rows. Usage: app431.sh <full sha> (REUSE=1 keeps the build)
set -uo pipefail
source /mnt/ssd/afldb-cycle-20261224b/429/env.sh
CO=$W/app; PORT=3810; SHA=${1:?sha}; O=$W/ev431; mkdir -p $O
cd $CO && git fetch -q origin claude/c24b-431 && git checkout -q --detach $SHA || exit 2
echo "app at $(git rev-parse HEAD) $(date -u +%FT%TZ)"
irun() { (cd $CO; node --import tsx $W/src/tools/v2/isolated-pg.ts run $APP -- "$@") 2>&1 | grep -v '^isolated-pg: '; }
IR drop-db $APP --acknowledge-destroy $APP >/dev/null 2>&1 || true
IR create-db $APP --template $BASE || exit 3
echo "insert into site_settings (key, value) values ('site.frontend_design', '\"classic\"'::jsonb) on conflict (key) do update set value = excluded.value returning value" > $W/design.sql
irun node $W/sql.cjs $W/design.sql
irun node $W/sql.cjs $W/admin-2027.sql
# The old id's row on the date its game was played under the new id: proof of replacement (429b). Its postponed twin is refused.
cat > $W/super431.sql <<'Q'
UPDATE fixtures o SET match_date = n.match_date, status_reason = NULL FROM fixtures n
 WHERE o.source_record_id = 'SYNTH-OLD27' AND n.source_record_id = 'SYNTH-NEW27';
INSERT INTO fixtures (fixture_key, season, round_code, round_number, round_type, home_club_id, away_club_id, status, status_reason, source_id, source_record_id)
SELECT md5('c24b431-twin')::uuid::text, 2027, '15', 15, 'home_and_away', home_club_id, away_club_id, 'scheduled',
       'postponed: AFL API status POSTPONED (provider match SYNTH-TWIN27)', source_id, 'SYNTH-TWIN27' FROM fixtures WHERE source_record_id = 'SYNTH-NEW27';
SELECT source_record_id, match_date::text FROM fixtures WHERE season = 2027 ORDER BY round_number;
Q
irun node $W/sql.cjs $W/super431.sql
export AFLDB_SESSION_SECRET=$(head -c 32 /dev/urandom | base64 -w0) AFLDB_REVALIDATE_SECRET=$(head -c 32 /dev/urandom | base64 -w0)
[ -n "${REUSE:-}" ] || HV 429:build-431 -- bash -c "source $W/env.sh; cd $CO; node --import tsx $W/src/tools/v2/isolated-pg.ts run $APP -- env NEXT_TELEMETRY_DISABLED=1 AFLDB_BUILD_WORKERS=4 AFLDB_STATEMENT_TIMEOUT_MS=60000 npm run build" > $W/logs/build-431.log 2>&1
rc=$?; echo "build rc=$rc"; [ $rc -eq 0 ] || exit 4
node --import tsx $W/src/tools/v2/isolated-pg.ts run $APP -- env PORT=$PORT HOSTNAME=127.0.0.1 NODE_ENV=production node .next/standalone/server.js > $W/logs/server-431.log 2>&1 &
for i in $(seq 1 90); do curl -s -o /dev/null http://127.0.0.1:$PORT/api/health && break; sleep 1; done
irun env AFLDB_SESSION_SECRET=$AFLDB_SESSION_SECRET node $W/app-test-session.mjs $W/session.cookie
node $W/void431.mjs http://127.0.0.1:$PORT $O $W/session.cookie; echo "browser rc=$?"
rm -f $W/session.cookie
echo "SELECT f.source_record_id, f.status, f.status_reason, (SELECT count(*)::int FROM data_edits e WHERE e.table_name='fixtures' AND e.row_id=f.id) AS audits, (SELECT count(*)::int FROM data_overrides o WHERE o.entity_type='fixtures' AND o.entity_key LIKE '%'||f.fixture_key) AS overrides FROM fixtures f WHERE f.season=2027 ORDER BY f.round_number" > $W/after431.sql
irun node $W/sql.cjs $W/after431.sql
for pid in $(ss -ltnpH "sport = :$PORT" | grep -o "pid=[0-9]*" | cut -d= -f2 | sort -u); do kill $pid; done
echo "APP431-DONE $(date -u +%FT%TZ)"
