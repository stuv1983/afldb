#!/usr/bin/env bash
# Stream 433 (c1226): deliberate faults on a fresh copy of the seeded base.
set -u
source /mnt/ssd/afldb-cycle-20261226/433/env.sh
D=afldb_v2_c1226433flt_test
cd $W/src2
echo "rev $(git rev-parse HEAD) node $(node -v) start $(date -u +%FT%TZ)"
IR create-db $D --template $BASE || exit 3
HV 433:faults -- bash -c "source $W/env.sh; cd $W/src2; node --import tsx tools/v2/isolated-pg.ts run $D -- node $W/faults.cjs \"${1:-}\""; rc=$?
echo "faults rc=$rc; dirty files after: $(git status --porcelain | wc -l)"
IR drop-db $D --acknowledge-destroy $D 2>&1 | grep -v "^isolated-pg: " || true
exit $rc
