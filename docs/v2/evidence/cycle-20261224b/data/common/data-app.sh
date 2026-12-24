#!/usr/bin/env bash
# Stream data (c24b): serve a COPY of the DEV release 035bc2ad104a-HgCxvmhDU-a2rWn8Ut3EA (the build DEV serves, Classic) on loopback against a private
# database. Any .env inside the copy is removed first, so the process can only use the DSNs given here.
#   data-app.sh copy | start <env file> <port> <label> | stop <label> | fresh <path>...   (fresh: drop the copy's prerendered output for those routes)
set -u -o pipefail; umask 077
W=/mnt/ssd/afldb-cycle-20261224b/data; REL=$W/release; ID=035bc2ad104a-HgCxvmhDU-a2rWn8Ut3EA
export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH"; unset NODE_OPTIONS NODE_PATH
case "$1" in
copy) cp -a /home/arm/afldb-releases/releases/$ID "$REL" && find "$REL" -name '.env*' -not -path '*/node_modules/*' -print -delete; cat "$REL/.next/standalone/.next/BUILD_ID"; echo ;;
start) ENVF=$2; PORT=$3; LAB=$4
  case "$PORT" in 381[5-9]|382[0-4]) ;; *) echo "port outside the stream range"; exit 2 ;; esac
  grep -qE '@(localhost|127\.0\.0\.1):5593[0-9]/' "$ENVF" && ! grep -vE '@(localhost|127\.0\.0\.1):559[34][0-9]/' "$ENVF" | grep -q DATABASE_URL || { echo "refused: env file names a database outside the stream's clusters"; exit 2; }
  ss -H -ltn "sport = :$PORT" | grep -q . && { echo "port busy"; exit 4; }
  ( cd "$REL" && set -a && . "$ENVF" && set +a && unset AFLDB_OWNER_DATABASE_URL AFLDB_BACKUP_DATABASE_URL
    export NODE_ENV=production HOSTNAME=127.0.0.1 PORT AFLDB_ENV=production AFLDB_BETA_GATE=off AFLDB_WORKERS=1 AFLDB_POOL_MAX=4 AFLDB_BASE_URL=http://127.0.0.1:$PORT NEXT_TELEMETRY_DISABLED=1
    AFLDB_SESSION_SECRET=$(head -c 48 /dev/urandom | base64 | tr -d '\n=+/'); export AFLDB_SESSION_SECRET
    exec setsid node deploy/server-cluster.mjs ) > "$W/logs/app-$LAB.log" 2>&1 < /dev/null & echo $! > "$W/app-$LAB.pid"
  for i in $(seq 60); do curl -s -m 3 http://127.0.0.1:$PORT/api/health | grep -q ok && break; sleep 1; done; curl -s -m 5 http://127.0.0.1:$PORT/api/health; echo ;;
stop) P=$(cat "$W/app-$2.pid"); kids=$(pgrep -P "$P"); kill -TERM "$P"; sleep 4; for p in $P $kids; do kill -0 "$p" 2>/dev/null && kill -KILL "$p"; done; rm -f "$W/app-$2.pid"; echo stopped ;;
fresh) shift; for r in "$@"; do rm -f "$REL/.next/standalone/.next/server/app$r".{html,rsc,meta}; rm -rf "$REL/.next/standalone/.next/server/app$r.segments"; done; echo "dropped prerender: $*" ;;
esac
