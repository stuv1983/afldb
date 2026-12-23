#!/usr/bin/env bash
# Stream A: DB-free gates on the fix workspace (after its build finished): preflight, full DB-free suite, typecheck,
# lint gate, each under the heavy semaphore, with exit codes. Node 22, in-tree .venv, staged snapshots, no test DB.
set -u
A=/mnt/ssd/afldb-cycle-20261223b/A; H=/mnt/ssd/afldb-cycle-20261223b/heavy.sh
export PATH=$HOME/.nvm/versions/node/v22.23.2/bin:$PATH; unset NODE_OPTIONS NODE_PATH AFLDB_TEST_DATABASE_URL
cd $A/fix/src; mkdir -p $A/gates
echo "head $(git rev-parse HEAD) node $(node -v) status [$(git status --porcelain | tr '\n' ' ')]"
npm run -s test:preflight > $A/gates/preflight.log 2>&1; echo "preflight rc=$?"
$H A:unit -- bash -c "cd $A/fix/src && npm run -s test:unit > $A/gates/unit.log 2>&1"; echo "unit rc=$?"
grep -E "Test Files|Tests " $A/gates/unit.log | tail -2
$H A:typecheck -- bash -c "cd $A/fix/src && npm run -s typecheck > $A/gates/typecheck.log 2>&1"; echo "typecheck rc=$?"
$H A:lint -- bash -c "cd $A/fix/src && npm run -s lint:gate > $A/gates/lint.log 2>&1"; echo "lint rc=$?"
tail -3 $A/gates/lint.log
echo GATES-DONE
