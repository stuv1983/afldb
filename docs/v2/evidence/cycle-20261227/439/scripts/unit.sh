. /mnt/ssd/afldb-cycle-20261227/439/bin/env.sh
cd $W/new; export AFLDB_PYTHON=$W/new/.venv/bin/python; git rev-parse HEAD; env | grep -c "AFLDB_TEST_DATABASE_URL"
npm run test:unit -- --no-color > $W/unit.log 2>&1; echo "UNIT_EXIT $?"; grep -E "Test Files|Tests |FAIL" $W/unit.log | head -40
npm run typecheck > $W/tc.log 2>&1; echo "TYPECHECK_EXIT $?"
npm run lint:gate > $W/lint.log 2>&1; echo "LINT_EXIT $?"; tail -2 $W/lint.log
