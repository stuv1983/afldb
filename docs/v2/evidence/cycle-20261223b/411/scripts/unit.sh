#!/usr/bin/env bash
# Stream F: DB-free gates on the branch checkout (F/app). Usage: unit.sh <label>
set -u
W=/mnt/ssd/afldb-cycle-20261223b/F
export PATH=$HOME/.nvm/versions/node/v22.23.2/bin:$PATH
unset NODE_OPTIONS NODE_PATH AFLDB_TEST_DATABASE_URL DATABASE_URL
export AFLDB_PYTHON=$W/src/.venv/bin/python
L=${1:-r1}
cd $W/app
echo "rev $(git rev-parse HEAD) node $(node -v) host $(hostname)" > $W/logs/unit-$L.meta
npm run -s typecheck > $W/logs/typecheck-$L.log 2>&1; echo "typecheck rc=$?" >> $W/logs/unit-$L.meta
npm run -s lint:gate > $W/logs/lintgate-$L.log 2>&1; echo "lint:gate rc=$?" >> $W/logs/unit-$L.meta
/mnt/ssd/afldb-cycle-20261223b/heavy.sh F:unit-$L -- npm run -s test:unit > $W/logs/unit-$L.log 2>&1; echo "test:unit rc=$?" >> $W/logs/unit-$L.meta
echo UNIT-DONE >> $W/logs/unit-$L.meta
