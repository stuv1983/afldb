#!/usr/bin/env bash
# Stream D (AFLDB-ISSUE-411): DB-free checks on Linux Node 22. No database URL anywhere in the environment.
set -u
export PATH=$HOME/.nvm/versions/node/v22.23.2/bin:$PATH
unset NODE_OPTIONS NODE_PATH AFLDB_TEST_DATABASE_URL DATABASE_URL
W=/mnt/ssd/afldb-overnight-20261222/D
cd $W/src
out=$W/checks
mkdir -p $out
node --version > $out/node.txt
npm run typecheck > $out/typecheck.log 2>&1; echo "typecheck rc=$?" | tee $out/rc.txt
npm run lint:gate > $out/lint-gate.log 2>&1; echo "lint:gate rc=$?" | tee -a $out/rc.txt
npx vitest run tests/public-fixtures.test.ts tests/site-design.test.ts tests/site-design-parity.test.ts \
  tests/settle-season-revalidation.test.ts tests/admin-fixture-actions.test.ts tests/auth.test.ts \
  tests/v2-fixture-contract.test.ts tests/afl-api-cutover.test.ts tests/afl-api-ingestion-safety.test.ts \
  tests/admin-draft-actions.test.ts tests/awards-admin.test.ts tests/awards-replace-panel.test.ts tests/seo.test.ts \
  tests/v2-season-seal.test.ts \
  > $out/focused.log 2>&1; echo "focused vitest rc=$?" | tee -a $out/rc.txt
grep -E "Test Files|Tests " $out/focused.log | tee -a $out/rc.txt
