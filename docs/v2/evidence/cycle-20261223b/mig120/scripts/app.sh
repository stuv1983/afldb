# Stream Q: application runs on PRIVATE copies, loopback only (ports 3710 a46d8917, 3711 branch build).
#   bash app.sh a46d-prep     copy the SERVING release (read-only source) to $Q/app-a46d; afldb_v2_q120app_test = the
#                             recovery-restored DEV copy (119) migrated to 120 by the runner; synthetic admin
#   bash app.sh a46d-run      the a46d8917 release on 3710 against the migrated copy; route + admin compatibility capture
#   bash app.sh br-prep       afldb_v2_q419ui_test from the rebuilt template (open backlog + birth-date issues); admin
#   bash app.sh br-build      production build of $Q/src (the branch) under the semaphore
#   bash app.sh br-run        the branch build on 3711: whitespace reason, accept, history, reopen at 1440 and 390
#   bash app.sh stop <port>   stop a server this script started (by its recorded pid tree)
source /mnt/ssd/afldb-cycle-20261223b/Q/scripts/env.sh
O=$E/app.txt
phase=$1
U=$E/ui; mkdir -p $U; chmod 700 $U
REL=$(readlink -f /home/arm/afldb-releases/current)
echo "== app $phase $(date -u +%FT%TZ) node $(node -v)" >> $O
runin() { local db=$1; shift; (cd $Q/co && node --import tsx tools/v2/isolated-pg.ts run "$db" -- "$@"); }
start() {  # start <db> <port> <dir> <label>
  local db=$1 port=$2 dir=$3 label=$4
  ss -H -ltn "sport = :$port" | grep -q . && { echo "port $port busy" >> $O; exit 4; }
  local secret; secret="$(head -c 48 /dev/urandom | base64 | tr -d '\n=+/')"
  ( runin $db env -u AFLDB_OWNER_DATABASE_URL -u AFLDB_TEST_DATABASE_URL -u AFLDB_TEST_IMPORT_DATABASE_URL -u AFLDB_TEST_AUTH_DATABASE_URL \
      -u AFLDB_BACKUP_DATABASE_URL AFLDB_SESSION_SECRET="$secret" AFLDB_ENV=${APP_ENV:-development} AFLDB_BETA_GATE=off AFLDB_WORKERS=1 \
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
a46d-prep)
  if [ ! -e $Q/app-a46d ]; then cp -a "$REL" $Q/app-a46d; fi
  echo "release copy of $(basename $REL): $(tr -d '\n ' < $Q/app-a46d/release.json | cut -c1-200)" >> $O
  (cd $Q/app-a46d && sha256sum --quiet --strict -c MANIFEST.sha256 > /dev/null 2>&1 && echo "MANIFEST verify OK" || echo "MANIFEST verify FAILED (copy)") >> $O
  find $Q/app-a46d -maxdepth 3 -name '.env*' | head -3 >> $O
  (cd $Q/co && step app.txt a46d-db IR create-db afldb_v2_q120app_test --template ${Q_A46D_TPL:-afldb_v2_q120reh_test})
  step app.txt a46d-migrate runin afldb_v2_q120app_test node --import tsx tools/db/migrate.ts --target test
  tail -3 $E/logs/a46d-migrate.log >> $O
  step app.txt a46d-roleprobe runin afldb_v2_q120app_test node $Q/scripts/roleprobe.mjs
  tail -1 $E/logs/a46d-roleprobe.log > $E/iso/roleprobe-q120app.json; cat $E/iso/roleprobe-q120app.json >> $O
  step app.txt a46d-seed runin afldb_v2_q120app_test env NODE_PATH=$Q/co/node_modules node $Q/scripts/ui-q.cjs seed $U/a46d
  tail -1 $E/logs/a46d-seed.log >> $O
  ;;
a46d-run)
  start afldb_v2_q120app_test 3710 $Q/app-a46d a46d
  step app.txt a46d-compat env NODE_PATH=$Q/co/node_modules node $Q/scripts/ui-q.cjs compat $U/a46d http://127.0.0.1:3710
  tail -30 $U/a46d/ui-compat.log >> $O
  grep -ciE "error|exception" $E/logs/server-a46d.log | sed 's/^/server log error-ish lines: /' >> $O
  stop 3710
  ;;
br-prep)
  (cd $Q/co && step app.txt br-db IR create-db afldb_v2_q419ui_test --template afldb_v2_rb_q419_test)
  step app.txt br-seed runin afldb_v2_q419ui_test env NODE_PATH=$Q/co/node_modules node $Q/scripts/ui-q.cjs seed $U/br
  tail -1 $E/logs/br-seed.log >> $O
  ;;
br-build)
  echo "src head $(git -C $Q/src rev-parse HEAD) status $(git -C $Q/src status --porcelain | wc -l)" >> $O
  step app.txt br-build H br-build bash -c "cd $Q/co && node --import tsx tools/v2/isolated-pg.ts run afldb_v2_q419ui_test -- env AFLDB_ENV=production AFLDB_BUILD_TYPECHECK=off-host AFLDB_BUILD_WORKERS=1 NEXT_TELEMETRY_DISABLED=1 NODE_OPTIONS=--max-old-space-size=3072 bash -c 'cd $Q/src && npm run build'"
  echo "BUILD_ID $(cat $Q/src/.next/BUILD_ID 2>/dev/null)" >> $O
  tail -5 $E/logs/br-build.log >> $O
  ;;
br-run)
  APP_ENV=production start afldb_v2_q419ui_test 3711 $Q/src br
  echo "unauthenticated GET discrepancies -> $(curl -s -m 20 -o /dev/null -w '%{http_code} %{redirect_url}' http://127.0.0.1:3711/admin/player-links/discrepancies)" >> $O
  step app.txt br-capture env NODE_PATH=$Q/src/node_modules node $Q/scripts/ui-q.cjs capture $U/br http://127.0.0.1:3711
  tail -40 $U/br/ui-capture.log >> $O
  stop 3711
  ;;
stop) stop "${2:?port}" ;;
*) echo "unknown phase"; exit 2 ;;
esac
echo "== app $phase done $(date -u +%FT%TZ)" >> $O
