# Stream Q: branch validation on Linux, Node 22, in $Q/src (claude/c23b-419). Logs to $E/itest.txt / $E/checks.txt.
#   bash itest.sh fetch <sha>   fetch the pushed branch head into $Q/src and detach at it (status must stay clean)
#   bash itest.sh pf <tag>      focused integration, per-file DBs, on a fresh copy of the seeded + bridged base
#   bash itest.sh dob <tag>     dob-enrichment-issues only (per-file), for a quick re-run or a mutation proof
#   bash itest.sh receipts <tag>  db-promotion-receipts with its own i322 templates (migrated + privileged at head)
#   bash itest.sh checks <tag>  typecheck, lint:gate, full DB-free suite
source /mnt/ssd/afldb-cycle-20261223b/Q/scripts/env.sh
cd $Q/src
phase=$1; tag=${2:-r1}
hdr() { echo "== $1 $tag $(date -u +%FT%TZ) head $(git rev-parse HEAD) node $(node -v) status $(git status --porcelain | wc -l)" >> $E/$2; }
pf() {  # pf <copy-name> <files...>
  local C=$1; shift
  step itest.txt pf-copy-$tag IR create-db $C --template afldb_v2_q419base_test
  step itest.txt pf-run-$tag H pf-$tag node --import tsx tools/v2/isolated-pg.ts run $C -- env AFLDB_TEST_PER_FILE_DB=all \
    AFLDB_TEST_PER_FILE_ADMIN_USER=afldb_v2_super AFLDB_TEST_PER_FILE_ADMIN_PASSWORD_FILE=$AFLDB_V2_PG_ROOT/secrets/superuser.pw \
    AFLDB_DRAFTGURU_BRIDGE=$Q/bridge/child.json \
    node node_modules/vitest/vitest.mjs run "$@" --reporter=default --reporter=json --outputFile=$E/reports/integration-$tag.json
  sed "s/\x1b\[[0-9;]*m//g" $E/logs/pf-run-$tag.log | grep -E "Test Files|Tests |FAIL|✗|×" | head -40 >> $E/itest.txt
  step itest.txt pf-drop-$tag IR drop-db $C --acknowledge-destroy $C
}
case "$phase" in
fetch)
  git fetch -q origin claude/c23b-419 && git -c advice.detachedHead=false checkout -q "${2:?sha}" && echo "fetched; head $(git rev-parse HEAD) status $(git status --porcelain | wc -l)" >> $E/itest.txt
  ;;
pf)
  hdr itest itest.txt
  pf afldb_v2_q419pf_test tests/integration/draftguru-import.test.ts tests/integration/dob-enrichment-issues.test.ts \
    tests/integration/admin-draft.test.ts tests/integration/draft-linkage.test.ts tests/integration/release-gates.test.ts \
    tests/integration/privileges.test.ts
  ;;
dob)
  hdr itest-dob itest.txt
  pf afldb_v2_q419dob_test tests/integration/dob-enrichment-issues.test.ts
  ;;
receipts)
  hdr receipts itest.txt
  B=afldb_v2_i322_base_test
  for d in afldb_v2_i322_pre_test afldb_v2_i322_cand_test afldb_v2_i322_live_test afldb_v2_i322_nonempty_test $B; do
    IR drop-db $d --acknowledge-destroy $d >> $E/itest.txt 2>&1 || true; done
  step itest.txt rc-create-$tag IR create-db $B
  step itest.txt rc-migrate-$tag IR run $B -- node --import tsx tools/db/migrate.ts --target test
  step itest.txt rc-privileges-$tag IR run $B -- node --import tsx tools/db/privileges.ts --target test
  for d in nonempty live cand; do step itest.txt rc-tpl-$d-$tag IR create-db afldb_v2_i322_${d}_test --template $B; done
  step itest.txt rc-run-$tag H receipts node --import tsx tools/v2/isolated-pg.ts run $B -- node node_modules/vitest/vitest.mjs run \
    tests/integration/db-promotion-receipts.test.ts --reporter=default --reporter=json --outputFile=$E/reports/receipts-$tag.json
  sed "s/\x1b\[[0-9;]*m//g" $E/logs/rc-run-$tag.log | grep -E "Test Files|Tests " >> $E/itest.txt
  for d in afldb_v2_i322_pre_test afldb_v2_i322_cand_test afldb_v2_i322_live_test afldb_v2_i322_nonempty_test $B; do
    IR drop-db $d --acknowledge-destroy $d >> $E/itest.txt 2>&1 || true; done
  ;;
checks)
  hdr checks checks.txt
  step checks.txt typecheck-$tag H typecheck npx tsc --noEmit -p tsconfig.json
  step checks.txt lintgate-$tag H lintgate npm run lint:gate
  tail -3 $E/logs/lintgate-$tag.log >> $E/checks.txt
  step checks.txt unit-$tag H unit node node_modules/vitest/vitest.mjs run --exclude "tests/integration/**" \
    --reporter=default --reporter=json --outputFile=$E/reports/unit-$tag.json
  sed "s/\x1b\[[0-9;]*m//g" $E/logs/unit-$tag.log | grep -E "Test Files|Tests |FAIL" | head -20 >> $E/checks.txt
  ;;
*) echo "unknown phase"; exit 2 ;;
esac
echo "== $phase $tag done $(date -u +%FT%TZ)" >> $E/itest.txt
