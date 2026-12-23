# Stream P: production-mode build against a private copy, synthetic admin, Playwright evidence on 127.0.0.1:3640.
#   bash ui.sh prep | build | run | stop
source /mnt/ssd/afldb-cycle-20261223/P/scripts/env.sh
cd $P/src
U=$E/ui; mkdir -p $U; chmod 700 $U
DB=afldb_v2_p421ui_test
PORTAPP=3640
NP=$P/src/node_modules
O=$E/ui.txt
phase=$1
echo "== ui $phase $(date -u +%FT%TZ) head $(git rev-parse HEAD) node $(node -v)" >> $O
runin() { node --import tsx tools/v2/isolated-pg.ts run $DB -- "$@"; }
case "$phase" in
prep)
  IR drop-db $DB --acknowledge-destroy $DB >> $O 2>&1 || true
  step ui.txt ui-copy IR create-db $DB --template ${P421_UITPL:-afldb_v2_rb_p421_test}
  step ui.txt ui-seed runin env NODE_PATH=$NP node $P/scripts/ui-p.cjs seed $U
  tail -1 $E/logs/ui-seed.log >> $O
  ;;
build)
  step ui.txt ui-build H build node --import tsx tools/v2/isolated-pg.ts run $DB -- env AFLDB_ENV=production AFLDB_BUILD_TYPECHECK=off-host \
    AFLDB_BUILD_WORKERS=1 NEXT_TELEMETRY_DISABLED=1 NODE_OPTIONS=--max-old-space-size=3072 npm run build
  echo "BUILD_ID $(cat .next/BUILD_ID 2>/dev/null)" >> $O
  grep -n "player-links/discrepancies" $E/logs/ui-build.log | head -3 >> $O
  ;;
run)
  ss -H -ltn "sport = :$PORTAPP" | grep -q . && { echo "port $PORTAPP busy" >> $O; exit 4; }
  export AFLDB_SESSION_SECRET="$(head -c 48 /dev/urandom | base64 | tr -d '\n=+/')"
  ( runin env AFLDB_ENV=production AFLDB_WORKERS=1 PORT=$PORTAPP HOSTNAME=127.0.0.1 node deploy/server-cluster.mjs > $E/logs/ui-server.log 2>&1 & echo $! > $U/server.pid )
  for i in $(seq 1 90); do curl -s -m 3 -o /dev/null -w '%{http_code}' http://127.0.0.1:$PORTAPP/api/health 2>/dev/null | grep -q 200 && break; sleep 1; done
  echo "health $(curl -s -m 5 -o /dev/null -w '%{http_code}' http://127.0.0.1:$PORTAPP/api/health)" >> $O
  echo "unauthenticated GET discrepancies -> $(curl -s -m 20 -o /dev/null -w '%{http_code} %{redirect_url}' http://127.0.0.1:$PORTAPP/admin/player-links/discrepancies)" >> $O
  step ui.txt ui-capture env NODE_PATH=$NP node $P/scripts/ui-p.cjs ${P421_UIMODE:-capture} $U http://127.0.0.1:$PORTAPP
  cat $U/ui-capture.log >> $O
  step ui.txt ui-state runin node --import tsx $P/scripts/e2e-state.mts
  tail -1 $E/logs/ui-state.log > $E/e2e/state-ui.json
  ;;
stop)
  PID=$(ss -H -ltnp "sport = :$PORTAPP" | grep -oE "pid=[0-9]+" | head -1 | cut -d= -f2)
  if [ -n "$PID" ] && [ "$(readlink /proc/$PID/cwd)" = "$P/src" ]; then pkill -TERM -P "$PID" 2>/dev/null; kill -TERM "$PID" 2>/dev/null; sleep 12; else echo "listener not ours or absent (pid=${PID:-none})" >> $O; fi
  [ -f $U/server.pid ] && kill -TERM "$(cat $U/server.pid)" 2>/dev/null
  ss -H -ltn "sport = :$PORTAPP" | grep -q . && echo "WARNING $PORTAPP still listening" >> $O || echo "$PORTAPP free" >> $O
  ;;
*) echo "unknown phase"; exit 2 ;;
esac
echo "== ui $phase done $(date -u +%FT%TZ)" >> $O
