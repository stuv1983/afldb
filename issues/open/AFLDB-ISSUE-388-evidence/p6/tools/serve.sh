#!/usr/bin/env bash
# deploy | ISSUE-388 P5 starts or stops a loopback-only build server with slot budget
# Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
# ISSUE-388 P5: start or stop a disposable build on a loopback-only port (adapted 12 Dec 2026 from the P4 tool; every P2-P4 fix kept).
# Usage: bash serve.sh start <workspace> <port> [--four-workers | --fault]
#   --fault (P6 S3, E6 error boundary): ONE single process whose DATABASE_URL, AFLDB_AUTH_DATABASE_URL and AFLDB_IMPORT_DATABASE_URL are overridden in the PROCESS
#   environment to a closed loopback port (an explicit environment variable wins over node --env-file), so every force-dynamic page throws while rendering and the
#   root error boundary renders. The connection strings carry no user, password or database of the application. Counted 3 of 3 from /proc/<pid>/environ after the start.
#        bash serve.sh stop  <workspace> <port>
#   Default: ONE standalone process at AFLDB_POOL_MAX=3 (explicitly overriding the .env copy's AFLDB_WORKERS=4 and AFLDB_POOL_MAX=10: an explicit
#   environment variable wins over node --env-file). `--four-workers`: deploy/server-cluster.mjs with AFLDB_WORKERS=4 and AFLDB_TRACE_REQUESTS=on
#   (as the DEV unit, so responses carry x-afldb-worker) for E8 and `site-design-check` ONLY, and ALONE: refused while any other P5 server or a build runs.
#   Ports: 3890-3899 ONLY; 3100 and 8090 are refused by name as well. Loopback only. Always AFLDB_NL_RUN_TAG=accept (a /search render whose request
#   carries x-afldb-run-tag afldb-issue388-p6 is logged with that tag; every kit tool sends it).
#   SLOT BUDGET (plan 15.7, R11-388-08), checked before every start, worst case rather than current use:
#     cost of a server = real child count x (AFLDB_POOL_MAX + 3)  (a single process counts 1; a cluster counts its children, at least the declared workers)
#     running P5 servers' cost + 20 when a build holds the build lock + the new server's cost  must be <= 30   (97 usable - DEV 52 - 15 margin)
#     AND a live read of max_connections - superuser_reserved_connections - pg_stat_activity must leave >= 20 free (read-only, afldb_dev asserted)
#   Allowed at once: a build plus ONE single-process server (26); up to three single-process servers (18); one four-worker server alone (24).
#   A PostgreSQL 53300 during a pass stops this run's servers (the caller's duty).
set -euo pipefail
export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH"
K="$(cd "$(dirname "$0")" && pwd)"
CMD="${1:?start|stop}"; W="${2:?workspace}"; PORT="${3:?port}"; FLAG="${4:-}"
BUDGET=30; MIN_FREE=20; BUILD_COST=20
case "$PORT" in 3100|8090) echo "REFUSE port $PORT"; exit 4;; esac
case "$PORT" in 389[0-9]) ;; *) echo "REFUSE port $PORT (loopback servers use 3890-3899 only)"; exit 4;; esac
case "$W" in /mnt/ssd/afldb-i388-p6-*) ;; *) echo "REFUSE workspace $W"; exit 4;; esac
case "$FLAG" in ""|--four-workers|--fault) ;; *) echo "REFUSE flag $FLAG"; exit 4;; esac
listener() { ss -ltnpH "sport = :$PORT" 2>/dev/null || true; }

# prints "<total cost> <servers> <largest child count>" over the running P5 servers (every workspace), from their pid files
running_cost() {
  local total=0 n=0 widest=0 pf p kids declared pool
  for pf in /mnt/ssd/afldb-i388-p6-*/p6/server-389?.pid; do
    [ -f "$pf" ] || continue
    p="$(cat "$pf")"; kill -0 "$p" 2>/dev/null || continue
    kids="$( (pgrep -P "$p" || true) | wc -l )"
    declared="$(cat "${pf%.pid}.workers" 2>/dev/null || echo 1)"
    [ "$kids" -ge "$declared" ] || kids="$declared"
    [ "$kids" -ge 1 ] || kids=1
    pool="$(tr '\0' '\n' < "/proc/$p/environ" 2>/dev/null | sed -n 's/^AFLDB_POOL_MAX=//p' | head -1)"; pool="${pool:-10}"
    total=$(( total + kids * (pool + 3) )); n=$(( n + 1 )); [ "$kids" -le "$widest" ] || widest="$kids"
  done
  echo "$total $n $widest"
}
build_running() { local lock=/mnt/ssd/afldb-i388-p6-build.lock; [ -d "$lock" ] && [ -f "$lock/pid" ] && kill -0 "$(cat "$lock/pid")" 2>/dev/null; }
live_free() { # prints JSON {max,reserved,used,free}; never a DSN
  node -e '
const path = require("path");
const { readEnv } = require(path.join(process.argv[1], "lib-telemetry.cjs"));
const postgres = require(path.join(process.argv[2], "repo/node_modules/postgres"));
(async () => {
  const env = readEnv(path.join(process.argv[2], "repo/.env"));
  const sql = postgres(env.AFLDB_OWNER_DATABASE_URL, { max: 1, onnotice: () => {} });
  try {
    await sql`SET default_transaction_read_only = on`;
    const [{ db }] = await sql`SELECT current_database() AS db`;
    if (db !== "afldb_dev") throw new Error("database " + db);
    const [r] = await sql.unsafe("SELECT current_setting(\x27max_connections\x27)::int AS max, current_setting(\x27superuser_reserved_connections\x27)::int AS reserved, (SELECT count(*) FROM pg_stat_activity)::int AS used");
    process.stdout.write(JSON.stringify({ max: r.max, reserved: r.reserved, used: r.used, free: r.max - r.reserved - r.used }));
  } finally { await sql.end({ timeout: 5 }); }
})().catch((e) => { console.error("FAILED " + e.message); process.exit(1); });
' "$K" "$W"
}

if [ "$CMD" = start ]; then
  if [ -n "$(listener)" ]; then echo "REFUSE: port $PORT in use"; exit 4; fi
  [ -d "$W/repo/.next/standalone" ] || { echo "REFUSE: no standalone build in $W"; exit 4; }
  WORKERS=1; [ "$FLAG" = --four-workers ] && WORKERS=4
  POOL="${AFLDB_POOL_MAX:-3}"
  read -r RUN_COST RUN_N RUN_WIDE <<< "$(running_cost)"
  BUILD=0; if build_running; then BUILD=$BUILD_COST; fi
  NEW=$(( WORKERS * (POOL + 3) ))
  SUM=$(( RUN_COST + BUILD + NEW ))
  echo "slot budget: running servers $RUN_N cost $RUN_COST, build $BUILD, new server $NEW (workers $WORKERS x (pool $POOL + 3)) = $SUM of $BUDGET"
  if [ "$FLAG" = --four-workers ] && { [ "$RUN_N" -gt 0 ] || [ "$BUILD" -gt 0 ]; }; then echo "REFUSE: a four-worker server runs alone (running servers $RUN_N, build $BUILD)"; exit 4; fi
  if [ "$RUN_WIDE" -ge 2 ]; then echo "REFUSE: a four-worker server is running; it runs alone"; exit 4; fi
  if [ "$SUM" -gt "$BUDGET" ]; then echo "REFUSE: worst-case $SUM exceeds the budget $BUDGET"; exit 4; fi
  LIVE="$(live_free)" || { echo "REFUSE: the live max_connections / pg_stat_activity read failed"; exit 4; }
  FREE="$(printf '%s' "$LIVE" | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>process.stdout.write(String(JSON.parse(s).free)))')"
  echo "live connections: $LIVE"
  if [ "$FREE" -lt "$MIN_FREE" ]; then echo "REFUSE: $FREE free connection slots, need at least $MIN_FREE"; exit 4; fi
  mkdir -p "$W/p6"
  FAULT_DSN="postgres://fault@127.0.0.1:1/fault"   # port 1 is closed on the host; no application credential is involved
  if [ "$FLAG" = --fault ]; then export DATABASE_URL="$FAULT_DSN" AFLDB_AUTH_DATABASE_URL="$FAULT_DSN" AFLDB_IMPORT_DATABASE_URL="$FAULT_DSN"; fi
  cd "$W/repo/.next/standalone"
  if [ "$FLAG" = --four-workers ]; then
    NODE_ENV=production HOSTNAME=127.0.0.1 PORT="$PORT" AFLDB_WORKERS=4 AFLDB_TRACE_REQUESTS=on \
      AFLDB_NL_RUN_TAG=accept NEXT_TELEMETRY_DISABLED=1 AFLDB_POOL_MAX="$POOL" \
      setsid nohup node --env-file="$W/repo/.env" "$W/repo/deploy/server-cluster.mjs" > "$W/p6/server-$PORT.log" 2>&1 < /dev/null &
  else
    NODE_ENV=production HOSTNAME=127.0.0.1 PORT="$PORT" AFLDB_WORKERS=1 AFLDB_NL_RUN_TAG=accept NEXT_TELEMETRY_DISABLED=1 AFLDB_POOL_MAX="$POOL" \
      setsid nohup node --env-file="$W/repo/.env" server.js > "$W/p6/server-$PORT.log" 2>&1 < /dev/null &
  fi
  echo $! > "$W/p6/server-$PORT.pid"
  echo "$WORKERS" > "$W/p6/server-$PORT.workers"
  code=000
  for i in $(seq 1 120); do
    code=$(curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:$PORT/beta" || true)
    if [ "$code" = 200 ]; then break; fi
    sleep 1
  done
  echo "beta status: $code"
  echo "listener: $(listener)"
  if [ "$FLAG" = --fault ]; then
    echo "fault env count (3 expected): $(tr '\0' '\n' < "/proc/$(cat "$W/p6/server-$PORT.pid")/environ" 2>/dev/null | grep -c -E '^(DATABASE_URL|AFLDB_AUTH_DATABASE_URL|AFLDB_IMPORT_DATABASE_URL)=postgres://fault@127\.0\.0\.1:1/fault$' || true)"
  fi
elif [ "$CMD" = stop ]; then
  pidfile="$W/p6/server-$PORT.pid"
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
  rm -f "$W/p6/server-$PORT.pid" "$W/p6/server-$PORT.workers"
  echo "listener after: $(listener)"
else
  echo "usage: bash serve.sh start|stop <workspace> <port> [--four-workers|--fault]"; exit 2
fi
