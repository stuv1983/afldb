#!/usr/bin/env bash
# ISSUE-388 P1.0: start or stop a disposable standalone build on a loopback-only port.
# Usage: serve.sh start|stop <workspace> <port>
set -euo pipefail
export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH"
CMD="$1"; W="$2"; PORT="$3"
case "$PORT" in 3100|8090) echo "REFUSE port $PORT"; exit 4;; esac
listener() { ss -ltnpH "sport = :$PORT" 2>/dev/null || true; }
if [ "$CMD" = start ]; then
  if [ -n "$(listener)" ]; then echo "REFUSE: port $PORT in use"; exit 4; fi
  cd "$W/repo/.next/standalone"
  NODE_ENV=production HOSTNAME=127.0.0.1 PORT="$PORT" AFLDB_NL_RUN_TAG=accept NEXT_TELEMETRY_DISABLED=1 \
    setsid nohup node --env-file="$W/repo/.env" server.js > "$W/p10/server.log" 2>&1 < /dev/null &
  echo $! > "$W/p10/server.pid"
  for i in $(seq 1 90); do
    code=$(curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:$PORT/beta" || true)
    if [ "$code" = 200 ]; then break; fi
    sleep 1
  done
  echo "beta status: $code"
  echo "listener: $(listener)"
elif [ "$CMD" = stop ]; then
  pids=$(listener | grep -o 'pid=[0-9]*' | cut -d= -f2 | sort -u || true)
  for p in $pids; do
    # Only stop a process whose cwd is inside this workspace.
    cwd=$(readlink "/proc/$p/cwd" || true)
    case "$cwd" in "$W"/*) kill "$p"; echo "stopped $p ($cwd)";; *) echo "NOT stopping $p ($cwd)";; esac
  done
  sleep 2
  echo "listener after: $(listener)"
fi
