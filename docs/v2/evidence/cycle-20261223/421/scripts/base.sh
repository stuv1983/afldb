# Stream P: isolated cluster (port 55710) and the seeded + bridged base. Logs to $E/base.txt.
source /mnt/ssd/afldb-cycle-20261223/P/scripts/env.sh
cd $P/src
O=$E/base.txt
echo "== base start $(date -u +%FT%TZ) head $(git rev-parse HEAD) node $(node -v) status $(git status --porcelain | wc -l)" >> $O
if [ "${1:-}" != "resume" ]; then
step base.txt ir-init IR init
step base.txt ir-start IR start
step base.txt ir-roles IR roles
fi
step base.txt create-rb IR create-db afldb_v2_rb_p421_test
step base.txt rebuild-plan IR run afldb_v2_rb_p421_test -- node node_modules/tsx/dist/cli.mjs tools/db/rebuild-test.ts --target isolated --acknowledge-destroy afldb_v2_rb_p421_test --plan
step base.txt rebuild H rebuild node --import tsx tools/v2/isolated-pg.ts run afldb_v2_rb_p421_test -- node node_modules/tsx/dist/cli.mjs tools/db/rebuild-test.ts --target isolated --acknowledge-destroy afldb_v2_rb_p421_test
mkdir -p $P/bridge
step base.txt bridge-export IR run afldb_v2_rb_p421_test -- $AFLDB_PYTHON tools/rebuild/draftguru/export_person_bridge.py --resolve-against isolated --parent data/reference/draftguru-person-bridge-20260918-v3.json --out $P/bridge/child.json
step base.txt create-base IR create-db afldb_v2_p421base_test --template afldb_v2_rb_p421_test
step base.txt bridge-import IR run afldb_v2_p421base_test -- $AFLDB_PYTHON tools/rebuild/draftguru/import_draftguru.py --label annual-html-20260826 --bridge $P/bridge/child.json
step base.txt analyze IR run afldb_v2_p421base_test -- node -e "const s=require('postgres')(process.env.AFLDB_TEST_DATABASE_URL,{max:1});s.unsafe('ANALYZE').then(()=>s.end())"
echo "== base done $(date -u +%FT%TZ)" >> $O
