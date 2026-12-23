# Stream P: focused integration on private copies of the seeded + bridged base. Logs to $E/itest.txt
#   bash itest.sh pf    touched + promotion/privilege suites, per-file mode, fresh copy
#   bash itest.sh rg    release-gates, shared mode, fresh copy
source /mnt/ssd/afldb-cycle-20261223/P/scripts/env.sh
cd $P/src
phase=$1
echo "== itest $phase $(date -u +%FT%TZ) head $(git rev-parse HEAD) node $(node -v) status $(git status --porcelain | wc -l)" >> $E/itest.txt
case "$phase" in
pf)
  C=afldb_v2_p421pf_test
  step itest.txt pf-copy IR create-db $C --template afldb_v2_p421base_test
  step itest.txt pf-run H pf node --import tsx tools/v2/isolated-pg.ts run $C -- env AFLDB_TEST_PER_FILE_DB=all \
    AFLDB_TEST_PER_FILE_ADMIN_USER=afldb_v2_super AFLDB_TEST_PER_FILE_ADMIN_PASSWORD_FILE=$AFLDB_V2_PG_ROOT/secrets/superuser.pw \
    AFLDB_DRAFTGURU_BRIDGE=$P/bridge/child.json \
    node node_modules/vitest/vitest.mjs run tests/integration/draftguru-import.test.ts tests/integration/dob-enrichment-issues.test.ts \
      tests/integration/admin-draft.test.ts tests/integration/draft-linkage.test.ts tests/integration/release-gates.test.ts \
      tests/integration/privileges.test.ts tests/integration/db-promotion-receipts.test.ts \
      --reporter=default --reporter=json --outputFile=$E/reports/focused-integration-$2.json
  tail -14 $E/logs/pf-run.log >> $E/itest.txt
  step itest.txt pf-drop IR drop-db $C --acknowledge-destroy $C
  ;;
rg)
  C=afldb_v2_p421rg_test
  step itest.txt rg-copy IR create-db $C --template afldb_v2_p421base_test
  step itest.txt rg-run H rg node --import tsx tools/v2/isolated-pg.ts run $C -- env AFLDB_DRAFTGURU_BRIDGE=$P/bridge/child.json \
    node node_modules/vitest/vitest.mjs run tests/integration/release-gates.test.ts --reporter=default --reporter=json --outputFile=$E/reports/release-gates-$2.json
  tail -8 $E/logs/rg-run.log >> $E/itest.txt
  step itest.txt rg-drop IR drop-db $C --acknowledge-destroy $C
  ;;
*) echo "unknown phase"; exit 2 ;;
esac
echo "== itest $phase done $(date -u +%FT%TZ)" >> $E/itest.txt
