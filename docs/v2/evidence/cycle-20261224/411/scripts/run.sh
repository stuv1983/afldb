#!/usr/bin/env bash
# Stream F (c24): per design, select the design IN THE DISPOSABLE DB ONLY (site.frontend_design), production build
# (heavy.sh) of the branch checkout F/app, serve on 127.0.0.1:3800, run shots-c24.mjs, stop the server.
# The build's statement timeout is raised to 60 s (prerender only, shared host); the server keeps the default.
# Usage: run.sh <tag> <design>...   (NOBUILD=1 reuses the current build; SHOTS=0 checks only)
set -u
source /mnt/ssd/afldb-cycle-20261224/F/env.sh
PORT=3800
TAG=$1; shift
CO=${CO:-$W/app}; cd $CO   # checkout to build and serve
mkdir -p $W/build-logs $W/screens/$TAG $W/ev/$TAG
[ -f $W/revalidate.secret ] || (umask 077; head -c 24 /dev/urandom | base64 > $W/revalidate.secret)
q() { IR run $APP -- node -e "
const s=require('postgres')(process.env.AFLDB_TEST_DATABASE_URL,{max:1,onnotice:()=>{}});
(async()=>{const [d]=await s\`select current_database() db\`; if(d.db!=='$APP') throw new Error('wrong db '+d.db);
const r=await s.unsafe(require('fs').readFileSync(0,'utf8')); for (const row of r) console.log(JSON.stringify(row)); await s.end();})().catch(e=>{console.error('ERR',e.message);process.exit(1)})" 2>&1 | grep -v '^isolated-pg: '; }
for design in "$@"; do
  echo "== $design $(date -Is) at $(git rev-parse --short HEAD)"
  printf "insert into site_settings (key, value) values ('site.frontend_design', '\"%s\"'::jsonb) on conflict (key) do update set value = excluded.value returning key, value" "$design" | q
  rc=0
  if [ "${NOBUILD:-0}" != 1 ]; then
    HV F:build-$design -- bash -c "source $W/env.sh; cd $CO; node --import tsx $W/src/tools/v2/isolated-pg.ts run $APP -- env NEXT_TELEMETRY_DISABLED=1 AFLDB_BUILD_WORKERS=4 AFLDB_STATEMENT_TIMEOUT_MS=60000 npm run build" > $W/build-logs/$TAG-$design.log 2>&1
    rc=$?
  fi
  echo "build $design rc=$rc; record: $(cat site-design.build.json 2>/dev/null)"
  [ $rc -eq 0 ] || continue
  AFLDB_SESSION_SECRET=$(head -c 32 /dev/urandom | base64) AFLDB_REVALIDATE_SECRET=$(cat $W/revalidate.secret) \
    node --import tsx $W/src/tools/v2/isolated-pg.ts run $APP -- env PORT=$PORT HOSTNAME=127.0.0.1 NODE_ENV=production node .next/standalone/server.js > $W/build-logs/$TAG-$design-server.log 2>&1 &
  for i in $(seq 1 90); do curl -s -o /dev/null http://127.0.0.1:$PORT/api/health && break; sleep 1; done
  for p in /seasons/2027/fixtures '/seasons/2027/fixtures?club=richmond' /seasons/2026/fixtures /clubs/richmond /seasons; do
    echo "  $p $(curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:$PORT$p")"
  done
  node $W/shots-c24.mjs http://127.0.0.1:$PORT $design $W/screens/$TAG $W/ev/$TAG/$design-checks.json - "${SHOTS:-1}"
  echo "shots rc=$?"
  for pid in $(ss -ltnpH "sport = :$PORT" | grep -o "pid=[0-9]*" | cut -d= -f2 | sort -u); do kill $pid; done
  sleep 3
done
echo "run $TAG done $(date -Is)"
