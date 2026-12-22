export W=/mnt/ssd/afldb-c1222-final-20261222T0318Z
export PATH=$HOME/.nvm/versions/node/v22.23.2/bin:$PATH
export AFLDB_V2_PG_ROOT=/mnt/ssd/afldb-c1222-final-20261222T0318Z-pg AFLDB_V2_PG_PORT=55540 AFLDB_V2_PG_BIN=/usr/lib/postgresql/16/bin
export AFLDB_PYTHON=/mnt/ssd/afldb-c1222-final-20261222T0318Z/src/.venv/bin/python AFLDB_REBUILD_CAPTURE_ROOT=/mnt/ssd/afldb-c1222-final-20261222T0318Z/capture-root
unset NODE_OPTIONS NODE_PATH AFLDB_TEST_DATABASE_URL DATABASE_URL
IR() { node --import tsx tools/v2/isolated-pg.ts "$@"; }
cd /mnt/ssd/afldb-c1222-final-20261222T0318Z/src
