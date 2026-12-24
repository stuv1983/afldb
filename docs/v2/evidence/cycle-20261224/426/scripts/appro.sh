# Stream J (review RJ F4): the READ-ONLY variant claude/c24-426b ships, on a PRIVATE copy, loopback only (port 3826).
#   bash appro.sh prep     afldb_v2_j426ro_test from afldb_v2_j426base_test (seeded base, ledger 120); synthetic admins
#                          and the four synthetic fixture players (ui-ro.cjs seed = ui-j.cjs seed)
#   bash appro.sh build    production build of $J/src (detached at the claude/c24-426b head) under the semaphore
#   bash appro.sh run      the build on 3826: permissions, both themes, 1440 and 390, open and resolved views
#   bash appro.sh drop     drop afldb_v2_j426ro_test
source /mnt/ssd/afldb-cycle-20261224/J/scripts/env.sh
O=$E/appro.txt
phase=$1
U=$E/ui-ro; mkdir -p $U; chmod 700 $U
DB=afldb_v2_j426ro_test
P=3826
echo "== appro $phase $(date -u +%FT%TZ) node $(node -v) src head $(git -C $J/src rev-parse HEAD) status $(git -C $J/src status --porcelain | wc -l)" >> $O
runin() { local db=$1; shift; (cd $J/src && node --import tsx tools/v2/isolated-pg.ts run "$db" -- "$@"); }
tree() { local p=$1 c; for c in $(ps -o pid= --ppid "$p"); do tree "$c"; done; echo "$p"; }
case "$phase" in
prep)
  (cd $J/src && step appro.txt ro-db IR create-db $DB --template afldb_v2_j426base_test)
  step appro.txt ro-seed runin $DB env NODE_PATH=$J/src/node_modules node $J/scripts/ui-ro.cjs seed $U/br
  tail -2 $E/logs/ro-seed.log >> $O
  ;;
build)
  rm -f $U/br-build.ok
  step appro.txt ro-build H ro-build bash -c "cd $J/src && node --import tsx tools/v2/isolated-pg.ts run $DB -- env AFLDB_ENV=production AFLDB_BUILD_TYPECHECK=off-host AFLDB_BUILD_WORKERS=1 NEXT_TELEMETRY_DISABLED=1 NODE_OPTIONS=--max-old-space-size=3072 bash -c 'cd $J/src && npm run build'"
  BRC=$?
  echo "build head $(git -C $J/src rev-parse HEAD) rc=$BRC BUILD_ID $(cat $J/src/.next/BUILD_ID 2>/dev/null) status $(git -C $J/src status --porcelain | wc -l)" >> $O
  sed "s/\x1b\[[0-9;]*m//g" $E/logs/ro-build.log | grep -E "Error|error|timeout|Compiled|Generating" | head -12 >> $O
  [ "$BRC" = 0 ] && touch $U/br-build.ok
  exit $BRC
  ;;
run)
  [ -f $U/br-build.ok ] || { echo "run refused: no successful build" >> $O; exit 5; }
  ss -H -ltn "sport = :$P" | grep -q . && { echo "port $P busy" >> $O; exit 4; }
  secret="$(head -c 48 /dev/urandom | base64 | tr -d '\n=+/')"
  ( runin $DB env -u AFLDB_OWNER_DATABASE_URL -u AFLDB_TEST_DATABASE_URL -u AFLDB_TEST_IMPORT_DATABASE_URL -u AFLDB_TEST_AUTH_DATABASE_URL \
      -u AFLDB_BACKUP_DATABASE_URL AFLDB_SESSION_SECRET="$secret" AFLDB_ENV=production AFLDB_BETA_GATE=off AFLDB_WORKERS=1 \
      AFLDB_POOL_MAX=4 PORT=$P HOSTNAME=127.0.0.1 NODE_ENV=production AFLDB_BASE_URL=http://127.0.0.1:$P NEXT_TELEMETRY_DISABLED=1 \
      bash -c "cd '$J/src' && exec node deploy/server-cluster.mjs" > $E/logs/server-ro.log 2>&1 & echo $! > $U/server-$P.pid )
  for i in $(seq 1 120); do curl -s -m 3 -o /dev/null -w '%{http_code}' http://127.0.0.1:$P/api/health 2>/dev/null | grep -q 200 && break; sleep 1; done
  echo "health $(curl -s -m 5 http://127.0.0.1:$P/api/health)" >> $O
  echo "unauthenticated GET discrepancies -> $(curl -s -m 20 -o /dev/null -w '%{http_code} %{redirect_url}' http://127.0.0.1:$P/admin/player-links/discrepancies)" >> $O
  step appro.txt ro-capture env NODE_PATH=$J/src/node_modules node $J/scripts/ui-ro.cjs ro $U/br http://127.0.0.1:$P
  grep -E " ro (anonymous|plain|ro |views)" $U/br/ui-ro.log | sed 's/^[^ ]* ro //' >> $O
  grep -ciE "error|exception" $E/logs/server-ro.log | sed 's/^/server log error-ish lines: /' >> $O
  root=$(cat $U/server-$P.pid); pids=$(tree "$root" | tr '\n' ' ')
  echo "stopping $P tree: $pids" >> $O
  kill -TERM $pids 2>/dev/null; sleep 8
  for p in $pids; do kill -0 "$p" 2>/dev/null && kill -KILL "$p" 2>/dev/null; done; rm -f $U/server-$P.pid
  ss -H -ltn "sport = :$P" | grep -q . && echo "WARNING $P still listening" >> $O || echo "$P free" >> $O
  ;;
drop) (cd $J/src && step appro.txt ro-drop IR drop-db $DB --acknowledge-destroy $DB) ;;
*) echo "unknown phase"; exit 2 ;;
esac
echo "== appro $phase done $(date -u +%FT%TZ)" >> $O
