# Stream V: isolated cluster (55772) + seeded base (rebuild through the migration runner, 120 included) + tier P
# overlay + schema-only base (docs/testing.md section 4), then the ISSUE-421 gates read-only on the rebuilt DB and the
# bridged base. Every DSN comes from isolated-pg run. The cluster is started OUTSIDE heavy.sh.
set -uo pipefail
source /mnt/ssd/afldb-cycle-20261223/M/V/scripts/env.sh
F=dbchain.txt
mkdir -p $V/bridge $V/tierp $V/capture-root
echo "== start $(date -u +%FT%TZ) head $(git rev-parse HEAD) node $(node -v)" >> $E/$F
RB=afldb_v2_rb_vc23_test; BASE=afldb_v2_vc23base_test; OV=afldb_v2_rb_vc23p_overlay_test; SO=afldb_v2_vc23schema_test
ISO="node --import tsx tools/v2/isolated-pg.ts"
step $F init IR init && step $F start IR start && step $F roles IR roles || exit 1
step $F create-rb IR create-db $RB || exit 1
step $F rebuild-plan IR run $RB -- node node_modules/tsx/dist/cli.mjs tools/db/rebuild-test.ts --target isolated --acknowledge-destroy $RB --plan || exit 1
step $F rebuild H rebuild $ISO run $RB -- node node_modules/tsx/dist/cli.mjs tools/db/rebuild-test.ts --target isolated --acknowledge-destroy $RB || exit 1
grep -h "AFLDB-FINAL-VALIDATION PASSED\|AFLDB-FINAL-VALIDATION FAILED" $E/logs/rebuild.log >> $E/$F
grep -h "120_data_issue_adjudications" $E/logs/rebuild.log | head -3 >> $E/$F
# ISSUE-421 gates, read-only, on the rebuilt template (no vitest; a read-only session only)
step $F gates421-rb IR run $RB -- node --import tsx $V/scripts/gates421.mts
cat $E/logs/gates421-rb.log >> $E/$F
step $F bridge-export IR run $RB -- $AFLDB_PYTHON tools/rebuild/draftguru/export_person_bridge.py --resolve-against isolated --parent data/reference/draftguru-person-bridge-20260918-v3.json --out $V/bridge/child.json || exit 1
echo "bridge child sha256 $(sha256sum $V/bridge/child.json | cut -c1-64)" >> $E/$F
step $F create-base IR create-db $BASE --template $RB || exit 1
step $F dg-import H dg-import $ISO run $BASE -- $AFLDB_PYTHON tools/rebuild/draftguru/import_draftguru.py --label annual-html-20260826 --bridge $V/bridge/child.json || exit 1
step $F analyze-base IR run $BASE -- node -e "const s=require('postgres')(process.env.AFLDB_TEST_DATABASE_URL,{max:1});s.unsafe('ANALYZE').then(()=>s.end())" || exit 1
step $F gates421-base IR run $BASE -- node --import tsx $V/scripts/gates421.mts
cat $E/logs/gates421-base.log >> $E/$F
echo "status after base: $(git status --porcelain | wc -l)" >> $E/$F
echo BASE-READY >> $E/$F
step $F create-ov IR create-db $OV --template $BASE || exit 1
step $F tierp-dry IR run $OV -- node --conditions=react-server --import tsx tools/v2/rebuild-tier-p.ts --template-name $BASE --out $V/tierp || exit 1
step $F tierp-apply H tierp $ISO run $OV -- node --conditions=react-server --import tsx tools/v2/rebuild-tier-p.ts --template-name $BASE --out $V/tierp --apply || exit 1
grep -h "tier P built" $E/logs/tierp-apply.log >> $E/$F
step $F analyze-ov IR run $OV -- node -e "const s=require('postgres')(process.env.AFLDB_TEST_DATABASE_URL,{max:1});s.unsafe('ANALYZE').then(()=>s.end())" || exit 1
echo OVERLAY-READY >> $E/$F
step $F create-schema IR create-db $SO && step $F migrate-schema IR run $SO -- node node_modules/tsx/dist/cli.mjs tools/db/migrate.ts --target test && step $F priv-schema IR run $SO -- node node_modules/tsx/dist/cli.mjs tools/db/privileges.ts --target test
echo SCHEMA-READY >> $E/$F
# The CLI phases refuse isolated names before any database contact (by design); record the refusal text.
step $F cli-adjudications-refusal node --import tsx tools/db/promotion-check.ts --phase adjudications --database $BASE
step $F cli-precutover-refusal node --import tsx tools/db/promotion-check.ts --environment dev --phase pre-cutover --database $BASE --snapshot $V/no-such-snapshot.json
tail -3 $E/logs/cli-adjudications-refusal.log $E/logs/cli-precutover-refusal.log >> $E/$F
step $F list IR list
cat $E/logs/list.log >> $E/$F
echo "== done $(date -u +%FT%TZ)" >> $E/$F
