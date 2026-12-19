#!/usr/bin/env bash
# deploy | ISSUE-388 P4 starts or stops a loopback-only build server
# Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
# ISSUE-388 P4: start or stop a disposable build on a loopback-only port (copied 11 Dec 2026 from the P3 tool, paths p4).
# Usage: bash serve.sh start|stop <workspace> <port> [workers]
#   workers absent: single standalone process. workers N: deploy/server-cluster.mjs with AFLDB_WORKERS=N and
#   AFLDB_TRACE_REQUESTS=on (as the DEV unit), so responses carry x-afldb-worker. Loopback only.
#   Ports: 3890-3899 ONLY (owner decision 1, 11 Dec 2026); 3100 and 8090 are refused by name as well.
#   AFLDB_POOL_MAX defaults to 3 per process here (S4a run 2: 17 worker processes at the serving default of 10 exhausted max_connections, PostgreSQL 53300 -> HTTP 500).
#   AFLDB_NL_RUN_TAG=accept: a /search render whose request carries x-afldb-run-tag (afldb-issue388-p4) is logged with it.
set -euo pipefail
export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH"
CMD="$1"; W="$2"; PORT="$3"; WORKERS="${4:-}"
case "$PORT" in 3100|8090) echo "REFUSE port $PORT"; exit 4;; esac
case "$PORT" in 389[0-9]) ;; *) echo "REFUSE port $PORT (loopback servers use 3890-3899 only)"; exit 4;; esac
case "$W" in /mnt/ssd/afldb-i388-p4-*) ;; *) echo "REFUSE workspace $W"; exit 4;; esac
listener() { ss -ltnpH "sport = :$PORT" 2>/dev/null || true; }
if [ "$CMD" = start ]; then
  if [ -n "$(listener)" ]; then echo "REFUSE: port $PORT in use"; exit 4; fi
  cd "$W/repo/.next/standalone"
  if [ -n "$WORKERS" ]; then
    NODE_ENV=production HOSTNAME=127.0.0.1 PORT="$PORT" AFLDB_WORKERS="$WORKERS" AFLDB_TRACE_REQUESTS=on \
      AFLDB_NL_RUN_TAG=accept NEXT_TELEMETRY_DISABLED=1 AFLDB_POOL_MAX="${AFLDB_POOL_MAX:-3}" \
      setsid nohup node --env-file="$W/repo/.env" "$W/repo/deploy/server-cluster.mjs" > "$W/p4/server-$PORT.log" 2>&1 < /dev/null &
  else
    NODE_ENV=production HOSTNAME=127.0.0.1 PORT="$PORT" AFLDB_NL_RUN_TAG=accept NEXT_TELEMETRY_DISABLED=1 AFLDB_POOL_MAX="${AFLDB_POOL_MAX:-3}" \
      setsid nohup node --env-file="$W/repo/.env" server.js > "$W/p4/server-$PORT.log" 2>&1 < /dev/null &
  fi
  echo $! > "$W/p4/server-$PORT.pid"
  code=000
  for i in $(seq 1 120); do
    code=$(curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:$PORT/beta" || true)
    if [ "$code" = 200 ]; then break; fi
    sleep 1
  done
  echo "beta status: $code"
  echo "listener: $(listener)"
elif [ "$CMD" = stop ]; then
  pidfile="$W/p4/server-$PORT.pid"
  if [ -f "$pidfile" ]; then
    p=$(cat "$pidfile")
    cwd=$(readlink "/proc/$p/cwd" || true)
    case "$cwd" in "$W"/*) kill -TERM -- "-$p" 2>/dev/null || kill "$p" || true; echo "stopped group $p ($cwd)";; *) echo "NOT stopping $p ($cwd)";; esac
  fi
  sleep 3
  for p in $(listener | grep -o 'pid=[0-9]*' | cut -d= -f2 | sort -u || true); do
    cwd=$(readlink "/proc/$p/cwd" || true)
    case "$cwd" in "$W"/*) kill "$p"; echo "stopped straggler $p ($cwd)";; *) echo "NOT stopping $p ($cwd)";; esac
  done
  sleep 1
  echo "listener after: $(listener)"
fi
