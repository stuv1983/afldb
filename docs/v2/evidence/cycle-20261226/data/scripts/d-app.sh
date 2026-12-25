# Production-mode build of the checkout, served on loopback 3810 against ONE private copy.  d-app.sh build | start <db> | stop
source "$(dirname "$0")/d-env.sh"; PORT=3810; umask 077
case "$1" in
build) step ui-build node --import tsx tools/v2/isolated-pg.ts run "$2" -- env AFLDB_ENV=production AFLDB_BUILD_TYPECHECK=off-host AFLDB_BUILD_WORKERS=1 \
    NEXT_TELEMETRY_DISABLED=1 NODE_OPTIONS=--max-old-space-size=3072 npm run build; echo "BUILD_ID $(cat .next/BUILD_ID)" ;;
start) ss -H -ltn "sport = :$PORT" | grep -q . && { echo "port busy"; exit 4; }
  AFLDB_SESSION_SECRET=$(head -c 48 /dev/urandom | base64 | tr -d '\n=+/'); export AFLDB_SESSION_SECRET
  setsid node --import tsx tools/v2/isolated-pg.ts run "$2" -- env AFLDB_ENV=production AFLDB_BETA_GATE=off AFLDB_WORKERS=1 AFLDB_POOL_MAX=4 AFLDB_BASE_URL=http://127.0.0.1:$PORT PORT=$PORT HOSTNAME=127.0.0.1 \
    node deploy/server-cluster.mjs > $L/app.log 2>&1 < /dev/null & echo $! > $W/app.pid
  for i in $(seq 60); do curl -s -m 3 http://127.0.0.1:$PORT/api/health | grep -q ok && break; sleep 1; done; curl -s -m 5 http://127.0.0.1:$PORT/api/health; echo ;;
stop) S=$(cat $W/app.pid); for p in $(ps -o pid= --sid "$S"); do [[ $(readlink /proc/$p/cwd) == $W/src* ]] && kill -TERM $p; done; sleep 5
  for p in $(ps -o pid= --sid "$S"); do kill -KILL $p; done; ss -H -ltn "sport = :$PORT" | grep -q . && echo "STILL LISTENING" || echo "stopped"; rm -f $W/app.pid ;;
esac
