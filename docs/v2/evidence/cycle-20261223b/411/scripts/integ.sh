#!/usr/bin/env bash
# Stream F (c23b): the ISSUE-411 focused integration suites (branch checkout F/app) on a fresh copy of the seeded tier S base
source /mnt/ssd/afldb-cycle-20261223b/F/env.sh
D=afldb_v2_f411it_test
L=${1:-r1}
cd $W/app
echo "rev $(git rev-parse HEAD) node $(node -v) host $(hostname) start $(date -Is)"
(cd $W/src && node --import tsx tools/v2/isolated-pg.ts drop-db $D --acknowledge-destroy $D 2>&1 | grep -v "^isolated-pg: " || true)
(cd $W/src && node --import tsx tools/v2/isolated-pg.ts create-db $D --template afldb_v2_f411base_test) || { echo "create-db failed: refusing to run on a reused database"; exit 3; }
/mnt/ssd/afldb-cycle-20261223b/heavy.sh F:integ411-$L -- bash -c "source $W/env.sh; cd $W/app; node --import tsx $W/src/tools/v2/isolated-pg.ts run $D -- npx vitest run tests/integration/public-fixtures.test.ts tests/integration/admin-fixtures.test.ts tests/integration/settle-afl-api-fixtures.test.ts tests/integration/v2-fixture-writer.test.ts" > $W/logs/integ411-$L.log 2>&1
rc=$?
echo "integ rc=$rc end $(date -Is)"
grep -aE "Test Files|Tests " $W/logs/integ411-$L.log
(cd $W/src && node --import tsx tools/v2/isolated-pg.ts drop-db $D --acknowledge-destroy $D 2>&1 | grep -v "^isolated-pg: " || true)
