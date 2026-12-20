#!/usr/bin/env bash
# ISSUE-406 W-A11Y: start/stop a loopback single-process server from $W/out/<ref>-<design>/standalone on a 3890-3899 port (pool 3).
# usage: bash a11y-serve.sh start|stop <W> <ref-design> <port>
set -euo pipefail
export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH"
CMD="${1:?}"; W="${2:?}"; RD="${3:?}"; PORT="${4:?}"
case "$W" in /mnt/ssd/afldb-i404-a11y-*) ;; *) echo "REFUSE W"; exit 4;; esac
case "$PORT" in 389[0-9]) ;; *) echo "REFUSE port"; exit 4;; esac
if [ "$CMD" = start ]; then
  if ss -ltnH "sport = :$PORT" | grep -q .; then echo "REFUSE: port in use"; exit 4; fi
  cd "$W/out/$RD/standalone"
  if [ "${FAULT:-0}" = 1 ]; then F="postgres://fault@127.0.0.1:1/fault"; export DATABASE_URL="$F" AFLDB_AUTH_DATABASE_URL="$F" AFLDB_IMPORT_DATABASE_URL="$F"; fi
  NODE_ENV=production HOSTNAME=127.0.0.1 PORT="$PORT" AFLDB_WORKERS=1 AFLDB_POOL_MAX=3 NEXT_TELEMETRY_DISABLED=1 \
    setsid nohup node --env-file="$W/base/.env" server.js > "$W/log/server-$PORT.log" 2>&1 < /dev/null &
  echo $! > "$W/log/server-$PORT.pid"
  code=000
  for i in $(seq 1 90); do code=$(curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:$PORT/beta" || true); [ "$code" = 200 ] && break; sleep 1; done
  echo "beta status $code for $RD on $PORT"
else
  p=$(cat "$W/log/server-$PORT.pid" 2>/dev/null || true)
  if [ -n "$p" ]; then cwd=$(readlink "/proc/$p/cwd" || true); case "$cwd" in "$W"/*) kill -TERM -- "-$p" 2>/dev/null || kill "$p" || true; echo "stopped $p";; *) echo "NOT stopping $p ($cwd)";; esac; fi
  sleep 2; rm -f "$W/log/server-$PORT.pid"; ss -ltnH "sport = :$PORT" | head -2 || true
fi
