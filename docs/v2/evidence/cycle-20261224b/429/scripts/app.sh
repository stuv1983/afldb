#!/usr/bin/env bash
# Stream 429 (c24b): disposable app database (statistics hashed before and after), plans, then per design a production
# build served on 127.0.0.1:3810. The design setting is changed in the disposable database only. Usage: app.sh <design>...
# REUSE=<design> serves the existing build of that design instead of building it again.
set -uo pipefail
source /mnt/ssd/afldb-cycle-20261224b/429/env.sh
CO=$W/app; PORT=3810
[ -d $CO ] || { git clone -q --branch claude/c24b-429 https://github.com/stuv1983/afldb.git $CO && cp -al $W/src/node_modules $CO/node_modules; }
cd $CO && git pull -q --ff-only; echo "app at $(git rev-parse HEAD) $(date -u +%FT%TZ)"
mkdir -p $W/ev $W/screens
irun() { (cd $CO; node --import tsx $W/src/tools/v2/isolated-pg.ts run $APP -- "$@") 2>&1 | grep -v '^isolated-pg: '; }
IR drop-db $APP --acknowledge-destroy $APP >/dev/null 2>&1 || true
IR create-db $APP --template $BASE || exit 3
irun node $W/derived-unchanged.cjs > $W/ev/derived-before.json
irun node $W/sql.cjs $W/seed-scenario.sql | tee $W/ev/seed.txt
grep -q '"season":2025,"fixtures":3' $W/ev/seed.txt || { echo SEED-FAILED; exit 4; }
irun node --import tsx $W/explain.mts > $W/ev/explain.txt; tail -3 $W/ev/explain.txt
export AFLDB_SESSION_SECRET=$(head -c 32 /dev/urandom | base64 -w0) AFLDB_REVALIDATE_SECRET=$(head -c 32 /dev/urandom | base64 -w0)
serve() { node --import tsx $W/src/tools/v2/isolated-pg.ts run $APP -- env PORT=$PORT HOSTNAME=127.0.0.1 NODE_ENV=production node .next/standalone/server.js > $W/logs/server-$1.log 2>&1 &
  for i in $(seq 1 90); do curl -s -o /dev/null http://127.0.0.1:$PORT/api/health && break; sleep 1; done; }
revalidate() { curl -s -o /dev/null -w "revalidate $1 %{http_code}\n" -X POST -H "x-afldb-revalidate-secret: $AFLDB_REVALIDATE_SECRET" -H 'Content-Type: application/json' -d "{\"season\":$1}" http://127.0.0.1:$PORT/api/internal/revalidate-season; }
stop() { for pid in $(ss -ltnpH "sport = :$PORT" | grep -o "pid=[0-9]*" | cut -d= -f2 | sort -u); do kill $pid; done; sleep 3; }
for d in "$@"; do
  echo "insert into site_settings (key, value) values ('site.frontend_design', '\"$d\"'::jsonb) on conflict (key) do update set value = excluded.value returning value" > $W/design.sql
  irun node $W/sql.cjs $W/design.sql
  [ "${REUSE:-}" = $d ] || HV 429:build-$d -- bash -c "source $W/env.sh; cd $CO; node --import tsx $W/src/tools/v2/isolated-pg.ts run $APP -- env NEXT_TELEMETRY_DISABLED=1 AFLDB_BUILD_WORKERS=4 AFLDB_STATEMENT_TIMEOUT_MS=60000 npm run build" > $W/logs/build-$d.log 2>&1
  rc=$?; echo "build $d rc=$rc"; [ $rc -eq 0 ] || continue
  serve $d-unlinked; for y in 2025 2026 2027; do revalidate $y; done;
  node $W/shots.mjs http://127.0.0.1:$PORT $d unlinked $W/screens; echo "shots $d unlinked rc=$?"
  irun node $W/sql.cjs $W/own-2025.sql
  revalidate 2025
  node $W/shots.mjs http://127.0.0.1:$PORT $d linked $W/screens; echo "shots $d linked rc=$?"
  if [ $d = classic ]; then
    irun env AFLDB_SESSION_SECRET=$AFLDB_SESSION_SECRET node $W/app-test-session.mjs $W/session.cookie
    irun node $W/sql.cjs $W/admin-2027.sql
    node $W/shots-admin.mjs http://127.0.0.1:$PORT $W/screens $W/session.cookie; echo "shots admin rc=$?"
    irun node $W/sql.cjs $W/undo-admin-2027.sql; rm -f $W/session.cookie
  fi
  stop; irun node $W/sql.cjs $W/undo-2025.sql
done
irun node $W/derived-unchanged.cjs > $W/ev/derived-after.json; diff $W/ev/derived-before.json $W/ev/derived-after.json; echo "derived diff rc=$? (only the fixtures line may differ)"
rm -f; echo "APP-DONE $(date -u +%FT%TZ)"
