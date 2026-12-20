#!/usr/bin/env bash
# W-VAL: loopback server for one design build. usage: bash s5-serve.sh start|stop <design> <port> [four]
set -uo pipefail
export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH"
W=/mnt/ssd/afldb-i404-val-20261220T1855
CMD="${1:?}"; D="${2:?}"; PORT="${3:?}"; FOUR="${4:-}"
case "$PORT" in 389[0-9]) ;; *) echo "REFUSE port"; exit 4;; esac
S="$W/out/$D/standalone"; PIDF="$W/log/server-$PORT.pid"
if [ "$CMD" = start ]; then
  if ss -ltnH "sport = :$PORT" | grep -q .; then echo "REFUSE port in use"; exit 4; fi
  cd "$S"
  if [ -n "$FOUR" ]; then
    REL="$W/rel/$D"; mkdir -p "$REL/.next"; [ -e "$REL/deploy" ] || cp -a "$W/build/deploy" "$REL/deploy"; ln -sfn "$W/out/$D/standalone" "$REL/.next/standalone"
    NODE_ENV=production HOSTNAME=127.0.0.1 PORT="$PORT" AFLDB_WORKERS=4 AFLDB_POOL_MAX=3 AFLDB_TRACE_REQUESTS=on NEXT_TELEMETRY_DISABLED=1 \
      setsid nohup node --env-file="$W/build/.env" "$REL/deploy/server-cluster.mjs" > "$W/log/server-$PORT.log" 2>&1 < /dev/null &
  else
    NODE_ENV=production HOSTNAME=127.0.0.1 PORT="$PORT" AFLDB_WORKERS=1 AFLDB_POOL_MAX=3 NEXT_TELEMETRY_DISABLED=1 \
      setsid nohup node --env-file="$W/build/.env" server.js > "$W/log/server-$PORT.log" 2>&1 < /dev/null &
  fi
  echo $! > "$PIDF"
  code=000
  for i in $(seq 1 90); do code=$(curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:$PORT/beta" || true); [ "$code" = 200 -o "$code" = 307 ] && break; sleep 1; done
  echo "server $D port $PORT pid $(cat "$PIDF") ${FOUR:+four-workers }/beta status $code"
else
  p=$(cat "$PIDF" 2>/dev/null || true)
  if [ -n "$p" ]; then cwd=$(readlink "/proc/$p/cwd" || true); case "$cwd" in "$W"/*) kill -TERM -- "-$p" 2>/dev/null || kill "$p" 2>/dev/null; echo "stopped $p";; *) echo "NOT stopping $p ($cwd)";; esac; fi
  sleep 3; rm -f "$PIDF"; ss -ltnH "sport = :$PORT" | head -2
fi
