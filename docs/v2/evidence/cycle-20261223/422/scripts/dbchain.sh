# Stream T: isolated cluster (55740) + seeded base (docs/testing.md section 4). Every DSN comes from isolated-pg run.
# The cluster is started OUTSIDE heavy.sh (a postmaster must not inherit the slot lock).
set -uo pipefail
source /mnt/ssd/afldb-cycle-20261223/T/scripts/env.sh
F=dbchain.txt
mkdir -p $T/bridge $T/capture-root
echo "== start $(date -u +%FT%TZ) head $(git rev-parse HEAD) node $(node -v)" >> $E/$F
RB=afldb_v2_rb_t422_test; BASE=afldb_v2_t422base_test
ISO="node --import tsx tools/v2/isolated-pg.ts"
step $F init IR init && step $F start IR start && step $F roles IR roles || exit 1
step $F create-rb IR create-db $RB || exit 1
step $F rebuild-plan IR run $RB -- node node_modules/tsx/dist/cli.mjs tools/db/rebuild-test.ts --target isolated --acknowledge-destroy $RB --plan || exit 1
step $F rebuild H rebuild $ISO run $RB -- node node_modules/tsx/dist/cli.mjs tools/db/rebuild-test.ts --target isolated --acknowledge-destroy $RB || exit 1
grep -h "AFLDB-FINAL-VALIDATION PASSED\|AFLDB-FINAL-VALIDATION FAILED" $E/logs/rebuild.log >> $E/$F
step $F bridge-export IR run $RB -- $AFLDB_PYTHON tools/rebuild/draftguru/export_person_bridge.py --resolve-against isolated --parent data/reference/draftguru-person-bridge-20260918-v3.json --out $T/bridge/child.json || exit 1
echo "bridge child sha256 $(sha256sum $T/bridge/child.json | cut -c1-64)" >> $E/$F
step $F create-base IR create-db $BASE --template $RB || exit 1
step $F dg-import H dg-import $ISO run $BASE -- $AFLDB_PYTHON tools/rebuild/draftguru/import_draftguru.py --label annual-html-20260826 --bridge $T/bridge/child.json || exit 1
step $F analyze-base IR run $BASE -- node -e "const s=require('postgres')(process.env.AFLDB_TEST_DATABASE_URL,{max:1});s.unsafe('ANALYZE').then(()=>s.end())" || exit 1
echo "status after base: $(git status --porcelain | wc -l)" >> $E/$F
echo BASE-READY >> $E/$F
step $F list IR list
cat $E/logs/list.log >> $E/$F
echo "== done $(date -u +%FT%TZ)" >> $E/$F
