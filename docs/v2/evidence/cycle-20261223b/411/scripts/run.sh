#!/usr/bin/env bash
# Stream F (c23b): per design, select the design IN THE DISPOSABLE DB ONLY (site.frontend_design, resolver source db),
# production build (heavy.sh) of the branch checkout F/app, serve on 127.0.0.1:3720, run the browser script, stop.
# The build's statement timeout is raised to 60 s (prerender only): the shared host runs other streams' builds at the
# same time, and the first Classic build hit the 5 s serving default on a player page. The server keeps the default.
# Usage: run.sh <tag> <design>...   (NOBUILD=1 reuses the current build; KEEP=1 leaves the last server running)
set -u
source /mnt/ssd/afldb-cycle-20261223b/F/env.sh
A=afldb_v2_f411app_test
PORT=3720
TAG=$1; shift
cd $W/app
mkdir -p $W/build-logs $W/screens/$TAG $W/ev/$TAG
[ -f $W/revalidate.secret ] || (umask 077; head -c 24 /dev/urandom | base64 > $W/revalidate.secret)
for design in "$@"; do
  echo "== $design $(date -Is) at $(git rev-parse --short HEAD)"
  printf "insert into site_settings (key, value) values ('site.frontend_design', '\"%s\"'::jsonb) on conflict (key) do update set value = excluded.value returning key, value" "$design" | bash $W/q.sh $A
  rc=0
  if [ "${NOBUILD:-0}" != 1 ]; then
    HV F:build-$design -- bash -c "source $W/env.sh; cd $W/app; node --import tsx $W/src/tools/v2/isolated-pg.ts run $A -- env NEXT_TELEMETRY_DISABLED=1 AFLDB_BUILD_WORKERS=4 AFLDB_STATEMENT_TIMEOUT_MS=60000 npm run build" > $W/build-logs/$TAG-$design.log 2>&1
    rc=$?
  fi
  echo "build $design rc=$rc; record: $(cat site-design.build.json 2>/dev/null)"
  [ $rc -eq 0 ] || continue
  AFLDB_SESSION_SECRET=$(head -c 32 /dev/urandom | base64) AFLDB_REVALIDATE_SECRET=$(cat $W/revalidate.secret) \
    node --import tsx $W/src/tools/v2/isolated-pg.ts run $A -- env PORT=$PORT HOSTNAME=127.0.0.1 NODE_ENV=production node .next/standalone/server.js > $W/build-logs/$TAG-$design-server.log 2>&1 &
  for i in $(seq 1 90); do curl -s -o /dev/null http://127.0.0.1:$PORT/api/health && break; sleep 1; done
  for p in /seasons/2027/fixtures /seasons/2028/fixtures '/seasons/2027/fixtures?club=richmond' '/seasons/2027/fixtures?club=nope' /seasons/2027/fixtures/by-club /seasons/2026/fixtures /seasons/2027 /seasons /clubs/richmond; do
    echo "  $p $(curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:$PORT$p")"
  done
  node $W/shots.mjs http://127.0.0.1:$PORT $design $W/screens/$TAG $W/ev/$TAG/$design-checks.json "${SHOTS:-1}"
  echo "shots rc=$?"
  if [ "${KEEP:-0}" != 1 ]; then
    for pid in $(ss -ltnpH "sport = :$PORT" | grep -o "pid=[0-9]*" | cut -d= -f2 | sort -u); do kill $pid; done
    sleep 3
  fi
done
echo "run $TAG done $(date -Is)"
