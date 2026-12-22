#!/usr/bin/env bash
# Stream D (AFLDB-ISSUE-411) review RD: per design, rebuild against the private app DB (heavy.sh), serve on loopback
# 127.0.0.1:3610 and recapture only the round-4 status views (shots-review.mjs). Nothing shared.
set -u
export PATH=$HOME/.nvm/versions/node/v22.23.2/bin:$PATH
unset NODE_OPTIONS NODE_PATH
W=/mnt/ssd/afldb-overnight-20261222/D
export AFLDB_V2_PG_ROOT=$W/pg AFLDB_V2_PG_PORT=55660 AFLDB_V2_PG_BIN=/usr/lib/postgresql/16/bin
DB=afldb_v2_d411app_test
PORT=3610
cd $W/src
IR() { node --import tsx tools/v2/isolated-pg.ts "$@"; }
mkdir -p $W/screens-review $W/build-logs
for design in ${DESIGNS:-classic footy-record stats-desk club-archive}; do
  echo "== $design $(date -Is)"
  /mnt/ssd/afldb-overnight-20261222/heavy.sh D:review-build-$design -- bash -c "cd $W/src && node --import tsx tools/v2/isolated-pg.ts run $DB -- env AFLDB_SITE_DESIGN=$design NEXT_TELEMETRY_DISABLED=1 AFLDB_BUILD_WORKERS=4 npm run build" > $W/build-logs/review-$design.log 2>&1
  rc=$?
  echo "build $design rc=$rc"
  [ $rc -eq 0 ] || continue
  cat site-design.build.json; echo
  export AFLDB_SESSION_SECRET=$(head -c 32 /dev/urandom | base64)
  IR run $DB -- env PORT=$PORT HOSTNAME=127.0.0.1 NODE_ENV=production node .next/standalone/server.js > $W/build-logs/review-$design-server.log 2>&1 &
  server=$!
  for i in $(seq 1 60); do curl -s -o /dev/null http://127.0.0.1:$PORT/ && break; sleep 1; done
  echo "  /seasons/2027/fixtures $(curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:$PORT/seasons/2027/fixtures)"
  node $W/shots-review.mjs http://127.0.0.1:$PORT $design $W/screens-review
  for pid in $(ss -ltnpH "sport = :$PORT" | grep -o "pid=[0-9]*" | cut -d= -f2 | sort -u); do kill $pid; done
  wait $server 2>/dev/null
  for i in $(seq 1 20); do curl -s -o /dev/null http://127.0.0.1:$PORT/ || break; sleep 1; done
  unset AFLDB_SESSION_SECRET
done
echo "done $(date -Is)"
