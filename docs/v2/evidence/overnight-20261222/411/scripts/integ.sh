#!/usr/bin/env bash
# Stream D (AFLDB-ISSUE-411): focused integration files on the private seeded copy afldb_v2_d411it_test.
set -u
export PATH=$HOME/.nvm/versions/node/v22.23.2/bin:$PATH
unset NODE_OPTIONS NODE_PATH
W=/mnt/ssd/afldb-overnight-20261222/D
export AFLDB_V2_PG_ROOT=$W/pg AFLDB_V2_PG_PORT=55660 AFLDB_V2_PG_BIN=/usr/lib/postgresql/16/bin
export AFLDB_PYTHON=$W/src/.venv/bin/python
cd $W/src
mkdir -p $W/checks
node --import tsx tools/v2/isolated-pg.ts run afldb_v2_d411it_test -- node node_modules/vitest/vitest.mjs run \
  tests/integration/public-fixtures.test.ts tests/integration/admin-fixtures.test.ts \
  tests/integration/settle-afl-api-fixtures.test.ts tests/integration/v2-fixture-writer.test.ts \
  > $W/checks/integration.log 2>&1
echo "integration rc=$?" | tee $W/checks/integration-rc.txt
grep -E "Test Files|Tests |×" $W/checks/integration.log | tee -a $W/checks/integration-rc.txt
