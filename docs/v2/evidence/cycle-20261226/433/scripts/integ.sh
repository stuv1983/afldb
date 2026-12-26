#!/usr/bin/env bash
# Stream 433 (c1226): fixture integration suites on a fresh copy of the seeded tier S base. Usage: integ.sh <label> [files...]
set -u
source /mnt/ssd/afldb-cycle-20261226/433/env.sh
D=afldb_v2_c1226433it_test
L=${1:?label}; shift
F=${*:-tests/integration/public-fixtures.test.ts tests/integration/admin-fixtures.test.ts tests/integration/settle-afl-api-fixtures.test.ts tests/integration/v2-fixture-writer.test.ts}
cd $W/src
echo "rev $(git rev-parse HEAD) node $(node -v) host $(hostname) start $(date -u +%FT%TZ)"
IR drop-db $D --acknowledge-destroy $D 2>&1 | grep -v "^isolated-pg: " || true
IR create-db $D --template $BASE || { echo "create-db failed: refusing to run on a reused database"; exit 3; }
HV 433:integ-$L -- bash -c "source $W/env.sh; cd $W/src; node --import tsx tools/v2/isolated-pg.ts run $D -- npx vitest run $F" > $W/logs/integ-$L.log 2>&1
rc=$?
echo "integ rc=$rc end $(date -u +%FT%TZ)"
grep -aE "Test Files|Tests  | FAIL " $W/logs/integ-$L.log
IR drop-db $D --acknowledge-destroy $D 2>&1 | grep -v "^isolated-pg: " || true
exit $rc
