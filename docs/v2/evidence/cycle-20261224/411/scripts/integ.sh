#!/usr/bin/env bash
# Stream F (c24): the ISSUE-411 focused integration suites (branch checkout F/app) on a fresh copy of the seeded tier S
# base. Usage: integ.sh <label>
set -u
source /mnt/ssd/afldb-cycle-20261224/F/env.sh
D=afldb_v2_f411c24it_test
L=${1:-r1}
cd $W/app
echo "rev $(git rev-parse HEAD) node $(node -v) host $(hostname) start $(date -Is)"
IR drop-db $D --acknowledge-destroy $D 2>&1 | grep -v "^isolated-pg: " || true
IR create-db $D --template $BASE || { echo "create-db failed: refusing to run on a reused database"; exit 3; }
HV F:integ411-$L -- bash -c "source $W/env.sh; cd $W/app; node --import tsx $W/src/tools/v2/isolated-pg.ts run $D -- npx vitest run tests/integration/public-fixtures.test.ts tests/integration/admin-fixtures.test.ts tests/integration/settle-afl-api-fixtures.test.ts tests/integration/v2-fixture-writer.test.ts" > $W/logs/integ411-$L.log 2>&1
rc=$?
echo "integ rc=$rc end $(date -Is)"
grep -aE "Test Files|Tests  " $W/logs/integ411-$L.log
IR drop-db $D --acknowledge-destroy $D 2>&1 | grep -v "^isolated-pg: " || true
