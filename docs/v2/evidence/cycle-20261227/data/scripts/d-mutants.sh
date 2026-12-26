# mut.sh <sha>: the new tests against the old code (origin/main b5fcd051), one file at a time, on a copy of the base
source "$(dirname "$0")/d-env.sh"; cd $W/chk; git checkout -q --detach "$1" || exit 1; db=afldb_v2_c1227dmut_test; IR create-db $db --template afldb_v2_rb_c1227d_test > /dev/null
go() { echo "== $1 as on origin/main b5fcd051"; git show b5fcd051:$1 > $1; IR run $db -- node node_modules/vitest/vitest.mjs run $2 --no-color -t "$3" > $L/mut.log 2>&1; echo "vitest exit $?"; grep -E '^ +(✓|×)|  Tests ' $L/mut.log; git checkout -q -- $1; }
go tools/migration/enrich_birth_dates_afltables.py tests/integration/dob-enrichment-issues.test.ts 'the stage judges the date stored when it writes'
go src/db/queries/player-discrepancies.ts tests/integration/player-discrepancy-durability.test.ts 'the connection is lost'
git status --porcelain -uno; IR drop-db $db --acknowledge-destroy $db > /dev/null; echo MUT-DONE
