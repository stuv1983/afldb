# Stream 433 (c1226): shared environment for the 429 workspace scripts (sourced). No DSN or secret here: isolated-pg.ts
# injects AFLDB_TEST_DATABASE_URL into the child it runs.
W=/mnt/ssd/afldb-cycle-20261226/433
export PATH=$HOME/.nvm/versions/node/v22.23.2/bin:$PATH
unset NODE_OPTIONS NODE_PATH DATABASE_URL AFLDB_TEST_DATABASE_URL
export AFLDB_V2_PG_ROOT=$W/pg AFLDB_V2_PG_PORT=55910 AFLDB_V2_PG_BIN=/usr/lib/postgresql/16/bin
export AFLDB_PYTHON=$W/src/.venv/bin/python AFLDB_REBUILD_CAPTURE_ROOT=$W/capture-root
IR() { (cd $W/src && node --import tsx tools/v2/isolated-pg.ts "$@"); }
HV() { /mnt/ssd/afldb-cycle-20261226/heavy.sh "$@"; }
RB=afldb_v2_rb_c1226433_test
BASE=afldb_v2_c1226433base_test
APP=afldb_v2_c1226433app_test
