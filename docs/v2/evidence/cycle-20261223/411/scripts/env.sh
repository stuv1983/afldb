# source me: Stream X environment (no secrets here)
W=/mnt/ssd/afldb-cycle-20261223/X
export PATH=$HOME/.nvm/versions/node/v22.23.2/bin:$PATH
export AFLDB_V2_PG_ROOT=$W/pg AFLDB_V2_PG_PORT=55730 AFLDB_V2_PG_BIN=/usr/lib/postgresql/16/bin
export AFLDB_PYTHON=$W/src/.venv/bin/python AFLDB_REBUILD_CAPTURE_ROOT=$W/capture-root
unset NODE_OPTIONS NODE_PATH
IR() { (cd $W/src && node --import tsx tools/v2/isolated-pg.ts "$@"); }
HV() { /mnt/ssd/afldb-cycle-20261223/heavy.sh "$@"; }
