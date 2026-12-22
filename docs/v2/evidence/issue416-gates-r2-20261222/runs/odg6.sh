#!/usr/bin/env bash
# ISSUE-416 OD-G6 delta: focused suites only (release-gates shared on a fresh copy, the DB-free importer suite, the two
# Python importer contracts, typecheck) plus the two backlog corruptions. Every DSN from isolated-pg.
set -u
LBL=${LBL:?label}
source /mnt/ssd/afldb-i416r2-20261222T0620Z/env.sh
R=$W/runs/odg6-$LBL; mkdir -p "$R"
git pull -q --ff-only; echo "head $(git log -1 --format=%H)"
( unset AFLDB_TEST_DATABASE_URL; node node_modules/vitest/vitest.mjs run tests/draftguru-import.test.ts tests/data-overrides-source-contract.test.ts \
    --reporter=dot --reporter=json --outputFile.json="$R/dbfree.json" > "$R/dbfree.log" 2>&1; echo "db-free rc=$?" )
summ "$R/dbfree.json" draftguru-import+source-contract | grep -v SKIPPED
for f in draftguru_link_only_contract draftguru_import_atomicity_contract; do
  .venv/bin/python tests/python/$f.py > "$R/py-$f.out" 2>&1; echo "$f rc=$? pass=$(grep -c '^  PASS' "$R/py-$f.out") fail=$(grep -c '^  FAIL' "$R/py-$f.out")"
done
npm run -s typecheck > "$R/typecheck.log" 2>&1; echo "typecheck rc=$?"
copy afldb_v2_${LBL}base_test afldb_v2_i416g6_test >/dev/null
vt afldb_v2_i416g6_test "$R/rg.json" tests/integration/release-gates.test.ts > "$R/rg.log" 2>&1; echo "vitest rc=$?"; summ "$R/rg.json" release-gates
IR drop-db afldb_v2_i416g6_test --acknowledge-destroy afldb_v2_i416g6_test >/dev/null
bash $W/neg.sh backlog backlogstray | grep -E "^==|: passed|FAILED gate: draft links > records"
echo "git status (must be empty):"; git status --porcelain
echo ODG6-DONE
