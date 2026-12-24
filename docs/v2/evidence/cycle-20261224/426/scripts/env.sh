# Stream J (cycle 24 Dec 2026, ISSUE-426). Sourced by every J script on streamanator.
export J=/mnt/ssd/afldb-cycle-20261224/J
export W=$J
export PATH=$HOME/.nvm/versions/node/v22.23.2/bin:$PATH
export AFLDB_V2_PG_ROOT=$J/pg AFLDB_V2_PG_PORT=55965 AFLDB_V2_PG_BIN=/usr/lib/postgresql/16/bin
export AFLDB_PYTHON=$J/src/.venv/bin/python AFLDB_REBUILD_CAPTURE_ROOT=$J/capture-root
unset NODE_OPTIONS NODE_PATH AFLDB_TEST_DATABASE_URL DATABASE_URL AFLDB_TEST_PYTHON PYTHON AFLDB_BROWNLOW_REHEARSAL_SOURCE_ROOT AFLDB_POPULATED_REHEARSAL_STATE
export NEXT_TELEMETRY_DISABLED=1
export E=${J_E:-$J/evidence}
export HV=/mnt/ssd/afldb-cycle-20261224/heavy.sh
IR() { node --import tsx tools/v2/isolated-pg.ts "$@"; }
# H label cmd...: run a heavy command through the cycle FIFO semaphore
H() { local l=$1; shift; "$HV" "J:$l" -- "$@"; }
# step FILE NAME cmd...: run, log to $E/logs/NAME.log, append "NAME rc=N Ns time" to $E/FILE
step() { local f=$1 n=$2; shift 2; local t0=$(date +%s); "$@" > "$E/logs/$n.log" 2>&1; local rc=$?; echo "$n rc=$rc $(( $(date +%s)-t0 ))s $(date -u +%FT%TZ)" >> "$E/$f"; return $rc; }
mkdir -p "$E/logs" "$E/reports"
cd $J/src 2>/dev/null || true
