# Stream B (c23b): DB-free validation of claude/c23b-dr2. Recipe of cycle-20261223 stream V (setup.sh/nodb.sh), adapted. Sourced.
export V=/mnt/ssd/afldb-cycle-20261223b/B/val
export PATH=$HOME/.nvm/versions/node/v22.23.2/bin:$PATH
export AFLDB_V2_PG_BIN=/usr/lib/postgresql/16/bin
export AFLDB_PYTHON=$V/src/.venv/bin/python
unset NODE_OPTIONS NODE_PATH AFLDB_TEST_DATABASE_URL DATABASE_URL AFLDB_TEST_PYTHON PYTHON AFLDB_BROWNLOW_REHEARSAL_SOURCE_ROOT AFLDB_POPULATED_REHEARSAL_STATE
export E=$V/evidence
export HV=/mnt/ssd/afldb-cycle-20261223b/heavy.sh
H() { local l=$1; shift; "$HV" "B:$l" -- "$@"; }
step() { local f=$1 n=$2; shift 2; local t0=$(date +%s); "$@" > "$E/logs/$n.log" 2>&1; local rc=$?; echo "$n rc=$rc $(( $(date +%s)-t0 ))s $(date -u +%FT%TZ)" >> "$E/$f"; return $rc; }
mkdir -p "$E/logs" "$E/reports"
cd $V/src 2>/dev/null || true
