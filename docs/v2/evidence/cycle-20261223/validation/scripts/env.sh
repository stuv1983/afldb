# Stream V (cycle 23 Dec 2026): consolidated final validation of claude/c23-integ. Sourced by every V script.
export V=/mnt/ssd/afldb-cycle-20261223/M/V
export W=$V
export PATH=$HOME/.nvm/versions/node/v22.23.2/bin:$PATH
export AFLDB_V2_PG_ROOT=$V/pg AFLDB_V2_PG_PORT=55772 AFLDB_V2_PG_BIN=/usr/lib/postgresql/16/bin
export AFLDB_PYTHON=$V/src/.venv/bin/python AFLDB_REBUILD_CAPTURE_ROOT=$V/capture-root
unset NODE_OPTIONS NODE_PATH AFLDB_TEST_DATABASE_URL DATABASE_URL AFLDB_TEST_PYTHON PYTHON AFLDB_BROWNLOW_REHEARSAL_SOURCE_ROOT AFLDB_POPULATED_REHEARSAL_STATE
export ROOT413=/mnt/ssd/afldb-retained-sources/i413-afl-api-2025-20261222
export E=${V_E:-$V/evidence}
export HV=/mnt/ssd/afldb-cycle-20261223/heavy.sh
IR() { node --import tsx tools/v2/isolated-pg.ts "$@"; }
# H label cmd...: run a heavy command through the cycle two-slot semaphore
H() { local l=$1; shift; "$HV" "V:$l" -- "$@"; }
# step FILE NAME cmd...: run, log to $E/logs/NAME.log, append "NAME rc=N Ns time" to $E/FILE
step() { local f=$1 n=$2; shift 2; local t0=$(date +%s); "$@" > "$E/logs/$n.log" 2>&1; local rc=$?; echo "$n rc=$rc $(( $(date +%s)-t0 ))s $(date -u +%FT%TZ)" >> "$E/$f"; return $rc; }
mkdir -p "$E/logs" "$E/reports"
cd $V/src 2>/dev/null || true
