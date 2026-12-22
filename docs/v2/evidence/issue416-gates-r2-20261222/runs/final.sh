#!/usr/bin/env bash
# ISSUE-416 r2 consolidated validation: DB-free suite, typecheck, lint gate, and the integration list per-file on a copy of
# the bridged seeded base. Every DSN from isolated-pg.
set -u
LBL=${LBL:?label}
source /mnt/ssd/afldb-i416r2-20261222T0620Z/env.sh
R=$W/runs/final-$LBL; mkdir -p "$R"
git pull -q --ff-only; echo "head $(git log -1 --format=%H)"
( unset AFLDB_TEST_DATABASE_URL; node node_modules/vitest/vitest.mjs run --exclude "tests/integration/**" \
    --reporter=dot --reporter=json --outputFile.json="$R/unit.json" > "$R/unit.log" 2>&1; echo "unit vitest rc=$?" )
summ "$R/unit.json" db-free | head -40
npm run -s typecheck > "$R/typecheck.log" 2>&1; echo "typecheck rc=$?"
npm run -s lint:gate > "$R/lint.log" 2>&1; echo "lint:gate rc=$?"; tail -3 "$R/lint.log"
for f in draftguru_link_only_contract draftguru_import_atomicity_contract ladder_identity_contract; do
  .venv/bin/python tests/python/$f.py > "$R/py-$f.out" 2>&1; echo "$f rc=$? pass=$(grep -c '^  PASS' "$R/py-$f.out") fail=$(grep -c '^  FAIL' "$R/py-$f.out")"
  grep '^  FAIL' "$R/py-$f.out" | cut -c1-200
done
copy afldb_v2_${LBL}base_test afldb_v2_i416pf_test >/dev/null
IR run afldb_v2_i416pf_test -- env AFLDB_TEST_PER_FILE_DB=all AFLDB_TEST_PER_FILE_ADMIN_USER=afldb_v2_super \
  AFLDB_TEST_PER_FILE_ADMIN_PASSWORD_FILE=$AFLDB_V2_PG_ROOT/secrets/superuser.pw AFLDB_DRAFTGURU_BRIDGE=$W/bridge/child-$LBL.json \
  node node_modules/vitest/vitest.mjs run tests/integration/ tests/fitzroy-core-import.test.ts tests/special-records-replay-parity.test.ts \
  --reporter=dot --reporter=json --outputFile.json="$R/integration.json" > "$R/integration.log" 2>&1; echo "integration vitest rc=$?"
node -e '
  const r = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8"));
  console.log(`integration per-file: files ${r.testResults.length}, passed ${r.numPassedTests}, failed ${r.numFailedTests}, skipped ${r.numPendingTests}`);
  for (const f of r.testResults) for (const a of f.assertionResults.filter((a) => a.status === "failed")) console.log("  FAILED " + f.name.split("/src/").pop() + " > " + a.title.slice(0, 140));
  const rg = r.testResults.find((f) => f.name.endsWith("release-gates.test.ts"));
  const c = (s) => rg.assertionResults.filter((a) => a.status === s).length;
  console.log(`  release-gates within: passed ${c("passed")}, failed ${c("failed")}, skipped ${c("pending") + c("skipped")}`);
  for (const n of ["dob-enrichment-issues", "draftguru-import", "admin-draft", "draft-linkage", "db-test-rebuild"]) {
    const f = r.testResults.find((f) => f.name.endsWith(`integration/${n}.test.ts`));
    if (f) console.log(`  ${n}: ${f.assertionResults.filter((a) => a.status === "passed").length} passed, ${f.assertionResults.filter((a) => a.status === "failed").length} failed, ${f.assertionResults.filter((a) => a.status === "pending" || a.status === "skipped").length} skipped`);
  }' "$R/integration.json"
IR drop-db afldb_v2_i416pf_test --acknowledge-destroy afldb_v2_i416pf_test >/dev/null
IR list 2>/dev/null | grep -E "afldb_v2_" | grep -vE "rb_${LBL}_test|${LBL}base_test" || echo "no stray databases"
echo "git status (must be empty):"; git status --porcelain
echo FINAL-DONE
