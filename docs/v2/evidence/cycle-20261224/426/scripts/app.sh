# Stream J: the schema-branch build on a PRIVATE copy, loopback only (port 3825). Adapted from stream Q's app.sh.
#   bash app.sh prep     afldb_v2_j426app_test from afldb_v2_j426b122_test (seeded base + migration 122); synthetic
#                        admins and four synthetic fixture players with internal conflicts
#   bash app.sh build    production build of $J/src122 under the semaphore
#   bash app.sh run      the build on 3825: permissions, both themes, 1440 and 390, accept, history, reopen
#   bash app.sh stop <port>
source /mnt/ssd/afldb-cycle-20261224/J/scripts/env.sh
O=$E/app.txt
phase=$1
U=$E/ui; mkdir -p $U; chmod 700 $U
DB=afldb_v2_j426app_test
P=3825
echo "== app $phase $(date -u +%FT%TZ) node $(node -v)" >> $O
runin() { local db=$1; shift; (cd $J/src122 && node --import tsx tools/v2/isolated-pg.ts run "$db" -- "$@"); }
start() {  # start <db> <port> <dir> <label>
  local db=$1 port=$2 dir=$3 label=$4
  ss -H -ltn "sport = :$port" | grep -q . && { echo "port $port busy" >> $O; exit 4; }
  local secret; secret="$(head -c 48 /dev/urandom | base64 | tr -d '\n=+/')"
  ( runin $db env -u AFLDB_OWNER_DATABASE_URL -u AFLDB_TEST_DATABASE_URL -u AFLDB_TEST_IMPORT_DATABASE_URL -u AFLDB_TEST_AUTH_DATABASE_URL \
      -u AFLDB_BACKUP_DATABASE_URL AFLDB_SESSION_SECRET="$secret" AFLDB_ENV=production AFLDB_BETA_GATE=off AFLDB_WORKERS=1 \
      AFLDB_POOL_MAX=4 PORT=$port HOSTNAME=127.0.0.1 NODE_ENV=production AFLDB_BASE_URL=http://127.0.0.1:$port NEXT_TELEMETRY_DISABLED=1 \
      bash -c "cd '$dir' && exec node deploy/server-cluster.mjs" > $E/logs/server-$label.log 2>&1 & echo $! > $U/server-$port.pid )
  for i in $(seq 1 120); do curl -s -m 3 -o /dev/null -w '%{http_code}' http://127.0.0.1:$port/api/health 2>/dev/null | grep -q 200 && break; sleep 1; done
  echo "$label health $(curl -s -m 5 http://127.0.0.1:$port/api/health)" >> $O
}
tree() { local p=$1 c; for c in $(ps -o pid= --ppid "$p"); do tree "$c"; done; echo "$p"; }
stop() {  # only the process tree this script recorded for the port, never another listener
  local port=$1 root pids
  [ -f $U/server-$port.pid ] || { echo "no recorded server for $port" >> $O; return 0; }
  root=$(cat $U/server-$port.pid); pids=$(tree "$root" | tr '\n' ' ')
  echo "stopping $port tree: $pids" >> $O
  kill -TERM $pids 2>/dev/null; sleep 8
  for p in $pids; do kill -0 "$p" 2>/dev/null && kill -KILL "$p" 2>/dev/null; done
  rm -f $U/server-$port.pid
  ss -H -ltn "sport = :$port" | grep -q . && echo "WARNING $port still listening" >> $O || echo "$port free" >> $O
}
case "$phase" in
prep)
  (cd $J/src122 && step app.txt app-db IR create-db $DB --template afldb_v2_j426b122_test)
  step app.txt app-seed runin $DB env NODE_PATH=$J/src122/node_modules node $J/scripts/ui-j.cjs seed $U/br
  tail -2 $E/logs/app-seed.log >> $O
  ;;
build)
  echo "src122 head $(git -C $J/src122 rev-parse HEAD) status $(git -C $J/src122 status --porcelain | wc -l)" >> $O
  rm -f $U/br-build.ok
  step app.txt build-${BTAG:-b1} H app-build-${BTAG:-b1} bash -c "cd $J/src122 && node --import tsx tools/v2/isolated-pg.ts run $DB -- env AFLDB_ENV=production AFLDB_BUILD_TYPECHECK=off-host AFLDB_BUILD_WORKERS=1 NEXT_TELEMETRY_DISABLED=1 NODE_OPTIONS=--max-old-space-size=3072 bash -c 'cd $J/src122 && npm run build'"
  BRC=$?
  echo "build head $(git -C $J/src122 rev-parse HEAD) rc=$BRC BUILD_ID $(cat $J/src122/.next/BUILD_ID 2>/dev/null) status $(git -C $J/src122 status --porcelain | wc -l)" >> $O
  sed "s/\x1b\[[0-9;]*m//g" $E/logs/build-${BTAG:-b1}.log | grep -E "Error|error|timeout|discrepancies|Compiled|Generating" | head -12 >> $O
  [ "$BRC" = 0 ] && touch $U/br-build.ok
  exit $BRC
  ;;
run)
  [ -f $U/br-build.ok ] || { echo "run refused: no successful build" >> $O; exit 5; }
  start $DB $P $J/src122 br
  echo "unauthenticated GET discrepancies -> $(curl -s -m 20 -o /dev/null -w '%{http_code} %{redirect_url}' http://127.0.0.1:$P/admin/player-links/discrepancies)" >> $O
  step app.txt capture env NODE_PATH=$J/src122/node_modules node $J/scripts/ui-j.cjs capture $U/br http://127.0.0.1:$P
  tail -60 $U/br/ui-capture.log >> $O
  grep -ciE "error|exception" $E/logs/server-br.log | sed 's/^/server log error-ish lines: /' >> $O
  stop $P
  ;;
stop) stop "${2:?port}" ;;
*) echo "unknown phase"; exit 2 ;;
esac
echo "== app $phase done $(date -u +%FT%TZ)" >> $O
