# Cycle 22 Dec final validation: isolated cluster + bases. Every DSN comes from isolated-pg run.
set -uo pipefail
source /mnt/ssd/afldb-c1222-final-20261222T0318Z/env.sh
E=$W/evidence; mkdir -p $E/logs $W/bridge $W/tierp
step() { local name=$1; shift; local t0=$(date +%s); "$@" > $E/logs/$name.log 2>&1; local rc=$?; echo "$name rc=$rc $(( $(date +%s)-t0 ))s $(date -u +%FT%TZ)" >> $E/dbchain.txt; return $rc; }
echo "== start $(date -u +%FT%TZ) head $(git rev-parse HEAD)" >> $E/dbchain.txt
RB=afldb_v2_rb_c1222f_test; BASE=afldb_v2_c1222fbase_test; OV=afldb_v2_rb_c1222fp_overlay_test
step init IR init && step start IR start && step roles IR roles || exit 1
step create-rb IR create-db $RB || exit 1
step rebuild-plan IR run $RB -- node node_modules/tsx/dist/cli.mjs tools/db/rebuild-test.ts --target isolated --acknowledge-destroy $RB --plan || exit 1
step rebuild IR run $RB -- node node_modules/tsx/dist/cli.mjs tools/db/rebuild-test.ts --target isolated --acknowledge-destroy $RB || exit 1
grep -h "AFLDB-FINAL-VALIDATION" $E/logs/rebuild.log >> $E/dbchain.txt
step bridge-export IR run $RB -- $AFLDB_PYTHON tools/rebuild/draftguru/export_person_bridge.py --resolve-against isolated --parent data/reference/draftguru-person-bridge-20260918-v3.json --out $W/bridge/child.json || exit 1
step create-base IR create-db $BASE --template $RB || exit 1
step dg-import IR run $BASE -- $AFLDB_PYTHON tools/rebuild/draftguru/import_draftguru.py --label annual-html-20260826 --bridge $W/bridge/child.json || exit 1
step analyze-base IR run $BASE -- node -e "const s=require('postgres')(process.env.AFLDB_TEST_DATABASE_URL,{max:1});s.unsafe('ANALYZE').then(()=>s.end())" || exit 1
echo "status after base: $(git status --porcelain | wc -l)" >> $E/dbchain.txt
echo BASE-READY >> $E/dbchain.txt
step create-ov IR create-db $OV --template $BASE || exit 1
step tierp-dry IR run $OV -- node --conditions=react-server --import tsx tools/v2/rebuild-tier-p.ts --template-name $BASE --out $W/tierp || exit 1
step tierp-apply IR run $OV -- node --conditions=react-server --import tsx tools/v2/rebuild-tier-p.ts --template-name $BASE --out $W/tierp --apply || exit 1
grep -h "tier P built" $E/logs/tierp-apply.log >> $E/dbchain.txt
step analyze-ov IR run $OV -- node -e "const s=require('postgres')(process.env.AFLDB_TEST_DATABASE_URL,{max:1});s.unsafe('ANALYZE').then(()=>s.end())" || exit 1
echo OVERLAY-READY >> $E/dbchain.txt
# schema-only base (Coleman)
SO=afldb_v2_c1222fschema_test
step create-schema IR create-db $SO && step migrate-schema IR run $SO -- node node_modules/tsx/dist/cli.mjs tools/db/migrate.ts --target test && step priv-schema IR run $SO -- node node_modules/tsx/dist/cli.mjs tools/db/privileges.ts --target test
echo SCHEMA-READY >> $E/dbchain.txt
step list IR list
cat $E/logs/list.log >> $E/dbchain.txt
echo "== done $(date -u +%FT%TZ)" >> $E/dbchain.txt
