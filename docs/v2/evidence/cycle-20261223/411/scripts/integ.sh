#!/usr/bin/env bash
# Stream X: the ISSUE-411 focused integration suites on a fresh copy of the seeded tier S base (disposable)
source /mnt/ssd/afldb-cycle-20261223/X/env.sh
cd $W/src
D=afldb_v2_x411it_test
echo "rev $(git rev-parse HEAD) node $(node -v) host $(hostname) start $(date -Is)"
IR drop-db $D >/dev/null 2>&1 || true
IR create-db $D --template afldb_v2_x411base_test
/mnt/ssd/afldb-cycle-20261223/heavy.sh X:integ411 -- bash -c "source $W/env.sh; cd $W/src; node --import tsx tools/v2/isolated-pg.ts run $D -- npx vitest run tests/integration/public-fixtures.test.ts tests/integration/admin-fixtures.test.ts tests/integration/settle-afl-api-fixtures.test.ts tests/integration/v2-fixture-writer.test.ts" > $W/ev/integ411.log 2>&1
rc=$?
echo "integ rc=$rc end $(date -Is)"
grep -aE "Test Files|Tests " $W/ev/integ411.log
