# Stream E: production build in a SEPARATE clone (never in the test checkout), on a disposable copy of the seeded base,
# loopback server, repo E2E suite. Logs to $E/$F.
#   ui.sh setup | createdb | build | start | e2e | stop       (env: UI_A app dir, UI_PORT, UI_REV, UI_APP db, UI_F log)
set -uo pipefail
source /mnt/ssd/afldb-cycle-20261223b/E/scripts/env.sh
F=${UI_F:-ui.txt}; A=${UI_A:-$V/app}; APP=${UI_APP:-afldb_v2_e23bapp_test}; BASE=afldb_v2_e23bbase_test; PORT=${UI_PORT:-3730}
REV=${UI_REV:-79c755ae62f650f020f22576d0c638261da2b0f9}; REPO=${UI_REPO:-$V/src}
[ -f $V/session.secret ] || { (umask 077; head -c 36 /dev/urandom | od -An -tx1 | tr -d ' \n' > $V/session.secret); }
export AFLDB_SESSION_SECRET="$(cat $V/session.secret)" AFLDB_ENV=development AFLDB_BETA_GATE=off AFLDB_BETA_EPOCH=1
case "${1:?}" in
setup)
  [ -e $A ] && { echo "app $A exists" >> $E/$F; exit 3; }
  git clone -q --no-checkout $REPO $A && (cd $A && git fetch -q ${UI_FETCH:-origin} ${UI_FETCH_REF:-} 2>/dev/null; git checkout -q --detach $REV) || exit 4
  echo "app $A head $(cd $A && git rev-parse HEAD) status $(cd $A && git status --porcelain | wc -l)" >> $E/$F
  (cd $A && npm ci --no-audit --no-fund > $E/logs/app-npm-ci-$PORT.log 2>&1); echo "app npm-ci rc=$?" >> $E/$F
  ;;
createdb)
  step $F create-$APP IR create-db $APP --template $BASE || exit 1
  ;;
build)
  rm -rf $A/.next $A/site-design.build.json
  export AFLDB_BASE_URL=http://127.0.0.1:$PORT
  step $F build-$PORT H build-$PORT bash -c "cd $V/src && node --import tsx tools/v2/isolated-pg.ts run $APP -- bash -c 'cd $A && npm run build'"; brc=$?
  echo "build record: $(tr -d '\n ' < $A/site-design.build.json 2>/dev/null) BUILD_ID $(cat $A/.next/BUILD_ID 2>/dev/null) rev $(cd $A && git rev-parse HEAD)" >> $E/$F
  exit $brc
  ;;
start)
  ss -ltnH "sport = :$PORT" | grep -q . && { echo "port $PORT in use" >> $E/$F; exit 4; }
  S=$A/.next/standalone
  ( export NODE_ENV=production HOSTNAME=127.0.0.1 PORT=$PORT AFLDB_WORKERS=1 AFLDB_POOL_MAX=4 AFLDB_BASE_URL=http://127.0.0.1:$PORT
    setsid nohup bash -c "cd $V/src && exec node --import tsx tools/v2/isolated-pg.ts run $APP -- bash -c 'cd $S && exec node server.js'" > $E/logs/server-$PORT.log 2>&1 < /dev/null &
    echo $! > $V/server-$PORT.pid )
  code=000; for i in $(seq 1 120); do code=$(curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:$PORT/api/health" || true); [ "$code" = 200 ] && break; sleep 1; done
  echo "server port $PORT pgid $(cat $V/server-$PORT.pid) health $code $(date -u +%FT%TZ)" >> $E/$F
  [ "$code" = 200 ]
  ;;
e2e)
  L=${UI_LABEL:-$PORT}; CFG=${UI_CONFIG:-playwright.config.ts}; mkdir -p $E/e2e
  step $F e2e-$L H e2e-$L bash -c "cd $V/src && node --import tsx tools/v2/isolated-pg.ts run $APP -- bash -c 'cd $A && AFLDB_E2E_BASE_URL=http://127.0.0.1:$PORT PLAYWRIGHT_JSON_OUTPUT_NAME=$E/reports/e2e-$L.json npx playwright test --config $CFG --reporter=list,json ${UI_ARGS:-} > $E/logs/e2e-$L.log 2>&1'; rc=\$?; cp $A/test-results/.last-run.json $E/e2e/last-run-$L.json 2>/dev/null; exit \$rc"
  node -e "const r=JSON.parse(require('fs').readFileSync('$E/reports/e2e-$L.json','utf8'));console.log('E2E $L',JSON.stringify(r.stats))" >> $E/$F 2>&1
  ;;
stop)
  p=$(cat $V/server-$PORT.pid 2>/dev/null || true)
  [ -n "$p" ] && { kill -TERM -- "-$p" 2>/dev/null || kill "$p" 2>/dev/null; }
  sleep 3; rm -f $V/server-$PORT.pid
  echo "stopped pgid $p; listener: $(ss -ltnH "sport = :$PORT" | wc -l)" >> $E/$F
  ;;
esac
