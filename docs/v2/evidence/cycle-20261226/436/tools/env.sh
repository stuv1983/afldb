# sourced by every step
export PATH=$HOME/.nvm/versions/node/v22.23.2/bin:$PATH
unset NODE_OPTIONS NODE_PATH
export W=/mnt/ssd/afldb-cycle-20261226/436
export AFLDB_V2_PG_BIN=/usr/lib/postgresql/16/bin
export AFLDB_PYTHON=$W/src/.venv/bin/python AFLDB_REBUILD_CAPTURE_ROOT=$W/capture-root
useT() { export AFLDB_V2_PG_ROOT=$W/pgT AFLDB_V2_PG_PORT=55940; }
useP() { export AFLDB_V2_PG_ROOT=$W/pgP AFLDB_V2_PG_PORT=55941; }
IR() { node --import tsx tools/v2/isolated-pg.ts "$@"; }
