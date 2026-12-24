# Stream J: isolated cluster (port 55965) and the seeded + bridged base (docs/testing.md section 4). Logs to $E/base.txt.
source /mnt/ssd/afldb-cycle-20261224/J/scripts/env.sh
cd $J/src
O=$E/base.txt
echo "== base start $(date -u +%FT%TZ) head $(git rev-parse HEAD) node $(node -v) status $(git status --porcelain | wc -l)" >> $O
if [ "${1:-}" != "resume" ]; then
step base.txt ir-init IR init || exit 1
step base.txt ir-start IR start || exit 1
step base.txt ir-roles IR roles || exit 1
fi
step base.txt create-rb IR create-db afldb_v2_rb_j426_test
step base.txt rebuild-plan IR run afldb_v2_rb_j426_test -- node node_modules/tsx/dist/cli.mjs tools/db/rebuild-test.ts --target isolated --acknowledge-destroy afldb_v2_rb_j426_test --plan
step base.txt rebuild H rebuild node --import tsx tools/v2/isolated-pg.ts run afldb_v2_rb_j426_test -- node node_modules/tsx/dist/cli.mjs tools/db/rebuild-test.ts --target isolated --acknowledge-destroy afldb_v2_rb_j426_test
tail -3 $E/logs/rebuild.log >> $O
mkdir -p $J/bridge
step base.txt bridge-export IR run afldb_v2_rb_j426_test -- $AFLDB_PYTHON tools/rebuild/draftguru/export_person_bridge.py --resolve-against isolated --parent data/reference/draftguru-person-bridge-20260918-v3.json --out $J/bridge/child.json
step base.txt create-base IR create-db afldb_v2_j426base_test --template afldb_v2_rb_j426_test
step base.txt bridge-import IR run afldb_v2_j426base_test -- $AFLDB_PYTHON tools/rebuild/draftguru/import_draftguru.py --label annual-html-20260826 --bridge $J/bridge/child.json
step base.txt analyze IR run afldb_v2_j426base_test -- node -e "const s=require('postgres')(process.env.AFLDB_TEST_DATABASE_URL,{max:1});s.unsafe('ANALYZE').then(()=>s.end())"
echo "== base done $(date -u +%FT%TZ)" >> $O
