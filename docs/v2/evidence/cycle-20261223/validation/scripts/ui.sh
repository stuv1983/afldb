# Stream V: production build of the candidate in a SEPARATE clone ($V/app; the test checkout is never built in), on a
# fresh disposable copy of the seeded base with no stored design (the default must resolve Classic from the db), a
# loopback server on 127.0.0.1:3672, route smoke, synthetic admin, repo E2E suite, keyboard walks (public, admin 406,
# Firefox /search 407). Logs to $E/ui.txt.
#   ui.sh setup | build | start | smoke | admin | e2e | probes | stop
set -uo pipefail
source /mnt/ssd/afldb-cycle-20261223/M/V/scripts/env.sh
F=${UI_F:-ui.txt}; A=${UI_A:-$V/app}; APP=afldb_v2_vc23app_test; BASE=afldb_v2_vc23base_test; PORT=${UI_PORT:-3672}; REV=${UI_REV:-570c90cc23c6686b668acface1d8c20ac2a8e6ac}
export NEXT_TELEMETRY_DISABLED=1 AFLDB_BUILD_WORKERS=4 PLAYWRIGHT_BROWSERS_PATH=$V/pw-browsers
[ -f $V/session.secret ] || { (umask 077; head -c 36 /dev/urandom | od -An -tx1 | tr -d ' \n' > $V/session.secret); }
export AFLDB_SESSION_SECRET="$(cat $V/session.secret)" AFLDB_ENV=development AFLDB_BETA_GATE=off AFLDB_BETA_EPOCH=1
IRA() { (cd $V/src && node --import tsx tools/v2/isolated-pg.ts "$@"); }
case "${1:?}" in
setup)
  [ -e $A ] && { echo "app exists" >> $E/$F; exit 3; }
  git clone -q --no-checkout $V/in/integ.bundle $A && (cd $A && git checkout -q --detach $REV)
  echo "app head $(cd $A && git rev-parse HEAD) status $(cd $A && git status --porcelain | wc -l)" >> $E/$F
  (cd $A && npm ci --no-audit --no-fund > $E/logs/app-npm-ci-$PORT.log 2>&1); echo "app npm-ci rc=$?" >> $E/$F
  (cd $A && npx playwright --version) >> $E/$F 2>&1
  (cd $A && npx playwright install chromium firefox > $E/logs/pw-install-$PORT.log 2>&1); echo "pw-install rc=$? $(ls $V/pw-browsers | tr '\n' ' ')" >> $E/$F
  ;;
build)
  if [ -z "${UI_REUSE_DB:-}" ]; then step $F create-app IR create-db $APP --template $BASE || exit 1; fi
  step $F design-rows IR run $APP -- node -e "const s=require('postgres')(process.env.AFLDB_TEST_DATABASE_URL,{max:1});s.unsafe(\"SELECT count(*)::int AS n FROM site_settings WHERE key = 'site.frontend_design'\").then(r=>{console.log('stored design rows',r[0].n);return s.end()})"
  cat $E/logs/design-rows.log >> $E/$F
  rm -rf $A/.next $A/site-design.build.json
  step $F resolve-check IRA run $APP -- bash -c "cd $A && node --import tsx tools/build/resolve-site-design.ts --check"
  tail -1 $E/logs/resolve-check.log >> $E/$F
  export AFLDB_BASE_URL=http://127.0.0.1:$PORT
  step $F build-$PORT H build-$PORT bash -c "cd $V/src && node --import tsx tools/v2/isolated-pg.ts run $APP -- bash -c 'cd $A && npm run build'"
  echo "build record: $(tr -d '\n ' < $A/site-design.build.json 2>/dev/null) BUILD_ID $(cat $A/.next/BUILD_ID 2>/dev/null)" >> $E/$F
  grep -E "Compiled|Generating static|error|Error" $E/logs/build-$PORT.log | head -8 >> $E/$F
  ;;
start)
  ss -ltnH "sport = :$PORT" | grep -q . && { echo "port $PORT in use" >> $E/$F; exit 4; }
  S=$A/.next/standalone
  ( export NODE_ENV=production HOSTNAME=127.0.0.1 PORT=$PORT AFLDB_WORKERS=1 AFLDB_POOL_MAX=4 AFLDB_BASE_URL=http://127.0.0.1:$PORT
    setsid nohup bash -c "cd $V/src && exec node --import tsx tools/v2/isolated-pg.ts run $APP -- bash -c 'cd $S && exec node server.js'" > $E/logs/server-$PORT.log 2>&1 < /dev/null &
    echo $! > $V/server-$PORT.pid )
  code=000; for i in $(seq 1 120); do code=$(curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:$PORT/api/health" || true); [ "$code" = 200 ] && break; sleep 1; done
  echo "server port $PORT pgid $(cat $V/server-$PORT.pid) health $code $(date -u +%FT%TZ)" >> $E/$F
  ;;
smoke)
  B=http://127.0.0.1:$PORT
  P1=$(curl -s $B/players | grep -o 'href="/players/[a-z0-9-]*-[0-9]*"' | head -1 | sed 's/href="//;s/"//')
  C1=/clubs/footscray
  for r in / /api/health /seasons /seasons/2026 /seasons/2027 /seasons/2026/fixtures /seasons/2027/fixtures "$P1" /players/haydn-bunton-1466 $C1 /clubs/fitzroy "/search?q=" "/search?q=Bontempelli" /records /admin /admin/login /no-such-page-v23; do
    o=$(curl -s -o $E/logs/smoke-body.tmp -w '%{http_code} %{redirect_url} %{size_download} %{time_total}' "$B$r"); d=$(grep -o 'data-site-design="[a-z-]*"' $E/logs/smoke-body.tmp | head -1)
    echo "SMOKE $r -> $o $d" >> $E/$F
  done
  rm -f $E/logs/smoke-body.tmp
  grep -ci "error" $E/logs/server-$PORT.log | sed 's/^/server log error lines: /' >> $E/$F
  ;;
admin)
  umask 077; D=$V/admin-cred; mkdir -p $D
  [ -s $D/password ] || head -c 24 /dev/urandom | od -An -tx1 | tr -d ' \n' > $D/password
  echo "probe-v-cycle@example.invalid" > $D/email
  ( export AFLDB_ADMIN_PASSWORD="$(cat $D/password)"; IRA run $APP -- node --import tsx tools/admin/create-admin.ts "$(cat $D/email)" super_admin > $D/create.out 2>&1 ); echo "create-admin rc=$?" >> $E/$F
  grep -o "Secret (to paste) : [A-Z2-7]*" $D/create.out | awk '{print $NF}' > $D/totp; rm -f $D/create.out
  [ -s $D/totp ] && echo "ADMIN READY (synthetic, disposable DB $APP; secret captured 0600, not printed)" >> $E/$F
  ;;
e2e)
  mkdir -p $E/e2e
  step $F e2e-$PORT H e2e-$PORT bash -c "cd $A && AFLDB_E2E_BASE_URL=http://127.0.0.1:$PORT npx playwright test --config playwright.config.ts --reporter=list,json > $E/logs/e2e-list-$PORT.log 2> $E/logs/e2e-stderr-$PORT.log; rc=\$?; cp test-results/.last-run.json $E/e2e/last-run-$PORT.json 2>/dev/null; exit \$rc"
  grep -E '"(expected|unexpected|skipped|flaky)":' $E/logs/e2e-list-$PORT.log | tail -4 >> $E/$F
  ;;
probes)
  mkdir -p $E/probes $E/shots; PR="node $V/scripts/v-probe.cjs $A $PORT"
  for eng in chromium firefox; do
    step $F probe-search-$eng $PR $E/probes/search-$eng.json search-$eng --mode search --engine $eng --widths 390,1440 --term Smith --type Smi --shots $E/shots
    step $F probe-walk-$eng $PR $E/probes/walk-$eng.json walk-$eng --mode walk --engine $eng --widths 390,1440 --routes /,/seasons/2026,/clubs/footscray --steps 40
    step $F probe-admin-$eng $PR $E/probes/admin-$eng.json admin-$eng --mode admin --engine $eng --widths 390,1440 --admin-dir $V/admin-cred --routes /admin,/admin/settings,/admin/player-links/discrepancies,/admin/audit --steps 40 --shots $E/shots
    tail -1 $E/logs/probe-search-$eng.log $E/logs/probe-walk-$eng.log $E/logs/probe-admin-$eng.log >> $E/$F
  done
  ;;
stop)
  p=$(cat $V/server-$PORT.pid 2>/dev/null || true)
  [ -n "$p" ] && { kill -TERM -- "-$p" 2>/dev/null || kill "$p" 2>/dev/null; }
  sleep 3; rm -f $V/server-$PORT.pid
  echo "stopped pgid $p; listener: $(ss -ltnH "sport = :$PORT" | wc -l)" >> $E/$F
  ;;
esac
