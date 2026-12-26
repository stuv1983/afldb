# Stream data (c1227), sourced by every script of this stream on streamanator.
export W=/mnt/ssd/afldb-cycle-20261227/data
export PATH=$HOME/.nvm/versions/node/v22.23.2/bin:$PATH
export AFLDB_V2_PG_ROOT=$W/pg AFLDB_V2_PG_PORT=55750 AFLDB_V2_PG_BIN=/usr/lib/postgresql/16/bin
export AFLDB_PYTHON=$W/src/.venv/bin/python AFLDB_REBUILD_CAPTURE_ROOT=$W/capture-root
unset NODE_OPTIONS NODE_PATH AFLDB_TEST_DATABASE_URL DATABASE_URL AFLDB_TEST_PYTHON PYTHON AFLDB_POPULATED_REHEARSAL_STATE
export L=$W/logs HV=/mnt/ssd/afldb-cycle-20261227/heavy.sh
umask 077; mkdir -p "$L"
IR() { node --import tsx tools/v2/isolated-pg.ts "$@"; }
H() { local l=$1; shift; "$HV" "data:$l" -- "$@"; }
step() { local n=$1; shift; local t0=$(date +%s); "$@" > "$L/$n.log" 2>&1; local rc=$?; echo "$n rc=$rc $(( $(date +%s)-t0 ))s $(date -u +%FT%TZ)" | tee -a "$L/steps.txt"; return $rc; }
cd $W/src 2>/dev/null || true
