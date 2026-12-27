# sourced by every step
export PATH=$HOME/.nvm/versions/node/v22.23.2/bin:$PATH
unset NODE_OPTIONS NODE_PATH
export W=/mnt/ssd/afldb-cycle-20261227/stats
export AFLDB_V2_PG_BIN=/usr/lib/postgresql/16/bin AFLDB_PYTHON=$W/src/.venv/bin/python AFLDB_REBUILD_CAPTURE_ROOT=$W/capture-root
export AFLDB_V2_PG_ROOT=$W/${CL:-pgA} AFLDB_V2_PG_PORT=${PT:-55740}
IR() { node --import tsx tools/v2/isolated-pg.ts "$@"; }
