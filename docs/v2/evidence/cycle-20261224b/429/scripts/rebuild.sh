#!/usr/bin/env bash
# Stream 429 (c24b): seeded tier S base per docs/testing.md section 4 (rebuild through the semaphore, bridge child,
# DraftGuru import on a copy, ANALYZE). Private cluster only.
set -uo pipefail
source /mnt/ssd/afldb-cycle-20261224b/429/env.sh
cd $W/src
mkdir -p $W/bridge $W/capture-root
[ -f $AFLDB_V2_PG_ROOT/PG_VERSION ] || [ -d $AFLDB_V2_PG_ROOT/data ] || IR init
IR start
IR roles
IR create-db $RB
echo "plan $(date -Is)"
IR run $RB -- node node_modules/tsx/dist/cli.mjs tools/db/rebuild-test.ts --target isolated --acknowledge-destroy $RB --plan > $W/logs/rebuild-plan.log 2>&1
echo "plan rc=$?"
echo "rebuild $(date -Is)"
HV 429:rebuild -- bash -c "source $W/env.sh; cd $W/src; node --import tsx tools/v2/isolated-pg.ts run $RB -- node node_modules/tsx/dist/cli.mjs tools/db/rebuild-test.ts --target isolated --acknowledge-destroy $RB" > $W/logs/rebuild.log 2>&1
rc=$?
echo "rebuild rc=$rc $(date -Is)"; grep -a "AFLDB-FINAL-VALIDATION" $W/logs/rebuild.log | tail -1
[ $rc -eq 0 ] || exit $rc
IR run $RB -- $AFLDB_PYTHON tools/rebuild/draftguru/export_person_bridge.py \
  --resolve-against isolated --parent data/reference/draftguru-person-bridge-20260918-v3.json --out $W/bridge/child.json > $W/logs/bridge.log 2>&1
echo "bridge rc=$?"
IR create-db $BASE --template $RB
IR run $BASE -- $AFLDB_PYTHON tools/rebuild/draftguru/import_draftguru.py --label annual-html-20260826 --bridge $W/bridge/child.json > $W/logs/dg-import.log 2>&1
echo "dg import rc=$?"
IR run $BASE -- node -e "const s=require('postgres')(process.env.AFLDB_TEST_DATABASE_URL,{max:1});s.unsafe('ANALYZE').then(()=>s.end())"
echo "analyze rc=$?"
echo REBUILD-DONE
