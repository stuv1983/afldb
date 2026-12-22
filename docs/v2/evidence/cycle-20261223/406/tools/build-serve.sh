#!/usr/bin/env bash
# Stream O isolated production builds and loopback servers (private cluster 55760, app ports 3660-3669 only).
# Adapted from Stream F's build-serve.sh (overnight 22-23 Dec).
#   build-serve.sh build <ws> <tag>          # Classic next build under the heavy semaphore; standalone kept in O/out/<ws>-<tag>
#   build-serve.sh start <ws>-<tag> <port>   # loopback server (1 worker) on 127.0.0.1:<port>, DB afldb_v2_oapp_test
#   build-serve.sh stop <port>
set -uo pipefail
export PATH=$HOME/.nvm/versions/node/v22.23.2/bin:$PATH
unset NODE_OPTIONS NODE_PATH
export NEXT_TELEMETRY_DISABLED=1 AFLDB_BUILD_WORKERS=4
O=/mnt/ssd/afldb-cycle-20261223/O; H=/mnt/ssd/afldb-cycle-20261223/heavy.sh
export AFLDB_V2_PG_ROOT=$O/pg AFLDB_V2_PG_PORT=55760 AFLDB_V2_PG_BIN=/usr/lib/postgresql/16/bin
DB=afldb_v2_oapp_test
mkdir -p $O/out $O/logs
[ -f $O/session.secret ] || { (umask 077; head -c 36 /dev/urandom | od -An -tx1 | tr -d ' \n' > $O/session.secret); }
export AFLDB_SESSION_SECRET="$(cat $O/session.secret)" AFLDB_ENV=development AFLDB_BETA_GATE=off AFLDB_BETA_EPOCH=1
IRB="node --import tsx $O/base/src/tools/v2/isolated-pg.ts"
case "${1:?}" in
  build)
    ws="$2"; tag="$3"
    out=$O/out/$ws-$tag; [ -e "$out" ] && { echo "REFUSE $out exists"; exit 4; }
    cd $O/$ws/src; rm -rf .next site-design.build.json
    export AFLDB_SITE_DESIGN=classic AFLDB_BASE_URL=http://127.0.0.1:3660
    echo "build $ws $tag start $(date -Is)"
    $H O:build-$ws-$tag -- bash -c "cd $O/$ws/src && $IRB run $DB -- npm run build > $O/logs/build-$ws-$tag.log 2>&1"; rc=$?
    echo "build $ws $tag end $(date -Is) rc=$rc $(tr -d '\n ' < site-design.build.json 2>/dev/null)"
    [ $rc = 0 ] || { tail -30 $O/logs/build-$ws-$tag.log; exit 1; }
    mkdir -p "$out"; cp -a .next/standalone "$out/standalone"; cp site-design.build.json .next/BUILD_ID "$out/"
    echo BUILD-DONE ;;
  start)
    name="$2"; port="$3"; case "$port" in 366[0-9]) ;; *) echo "REFUSE port"; exit 4;; esac
    if ss -ltnH "sport = :$port" | grep -q .; then echo "REFUSE port in use"; exit 4; fi
    S=$O/out/$name/standalone; [ -d "$S" ] || { echo "no build $name"; exit 4; }
    export NODE_ENV=production HOSTNAME=127.0.0.1 PORT="$port" AFLDB_WORKERS=1 AFLDB_POOL_MAX=3 AFLDB_BASE_URL=http://127.0.0.1:$port
    setsid nohup bash -c "cd $O/base/src && exec $IRB run $DB -- bash -c 'cd $S && exec node server.js'" > $O/logs/server-$port.log 2>&1 < /dev/null &
    echo $! > $O/logs/server-$port.pid
    code=000; for i in $(seq 1 90); do code=$(curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:$port/api/health" || true); [ "$code" = 200 ] && break; sleep 1; done
    echo "server $name port $port pgid $(cat $O/logs/server-$port.pid) health $code" ;;
  stop)
    port="$2"; p=$(cat $O/logs/server-$port.pid 2>/dev/null || true)
    if [ -n "$p" ]; then kill -TERM -- "-$p" 2>/dev/null || kill "$p" 2>/dev/null; echo "stopped pgid $p"; fi
    sleep 2; rm -f $O/logs/server-$port.pid; ss -ltnH "sport = :$port" | head -2 ;;
esac
