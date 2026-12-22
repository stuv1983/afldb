# Dedicated steps through tools/dev/run-dedicated-suite.sh (verified runner) and the documented own-base suites.
set -uo pipefail
source /mnt/ssd/afldb-c1222-final-20261222T0318Z/env.sh
E=$W/evidence; mkdir -p $E/logs $E/reports
ROOT=/mnt/ssd/afldb-retained-sources/i413-afl-api-2025-20261222
BASE=afldb_v2_c1222fbase_test; OV=afldb_v2_rb_c1222fp_overlay_test; SO=afldb_v2_c1222fschema_test
waitfor() { until grep -q "$1" $E/dbchain.txt; do grep -q "rc=[1-9]" $E/dbchain.txt && { echo "dbchain failed" >> $E/dedicated.txt; exit 1; }; sleep 30; done; }
r() { local name=$1; shift; local t0=$(date +%s); "$@" > $E/logs/ded-$name.log 2>&1; local rc=$?; echo "$name rc=$rc $(( $(date +%s)-t0 ))s $(date -u +%FT%TZ)" >> $E/dedicated.txt; grep -h "dedicated-suite-verify:\|run-dedicated-suite:" $E/logs/ded-$name.log | sed 's/^/    /' >> $E/dedicated.txt; }
DS() { bash tools/dev/run-dedicated-suite.sh "$@"; }
waitfor BASE-READY
echo "== start $(date -u +%FT%TZ)" >> $E/dedicated.txt
r od5 DS $BASE afldb_v2_rb_c1222fod5_test --profile od5
r bpop env AFLDB_POPULATED_REHEARSAL_STATE=1 bash tools/dev/run-dedicated-suite.sh $BASE afldb_v2_c1222fbpop_test --profile brownlow-pending-populated
r bpolicy-2025 env AFLDB_BROWNLOW_REHEARSAL_SOURCE_ROOT=$ROOT bash tools/dev/run-dedicated-suite.sh $BASE afldb_v2_brownlow_policy_final_test --profile brownlow-policy-2025
r belig-2025 env AFLDB_BROWNLOW_REHEARSAL_SOURCE_ROOT=$ROOT bash tools/dev/run-dedicated-suite.sh $BASE afldb_v2_brownlow_tristate_twelve_test --profile brownlow-eligibility-2025
waitfor OVERLAY-READY
r gridley DS $OV afldb_v2_c1222fgc_test --profile gridley-tierp
waitfor SCHEMA-READY
r coleman-schema DS $SO afldb_v2_c1222fcoleman_test --min-passed 28 -- tests/integration/v2-coleman-publication.test.ts
# Negative control: Coleman on a populated copy must NOT be accepted by the verified runner (by-design beforeAll refusal).
r coleman-populated-neg DS $BASE afldb_v2_c1222fcolpop_test --min-passed 28 -- tests/integration/v2-coleman-publication.test.ts
# import-role-match-lock on an rb copy of the seeded base; its own import DSN is set inside the child, never on argv.
r create-mlock IR create-db afldb_v2_rb_c1222fmlock_test --template $BASE
r match-lock IR run afldb_v2_rb_c1222fmlock_test -- sh -c 'AFLDB_ISSUE274_IMPORT_LOCK=1 AFLDB_ISSUE274_IMPORT_LOCK_DSN="$AFLDB_TEST_IMPORT_DATABASE_URL" exec node node_modules/vitest/vitest.mjs run tests/integration/import-role-match-lock.test.ts --reporter=default --reporter=json --outputFile.json='$E'/reports/match-lock.json'
r verify-match-lock node --import tsx tools/dev/dedicated-suite-verify.ts verify --report $E/reports/match-lock.json --min-passed 1 --file tests/integration/import-role-match-lock.test.ts
r drop-mlock IR drop-db afldb_v2_rb_c1222fmlock_test --acknowledge-destroy afldb_v2_rb_c1222fmlock_test
# db-promotion-receipts: the ISSUE-322 recipe (migrated base plus three template copies).
I3=afldb_v2_i322_base_test
r create-i322 IR create-db $I3
r migrate-i322 IR run $I3 -- node node_modules/tsx/dist/cli.mjs tools/db/migrate.ts --target test
r priv-i322 IR run $I3 -- node node_modules/tsx/dist/cli.mjs tools/db/privileges.ts --target test
for x in nonempty live cand; do r create-i322-$x IR create-db afldb_v2_i322_${x}_test --template $I3; done
r receipts IR run $I3 -- node node_modules/vitest/vitest.mjs run tests/integration/db-promotion-receipts.test.ts --reporter=default --reporter=json --outputFile.json=$E/reports/receipts.json
r verify-receipts node --import tsx tools/dev/dedicated-suite-verify.ts verify --report $E/reports/receipts.json --min-passed 7 --file tests/integration/db-promotion-receipts.test.ts
# isolated-populated-lifecycle: a fresh migrated rb database plus the sources reference group (as afldb_import).
LC=afldb_v2_rb_c1222flc_test
r create-lc IR create-db $LC
r migrate-lc IR run $LC -- node node_modules/tsx/dist/cli.mjs tools/db/migrate.ts --target test
r priv-lc IR run $LC -- node node_modules/tsx/dist/cli.mjs tools/db/privileges.ts --target test
r refload-lc IR run $LC -- sh -c 'AFLDB_SKIP_DOTENV=1 exec "$AFLDB_PYTHON" tools/migration/load_reference_data.py --groups sources'
mkdir -p $W/lc-capture
r lifecycle IR run $LC -- env AFLDB_POPULATED_LIFECYCLE=1 AFLDB_REBUILD_CAPTURE_ROOT=$W/lc-capture node node_modules/vitest/vitest.mjs run tests/integration/isolated-populated-lifecycle.test.ts --reporter=default --reporter=json --outputFile.json=$E/reports/lifecycle.json
r verify-lifecycle node --import tsx tools/dev/dedicated-suite-verify.ts verify --report $E/reports/lifecycle.json --min-passed 17 --file tests/integration/isolated-populated-lifecycle.test.ts
r list IR list
cat $E/logs/ded-list.log >> $E/dedicated.txt
echo "status: $(git status --porcelain | wc -l)" >> $E/dedicated.txt
echo "== done $(date -u +%FT%TZ)" >> $E/dedicated.txt
