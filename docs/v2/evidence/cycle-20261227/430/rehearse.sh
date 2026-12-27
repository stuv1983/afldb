#!/usr/bin/env bash
# AFLDB-ISSUE-430, cycle c1227, on streamanator without sudo: invite links and logs, application side and proxy side, and the move of an
# administrator to a new address. The live Caddy is only read (its configuration file); a private one runs on loopback.
#   W=<workspace> rehearse.sh <build: base|head> <proxy: dev-live|dev-patched|prod-before|prod-patched>
# Needs $W/out/{base,head}/standalone (gate-on Classic builds of b5fcd051 and of the branch) and $W/src (the branch, npm ci).
set -uo pipefail
B="$1"; P="$2"; W="${W:?workspace}"; E="$(cd "$(dirname "$0")" && pwd)"; REPO="$W/src"; C="$W/run/$B-$P"; DB="afldb_v2_sec${B}${P//-/}_test"
APP=3755; PROXY=3757; ADMIN=3758; LEAKS="$REPO/docs/v2/evidence/cycle-20261226/430/leaks.mjs"
export AFLDB_V2_PG_ROOT=$W/pg AFLDB_V2_PG_PORT=55810 AFLDB_V2_PG_BIN=/usr/lib/postgresql/16/bin XDG_DATA_HOME="$W/xdg" XDG_CONFIG_HOME="$W/xdg"
export AFLDB_SESSION_SECRET="$(cat "$W/session.secret")" AFLDB_ENV=development AFLDB_BETA_GATE=on AFLDB_BETA_EPOCH=1 AFLDB_BASE_URL=http://127.0.0.1:$PROXY
umask 077; rm -rf "$C"; mkdir -p "$C/logs"; cd "$REPO"
IR() { node --import tsx tools/v2/isolated-pg.ts "$@"; }
case "$P" in
  dev-live) cp /etc/caddy/Caddyfile "$C/Caddyfile" ;;
  dev-patched) cp /etc/caddy/Caddyfile "$C/Caddyfile"; patch --quiet --fuzz=0 "$C/Caddyfile" deploy/host-policy/dev-caddy-log-filter.patch || exit 1 ;;
  prod-*) git show 3439bb3f:deploy/Caddyfile.production > "$C/Caddyfile" # the version that prod-caddy-log-filter.patch is made for
    [[ "$P" == prod-before ]] || patch --quiet --fuzz=0 "$C/Caddyfile" deploy/host-policy/prod-caddy-log-filter.patch || exit 1 ;;
esac
caddy adapt --config "$C/Caddyfile" --adapter caddyfile > "$C/adapted.json" 2> "$C/adapt.err" || exit 1
node "$E/iso-config.mjs" "$C/adapted.json" "$C/iso.json" $PROXY $ADMIN $APP "$C/logs" || exit 1
IR create-db "$DB" --template afldb_v2_secschema_test > "$C/db.log" 2>&1 || { tail -3 "$C/db.log"; exit 1; }
openssl rand -hex 16 > "$C/pw"; read -r AFLDB_ADMIN_PASSWORD < "$C/pw"; export AFLDB_ADMIN_PASSWORD
IR run "$DB" -- node_modules/.bin/tsx tools/admin/create-admin.ts zqold@example.invalid super_admin > "$C/create.out" 2>&1 || { echo "create-admin failed"; exit 1; }
KEY="$(sed -n 's/^  Secret (to paste) : //p' "$C/create.out")" node -e 'const e=process.env;require("fs").writeFileSync(process.argv[1],JSON.stringify({old:{email:"zqold@example.invalid",password:e.AFLDB_ADMIN_PASSWORD,key:e.KEY},secrets:[e.AFLDB_ADMIN_PASSWORD,e.KEY]}))' "$C/state.json"
unset AFLDB_ADMIN_PASSWORD
NODE_ENV=production HOSTNAME=127.0.0.1 PORT=$APP AFLDB_WORKERS=1 AFLDB_POOL_MAX=3 setsid nohup node --import tsx tools/v2/isolated-pg.ts run "$DB" -- bash -c "cd '$W/out/$B/standalone' && exec node server.js" > "$C/app.log" 2>&1 < /dev/null & apid=$!
setsid nohup caddy run --config "$C/iso.json" > "$C/caddy.err" 2>&1 < /dev/null & cpid=$!
stop() { kill -TERM -- "-$apid" "-$cpid" 2>/dev/null; for _ in $(seq 20); do ss -ltnH "sport = :$APP or sport = :$PROXY or sport = :$ADMIN" | grep -q . || return; sleep 0.5; done; echo "a port is still open"; }
trap stop EXIT
for _ in $(seq 120); do [[ "$(curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:$PROXY/api/health")" == 200 ]] && break; sleep 0.5; done
IR run "$DB" -- node "$E/move-login.mjs" "http://127.0.0.1:$PROXY" "$C/state.json" "$B" > "$C/journey.txt" 2>&1; rc=$?
grep -E '^(FAIL|INFO|TOTAL|.*Error)' "$C/journey.txt"
curl -s -o /dev/null "http://127.0.0.1:$PROXY/api/health"; sleep 1
hits=0
for log in "$C"/logs/*.log "$C/caddy.err"; do [[ -s "$log" ]] || continue
  n="$(node "$LEAKS" "$log" 0 "$C/state.json" "$C/leaks-$(basename "$log").txt")"; hits=$((hits + n))
  echo "LOG $B $P $(basename "$log"): $(wc -l < "$log") lines, $n hold a secret value, in: $(node -e 'const t=require("fs").readFileSync(process.argv[1],"utf8");console.log(Object.entries(JSON.parse(t.slice(0,t.indexOf("\n}")+2)).fields).map((f)=>f.join(" ")).join(", ")||"none")' "$C/leaks-$(basename "$log").txt")"
done
echo "APP $B $P application output: $(node -e 'const f=require("fs"),s=JSON.parse(f.readFileSync(process.argv[1])).secrets;console.log(f.readFileSync(process.argv[2],"utf8").split("\n").filter(l=>s.some(x=>l.includes(x))).length)' "$C/state.json" "$C/app.log") lines hold a secret value"
echo "RESULT $B $P journey rc=$rc proxy log lines with a secret=$hits"
exit $rc
