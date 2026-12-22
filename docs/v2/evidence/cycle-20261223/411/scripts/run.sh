#!/usr/bin/env bash
# Stream X (ISSUE-411): per design, select the design IN THE DISPOSABLE DB ONLY (site.frontend_design, resolver source
# db), production build (heavy.sh), serve the standalone server on 127.0.0.1:3650, run checks + screenshots, stop.
# Usage: run.sh <tag> <design>...   (env SHOTS=0 to skip screenshots, KEEP=1 to leave the last server running)
set -u
source /mnt/ssd/afldb-cycle-20261223/X/env.sh
A=afldb_v2_x411app_test
PORT=3650
TAG=$1; shift
cd $W/src
mkdir -p $W/build-logs $W/screens/$TAG $W/ev/$TAG
for design in "$@"; do
  echo "== $design $(date -Is) at $(git rev-parse --short HEAD)"
  printf "insert into site_settings (key, value) values ('site.frontend_design', '\"%s\"'::jsonb) on conflict (key) do update set value = excluded.value returning key, value" "$design" | bash $W/q.sh $A
  [ "${NOBUILD:-0}" = 1 ] || HV X:build-$design -- bash -c "source $W/env.sh; cd $W/src; node --import tsx tools/v2/isolated-pg.ts run $A -- env NEXT_TELEMETRY_DISABLED=1 AFLDB_BUILD_WORKERS=4 npm run build" > $W/build-logs/$TAG-$design.log 2>&1
  rc=$?
  echo "build $design rc=$rc; record: $(cat site-design.build.json 2>/dev/null)"
  [ $rc -eq 0 ] || continue
  AFLDB_SESSION_SECRET=$(head -c 32 /dev/urandom | base64) AFLDB_REVALIDATE_SECRET=$(cat $W/revalidate.secret) \
    IR run $A -- env PORT=$PORT HOSTNAME=127.0.0.1 NODE_ENV=production ${SERVER_ENV:-} node .next/standalone/server.js > $W/build-logs/$TAG-$design-server.log 2>&1 &
  for i in $(seq 1 90); do curl -s -o /dev/null http://127.0.0.1:$PORT/api/health && break; sleep 1; done
  for p in /seasons/2027/fixtures /seasons/2026/fixtures /seasons/2025/fixtures /seasons/2099/fixtures /seasons/2027 /clubs/carlton /aflw; do
    echo "  $p $(curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:$PORT$p)"
  done
  node $W/checks.mjs http://127.0.0.1:$PORT $design $W/ev/$TAG/$design-checks.json $W/ev/expected.json
  [ "${SHOTS:-1}" = 1 ] && node $W/shots.mjs http://127.0.0.1:$PORT $design $W/screens/$TAG $W/views.json
  [ "$design" = classic ] && [ -f $W/accuracy.mjs ] && node $W/accuracy.mjs http://127.0.0.1:$PORT $W/ev/$TAG/accuracy.json
  if [ "${KEEP:-0}" != 1 ]; then
    for pid in $(ss -ltnpH "sport = :$PORT" | grep -o "pid=[0-9]*" | cut -d= -f2 | sort -u); do kill $pid; done
    sleep 3
  fi
done
echo "run $TAG done $(date -Is)"
