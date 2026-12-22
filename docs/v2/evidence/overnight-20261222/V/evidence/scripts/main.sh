# Stream V main lane (sequential, one heavy slot at a time): integration list (tier P copy, then seeded copy), release-gates
# alone, every dedicated profile and own-base suite, then ISSUE-265 Phase B. docs/testing.md sections 4-6 at CAND-M.
set -uo pipefail
source /mnt/ssd/afldb-overnight-20261222/V/scripts/env.sh
F=main.txt
BASE=afldb_v2_vcmbase_test; OV=afldb_v2_rb_vcmp_overlay_test; SO=afldb_v2_vcmschema_test
ISO="node --import tsx tools/v2/isolated-pg.ts"
VT="node node_modules/vitest/vitest.mjs run"
PF="env AFLDB_TEST_PER_FILE_DB=all AFLDB_TEST_PER_FILE_ADMIN_USER=afldb_v2_super AFLDB_TEST_PER_FILE_ADMIN_PASSWORD_FILE=$AFLDB_V2_PG_ROOT/secrets/superuser.pw AFLDB_DRAFTGURU_BRIDGE=$V/bridge/child.json"
ILIST="tests/integration/ tests/fitzroy-core-import.test.ts tests/special-records-replay-parity.test.ts"
waitfor() { until grep -q "$1" $E/dbchain.txt; do grep -q "rc=[1-9]" $E/dbchain.txt && { echo "dbchain failed" >> $E/$F; exit 1; }; sleep 30; done; }
waitnodb() { until grep -q "== done" $E/nodb.txt; do sleep 30; done; }
vline() { grep -h "dedicated-suite-verify:\|run-dedicated-suite:" $E/logs/$1.log | sed 's/^/    /' >> $E/$F; }
DS() { bash tools/dev/run-dedicated-suite.sh "$@"; }
waitfor SCHEMA-READY
waitnodb
echo "== start $(date -u +%FT%TZ) head $(git rev-parse HEAD)" >> $E/$F

# 1. Integration list, per-file, on a copy of the tier P overlay (authoritative row of section 6)
C=afldb_v2_vcmintp_test
step $F create-intp IR create-db $C --template $OV
step $F preflight-tierp IR run $C -- npm run test:preflight -- --expect-base tier-p
step $F integ-tierp H integ-tierp $ISO run $C -- $PF $VT $ILIST --reporter=default --reporter=json --outputFile.json=$E/reports/integ-tierp.json
step $F drop-intp IR drop-db $C --acknowledge-destroy $C

# 2. Dedicated profiles (tools/dev/run-dedicated-suite.sh, verified by dedicated-suite-verify.ts)
step $F ded-od5 H od5 bash tools/dev/run-dedicated-suite.sh $BASE afldb_v2_rb_vcmod5_test --profile od5; vline ded-od5
step $F ded-bpop H bpop env AFLDB_POPULATED_REHEARSAL_STATE=1 bash tools/dev/run-dedicated-suite.sh $BASE afldb_v2_vcmbpop_test --profile brownlow-pending-populated; vline ded-bpop
step $F ded-gridley H gridley bash tools/dev/run-dedicated-suite.sh $OV afldb_v2_vcmgc_test --profile gridley-tierp; vline ded-gridley
step $F ded-bpolicy-2025 H bpolicy-2025 env AFLDB_BROWNLOW_REHEARSAL_SOURCE_ROOT=$ROOT413 bash tools/dev/run-dedicated-suite.sh $BASE afldb_v2_brownlow_policy_final_test --profile brownlow-policy-2025; vline ded-bpolicy-2025
step $F ded-belig-2025 H belig-2025 env AFLDB_BROWNLOW_REHEARSAL_SOURCE_ROOT=$ROOT413 bash tools/dev/run-dedicated-suite.sh $BASE afldb_v2_brownlow_tristate_twelve_test --profile brownlow-eligibility-2025; vline ded-belig-2025
# the non-strict profiles without the root: must verify with exactly the declared ISSUE-413 blocked skips
step $F ded-bpolicy-noroot H bpolicy-noroot bash tools/dev/run-dedicated-suite.sh $BASE afldb_v2_brownlow_policy_final_test --profile brownlow-policy; vline ded-bpolicy-noroot
step $F ded-belig-noroot H belig-noroot bash tools/dev/run-dedicated-suite.sh $BASE afldb_v2_brownlow_tristate_twelve_test --profile brownlow-eligibility; vline ded-belig-noroot
# Coleman on its schema-only base, and the populated negative control (must NOT verify)
step $F ded-coleman-schema bash tools/dev/run-dedicated-suite.sh $SO afldb_v2_vcmcoleman_test --min-passed 28 -- tests/integration/v2-coleman-publication.test.ts; vline ded-coleman-schema
step $F ded-coleman-populated-neg bash tools/dev/run-dedicated-suite.sh $BASE afldb_v2_vcmcolpop_test --min-passed 28 -- tests/integration/v2-coleman-publication.test.ts; vline ded-coleman-populated-neg
# import-role-match-lock on an rb copy of the seeded base; the import DSN is set inside the child, never on argv
step $F create-mlock IR create-db afldb_v2_rb_vcmmlock_test --template $BASE
step $F match-lock IR run afldb_v2_rb_vcmmlock_test -- sh -c 'AFLDB_ISSUE274_IMPORT_LOCK=1 AFLDB_ISSUE274_IMPORT_LOCK_DSN="$AFLDB_TEST_IMPORT_DATABASE_URL" exec node node_modules/vitest/vitest.mjs run tests/integration/import-role-match-lock.test.ts --reporter=default --reporter=json --outputFile.json='$E'/reports/match-lock.json'
step $F verify-match-lock node --import tsx tools/dev/dedicated-suite-verify.ts verify --report $E/reports/match-lock.json --min-passed 1 --file tests/integration/import-role-match-lock.test.ts; vline verify-match-lock
step $F drop-mlock IR drop-db afldb_v2_rb_vcmmlock_test --acknowledge-destroy afldb_v2_rb_vcmmlock_test
# db-promotion-receipts: the ISSUE-322 recipe (migrated base plus three template copies)
I3=afldb_v2_i322_base_test
step $F create-i322 IR create-db $I3
step $F migrate-i322 IR run $I3 -- node node_modules/tsx/dist/cli.mjs tools/db/migrate.ts --target test
step $F priv-i322 IR run $I3 -- node node_modules/tsx/dist/cli.mjs tools/db/privileges.ts --target test
for x in nonempty live cand; do step $F create-i322-$x IR create-db afldb_v2_i322_${x}_test --template $I3; done
step $F receipts IR run $I3 -- $VT tests/integration/db-promotion-receipts.test.ts --reporter=default --reporter=json --outputFile.json=$E/reports/receipts.json
step $F verify-receipts node --import tsx tools/dev/dedicated-suite-verify.ts verify --report $E/reports/receipts.json --min-passed 7 --file tests/integration/db-promotion-receipts.test.ts; vline verify-receipts
# isolated-populated-lifecycle: a fresh migrated rb database plus load_reference_data.py, ALL groups (ISSUE-412 section 7 recipe)
LC=afldb_v2_rb_vcmlc_test
step $F create-lc IR create-db $LC
step $F migrate-lc IR run $LC -- node node_modules/tsx/dist/cli.mjs tools/db/migrate.ts --target test
step $F priv-lc IR run $LC -- node node_modules/tsx/dist/cli.mjs tools/db/privileges.ts --target test
step $F refload-lc IR run $LC -- sh -c 'AFLDB_SKIP_DOTENV=1 exec "$AFLDB_PYTHON" tools/migration/load_reference_data.py'
mkdir -p $V/lc-capture
step $F lifecycle H lifecycle $ISO run $LC -- env AFLDB_POPULATED_LIFECYCLE=1 AFLDB_REBUILD_CAPTURE_ROOT=$V/lc-capture $VT tests/integration/isolated-populated-lifecycle.test.ts --reporter=default --reporter=json --outputFile.json=$E/reports/lifecycle.json
step $F verify-lifecycle node --import tsx tools/dev/dedicated-suite-verify.ts verify --report $E/reports/lifecycle.json --min-passed 17 --file tests/integration/isolated-populated-lifecycle.test.ts; vline verify-lifecycle

# 3. release-gates alone, shared mode, on a fresh copy of the seeded base (section 6: 79 / 0 / 3)
C=afldb_v2_vcmrg_test
step $F create-rg IR create-db $C --template $BASE
step $F release-gates H release-gates $ISO run $C -- env AFLDB_DRAFTGURU_BRIDGE=$V/bridge/child.json $VT tests/integration/release-gates.test.ts --reporter=default --reporter=json --outputFile.json=$E/reports/release-gates.json
step $F drop-rg IR drop-db $C --acknowledge-destroy $C

# 4. Integration list, per-file, on a copy of the seeded base (section 6: G-a, G-b, N7 fail by design without tier P)
C=afldb_v2_vcmints_test
step $F create-ints IR create-db $C --template $BASE
step $F preflight-seeded IR run $C -- npm run test:preflight -- --expect-base seeded
step $F integ-seeded H integ-seeded $ISO run $C -- $PF $VT $ILIST --reporter=default --reporter=json --outputFile.json=$E/reports/integ-seeded.json
step $F drop-ints IR drop-db $C --acknowledge-destroy $C

step $F list IR list
cat $E/logs/list.log >> $E/$F
echo "status: $(git status --porcelain | wc -l)" >> $E/$F
echo "== MAIN-DONE $(date -u +%FT%TZ)" >> $E/$F

# 5. ISSUE-265 Phase B: its own private cluster (port 55631), scrubbed environment
( unset AFLDB_V2_PG_ROOT AFLDB_V2_PG_PORT AFLDB_V2_PG_BIN AFLDB_PYTHON AFLDB_REBUILD_CAPTURE_ROOT
  step $F phaseb H phaseb tools/dev/run-issue265-phase-b.sh --workspace $V/afldb-vcm-phaseb-20261222 --port 55631 --checkout $V/src --remove )
tail -5 $E/logs/phaseb.log >> $E/$F
echo "== ALL-DONE $(date -u +%FT%TZ)" >> $E/$F
