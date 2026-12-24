# Stream J: the layout re-check (ui-j.cjs fit) on the same private build and copy, port 3825; nothing is changed.
source /mnt/ssd/afldb-cycle-20261224/J/scripts/env.sh
O=$E/app.txt; U=$E/ui; DB=afldb_v2_j426app_test; P=3825
echo "== appfit $(date -u +%FT%TZ)" >> $O
runin() { local db=$1; shift; (cd $J/src122 && node --import tsx tools/v2/isolated-pg.ts run "$db" -- "$@"); }
ss -H -ltn "sport = :$P" | grep -q . && { echo "port $P busy" >> $O; exit 4; }
[ -f $U/br-build.ok ] || { echo "no build" >> $O; exit 5; }
secret="$(head -c 48 /dev/urandom | base64 | tr -d '\n=+/')"
( runin $DB env -u AFLDB_OWNER_DATABASE_URL -u AFLDB_TEST_DATABASE_URL -u AFLDB_TEST_IMPORT_DATABASE_URL -u AFLDB_TEST_AUTH_DATABASE_URL \
    -u AFLDB_BACKUP_DATABASE_URL AFLDB_SESSION_SECRET="$secret" AFLDB_ENV=production AFLDB_BETA_GATE=off AFLDB_WORKERS=1 \
    AFLDB_POOL_MAX=4 PORT=$P HOSTNAME=127.0.0.1 NODE_ENV=production AFLDB_BASE_URL=http://127.0.0.1:$P NEXT_TELEMETRY_DISABLED=1 \
    bash -c "cd '$J/src122' && exec node deploy/server-cluster.mjs" > $E/logs/server-fit.log 2>&1 & echo $! > $U/server-$P.pid )
for i in $(seq 1 120); do curl -s -m 3 -o /dev/null -w '%{http_code}' http://127.0.0.1:$P/api/health 2>/dev/null | grep -q 200 && break; sleep 1; done
step app.txt fit env NODE_PATH=$J/src122/node_modules node $J/scripts/ui-j.cjs fit $U/br http://127.0.0.1:$P
grep " fit " $U/br/ui-fit.log | tail -9 >> $O
tree() { local p=$1 c; for c in $(ps -o pid= --ppid "$p"); do tree "$c"; done; echo "$p"; }
root=$(cat $U/server-$P.pid); pids=$(tree "$root" | tr '\n' ' '); kill -TERM $pids 2>/dev/null; sleep 8
for p in $pids; do kill -0 "$p" 2>/dev/null && kill -KILL "$p" 2>/dev/null; done; rm -f $U/server-$P.pid
ss -H -ltn "sport = :$P" | grep -q . && echo "WARNING $P still listening" >> $O || echo "$P free" >> $O
echo "== appfit done $(date -u +%FT%TZ)" >> $O
