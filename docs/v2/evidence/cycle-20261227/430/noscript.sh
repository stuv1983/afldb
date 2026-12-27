#!/usr/bin/env bash
# AFLDB-ISSUE-430, cycle c1227: runs noscript.mjs directly on the application (3755) and through deploy/Caddyfile.production on loopback (3757).
#   W=<workspace> noscript.sh <build: before|after>        needs $W/out/<build>/standalone, $W/src, $W/session.secret and the template database
set -uo pipefail
B="$1"; W="${W:?workspace}"; E="$(cd "$(dirname "$0")" && pwd)"; C="$W/run/noscript-$B"; DB="afldb_v2_secns${B}_test"; APP=3755; PROXY=3757; ADMIN=3758
export AFLDB_V2_PG_ROOT=$W/pg AFLDB_V2_PG_PORT=55810 AFLDB_V2_PG_BIN=/usr/lib/postgresql/16/bin XDG_DATA_HOME="$W/xdg" XDG_CONFIG_HOME="$W/xdg"
export AFLDB_SESSION_SECRET="$(cat "$W/session.secret")" AFLDB_ENV=development AFLDB_BETA_GATE=on AFLDB_BETA_EPOCH=1 AFLDB_BASE_URL=http://127.0.0.1:$PROXY
umask 077; rm -rf "$C"; mkdir -p "$C/logs"; cd "$W/src"
IR() { node --import tsx tools/v2/isolated-pg.ts "$@"; }
caddy adapt --config deploy/Caddyfile.production --adapter caddyfile > "$C/adapted.json" 2> "$C/adapt.err" || exit 1
node "$E/iso-config.mjs" "$C/adapted.json" "$C/iso.json" $PROXY $ADMIN $APP "$C/logs" || exit 1
IR create-db "$DB" --template afldb_v2_secschema_test > "$C/db.log" 2>&1 || { tail -3 "$C/db.log"; exit 1; }
NODE_ENV=production HOSTNAME=127.0.0.1 PORT=$APP AFLDB_WORKERS=1 AFLDB_POOL_MAX=3 setsid nohup node --import tsx tools/v2/isolated-pg.ts run "$DB" -- bash -c "cd '$W/out/$B/standalone' && exec node server.js" > "$C/app.log" 2>&1 < /dev/null & apid=$!
setsid nohup caddy run --config "$C/iso.json" > "$C/caddy.err" 2>&1 < /dev/null & cpid=$!
trap 'kill -TERM -- "-$apid" "-$cpid" 2>/dev/null; sleep 3' EXIT
for _ in $(seq 120); do [[ "$(curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:$PROXY/api/health")" == 200 ]] && break; sleep 0.5; done
IR run "$DB" -- node "$E/noscript.mjs" "$B" "http://127.0.0.1:$APP" "http://127.0.0.1:$PROXY"
