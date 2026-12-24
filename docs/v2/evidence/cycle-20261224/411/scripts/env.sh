# Stream F (c24): shared environment for the F workspace scripts (sourced). No DSN or secret here: isolated-pg.ts
# injects AFLDB_TEST_DATABASE_URL into the child it runs.
W=/mnt/ssd/afldb-cycle-20261224/F
export PATH=$HOME/.nvm/versions/node/v22.23.2/bin:$PATH
unset NODE_OPTIONS NODE_PATH DATABASE_URL AFLDB_TEST_DATABASE_URL
export AFLDB_V2_PG_ROOT=$W/pg AFLDB_V2_PG_PORT=55935 AFLDB_V2_PG_BIN=/usr/lib/postgresql/16/bin
export AFLDB_PYTHON=$W/src/.venv/bin/python AFLDB_REBUILD_CAPTURE_ROOT=$W/capture-root
IR() { (cd $W/src && node --import tsx tools/v2/isolated-pg.ts "$@"); }
HV() { /mnt/ssd/afldb-cycle-20261224/heavy.sh "$@"; }
RB=afldb_v2_rb_f411c24_test
BASE=afldb_v2_f411c24base_test
APP=afldb_v2_f411c24app_test
