#!/usr/bin/env bash
# Stream 406 (cycle 24 Dec 2026 b, c1226) isolated production builds and loopback servers on streamanator. Private cluster
# 55950, app ports 3830-3849 only, database afldb_v2_s406app_test (a copy of the seeded, bridged base). Adapted from the
# cycle 23 Dec (b) stream A script.
#   build-serve.sh build <ws> <design> <tag>          # next build (AFLDB_SITE_DESIGN=<design>) under the heavy semaphore;
#                                                     # standalone kept in A/out/<ws>-<design>-<tag>
#   build-serve.sh start <ws>-<design>-<tag> <port>   # loopback server (1 worker) on 127.0.0.1:<port>
#   build-serve.sh stop <port>
set -uo pipefail
export PATH=$HOME/.nvm/versions/node/v22.23.2/bin:$PATH
unset NODE_OPTIONS NODE_PATH
export NEXT_TELEMETRY_DISABLED=1 AFLDB_BUILD_WORKERS=4
A=/mnt/ssd/afldb-cycle-20261226/406; H=/mnt/ssd/afldb-cycle-20261226/heavy.sh
export AFLDB_V2_PG_ROOT=$A/pg AFLDB_V2_PG_PORT=55950 AFLDB_V2_PG_BIN=/usr/lib/postgresql/16/bin
DB=afldb_v2_s406app_test
mkdir -p $A/out $A/logs
[ -f $A/session.secret ] || { (umask 077; head -c 36 /dev/urandom | od -An -tx1 | tr -d ' \n' > $A/session.secret); }
export AFLDB_SESSION_SECRET="$(cat $A/session.secret)" AFLDB_ENV=development AFLDB_BETA_GATE=off AFLDB_BETA_EPOCH=1
IRB="node --import tsx $A/base/src/tools/v2/isolated-pg.ts"
case "${1:?}" in
  build)
    ws="$2"; design="$3"; tag="$4"
    out=$A/out/$ws-$design-$tag; [ -e "$out" ] && { echo "REFUSE $out exists"; exit 4; }
    cd $A/$ws/src || exit 4
    rm -rf .next site-design.build.json
    export AFLDB_SITE_DESIGN=$design AFLDB_BASE_URL=http://127.0.0.1:3830 AFLDB_STATEMENT_TIMEOUT_MS=30000
    echo "build $ws $design $tag start $(date -Is) head $(git rev-parse --short HEAD)"
    # AFLDB_406_IN_SLOT=1: the caller already holds a heavy slot (build-all.sh)
    [ "${AFLDB_406_IN_SLOT:-}" = 1 ] && H=env || H="$H 406:build-$ws-$design-$tag --"
    $H bash -c "cd $A/$ws/src && $IRB run $DB -- npm run build > $A/logs/build-$ws-$design-$tag.log 2>&1"; rc=$?
    echo "build $ws $design $tag end $(date -Is) rc=$rc $(tr -d '\n ' < site-design.build.json 2>/dev/null)"
    [ $rc = 0 ] || { tail -30 $A/logs/build-$ws-$design-$tag.log; exit 1; }
    mkdir -p "$out"; cp -a .next/standalone "$out/standalone"; cp site-design.build.json .next/BUILD_ID "$out/"
    git rev-parse HEAD > "$out/HEAD"; git status --porcelain > "$out/STATUS"
    echo BUILD-DONE ;;
  start)
    name="$2"; port="$3"; case "$port" in 383[0-9]|384[0-9]) ;; *) echo "REFUSE port"; exit 4;; esac
    if ss -ltnH "sport = :$port" | grep -q .; then echo "REFUSE port in use"; exit 4; fi
    S=$A/out/$name/standalone; [ -d "$S" ] || { echo "no build $name"; exit 4; }
    export NODE_ENV=production HOSTNAME=127.0.0.1 PORT="$port" AFLDB_WORKERS=1 AFLDB_POOL_MAX=3 AFLDB_BASE_URL=http://127.0.0.1:$port
    setsid nohup bash -c "cd $A/base/src && exec $IRB run $DB -- bash -c 'cd $S && exec node server.js'" > $A/logs/server-$port.log 2>&1 < /dev/null &
    echo $! > $A/logs/server-$port.pid
    code=000; for i in $(seq 1 90); do code=$(curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:$port/api/health" || true); [ "$code" = 200 ] && break; sleep 1; done
    echo "server $name port $port pgid $(cat $A/logs/server-$port.pid) health $code" ;;
  stop)
    port="$2"; p=$(cat $A/logs/server-$port.pid 2>/dev/null || true)
    if [ -n "$p" ]; then kill -TERM -- "-$p" 2>/dev/null || kill "$p" 2>/dev/null; echo "stopped pgid $p"; fi
    sleep 2; rm -f $A/logs/server-$port.pid; ss -ltnH "sport = :$port" | head -2 ;;
esac
