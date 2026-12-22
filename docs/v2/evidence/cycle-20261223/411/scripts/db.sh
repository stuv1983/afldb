#!/usr/bin/env bash
# Stream X: private cluster + tier S seeded base (docs/testing.md section 4).
set -euo pipefail
source /mnt/ssd/afldb-cycle-20261223/X/env.sh
cd $W/src
mkdir -p $W/bridge $W/capture-root
[ -d $AFLDB_V2_PG_ROOT ] || IR init
IR start
IR roles
T=afldb_v2_rb_x411_test
B=afldb_v2_x411base_test
IR create-db $T
IR run $T -- node node_modules/tsx/dist/cli.mjs tools/db/rebuild-test.ts --target isolated --acknowledge-destroy $T --plan > $W/rebuild-plan.log 2>&1
echo "plan rc=$?"
HV X:rebuild -- bash -c "source $W/env.sh; cd $W/src; node --import tsx tools/v2/isolated-pg.ts run $T -- node node_modules/tsx/dist/cli.mjs tools/db/rebuild-test.ts --target isolated --acknowledge-destroy $T" > $W/rebuild.log 2>&1
echo "rebuild rc=$?"
grep -a 'AFLDB-FINAL-VALIDATION' $W/rebuild.log || true
IR run $T -- $AFLDB_PYTHON tools/rebuild/draftguru/export_person_bridge.py \
  --resolve-against isolated --parent data/reference/draftguru-person-bridge-20260918-v3.json --out $W/bridge/child.json > $W/bridge.log 2>&1
echo "bridge rc=$?"
IR create-db $B --template $T
IR run $B -- $AFLDB_PYTHON tools/rebuild/draftguru/import_draftguru.py --label annual-html-20260826 --bridge $W/bridge/child.json > $W/dg-import.log 2>&1
echo "dg import rc=$?"
IR run $B -- node -e "const s=require('postgres')(process.env.AFLDB_TEST_DATABASE_URL,{max:1});s.unsafe('ANALYZE').then(()=>s.end())"
echo "analyze rc=$?"
echo DB-DONE
