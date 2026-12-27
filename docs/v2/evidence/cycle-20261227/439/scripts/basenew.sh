# base.sh <label>  : rebuild + bridge + vacuum
set -euo pipefail
. /mnt/ssd/afldb-cycle-20261227/439/bin/env.sh
L=$1; cd $W/new; export AFLDB_PYTHON=$W/new/.venv/bin/python; git rev-parse HEAD
[ -d $AFLDB_V2_PG_ROOT ] || IR init
IR start || true
IR roles
R=afldb_v2_rb_${L}_test; B=afldb_v2_${L}base_test
IR create-db $R
IR run $R -- node node_modules/tsx/dist/cli.mjs tools/db/rebuild-test.ts --target isolated --acknowledge-destroy $R --plan > $W/$L-plan.log 2>&1
IR run $R -- node node_modules/tsx/dist/cli.mjs tools/db/rebuild-test.ts --target isolated --acknowledge-destroy $R > $W/$L-rebuild.log 2>&1
tail -3 $W/$L-rebuild.log
mkdir -p $W/bridge-$L
IR run $R -- $AFLDB_PYTHON tools/rebuild/draftguru/export_person_bridge.py --resolve-against isolated --parent data/reference/draftguru-person-bridge-20260918-v3.json --out $W/bridge-$L/child.json
IR create-db $B --template $R
IR run $B -- $AFLDB_PYTHON tools/rebuild/draftguru/import_draftguru.py --label annual-html-20260826 --bridge $W/bridge-$L/child.json | tail -30
IR run $B -- node -e "const s=require('postgres')(process.env.AFLDB_TEST_DATABASE_URL,{max:1});s.unsafe('VACUUM (ANALYZE)').then(()=>s.end())"
IR run $B -- node -e "const s=require('postgres')(process.env.AFLDB_TEST_DATABASE_URL,{max:1});s.unsafe('select pg_size_pretty(pg_database_size(current_database())) z').then(r=>{console.log(r[0].z);return s.end()})"
echo BASE DONE
