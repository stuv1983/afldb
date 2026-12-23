# Stream E: isolated cluster (55840) + seeded base (rebuild through the migration runner) + DraftGuru annual import
# (the V "base" recipe; docs/testing.md section 4). Every DSN comes from isolated-pg run.
set -uo pipefail
source /mnt/ssd/afldb-cycle-20261223b/E/scripts/env.sh
F=dbchain.txt
mkdir -p $V/bridge $V/capture-root
echo "== start $(date -u +%FT%TZ) head $(git rev-parse HEAD) node $(node -v)" >> $E/$F
RB=afldb_v2_rb_e23b_test; BASE=afldb_v2_e23bbase_test
ISO="node --import tsx tools/v2/isolated-pg.ts"
step $F init IR init && step $F start IR start && step $F roles IR roles || exit 1
step $F create-rb IR create-db $RB || exit 1
step $F rebuild H rebuild $ISO run $RB -- node node_modules/tsx/dist/cli.mjs tools/db/rebuild-test.ts --target isolated --acknowledge-destroy $RB || exit 1
grep -h "AFLDB-FINAL-VALIDATION PASSED\|AFLDB-FINAL-VALIDATION FAILED" $E/logs/rebuild.log >> $E/$F
step $F bridge-export IR run $RB -- $AFLDB_PYTHON tools/rebuild/draftguru/export_person_bridge.py --resolve-against isolated --parent data/reference/draftguru-person-bridge-20260918-v3.json --out $V/bridge/child.json || exit 1
step $F create-base IR create-db $BASE --template $RB || exit 1
step $F dg-import H dg-import $ISO run $BASE -- $AFLDB_PYTHON tools/rebuild/draftguru/import_draftguru.py --label annual-html-20260826 --bridge $V/bridge/child.json || exit 1
step $F analyze-base IR run $BASE -- node -e "const s=require('postgres')(process.env.AFLDB_TEST_DATABASE_URL,{max:1});s.unsafe('ANALYZE').then(()=>s.end())" || exit 1
echo "status after base: $(git status --porcelain | wc -l)" >> $E/$F
echo BASE-READY >> $E/$F
step $F list IR list
cat $E/logs/list.log >> $E/$F
echo "== done $(date -u +%FT%TZ)" >> $E/$F
