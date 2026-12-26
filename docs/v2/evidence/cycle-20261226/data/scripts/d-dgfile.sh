# one integration file alone, on its own copy of the rebuilt base: d-dgfile.sh <checkout> <tag> [file]
source "$(dirname "$0")/d-env.sh"; cd $1 || exit 1; db=afldb_v2_c1226dg$2_test; export AFLDB_PYTHON=$1/.venv/bin/python; echo "head $(git rev-parse HEAD)"
IR create-db $db --template afldb_v2_rb_c1226d_test > /dev/null; IR run $db -- npx vitest run tests/integration/${3:-draftguru-import}.test.ts --reporter=default --reporter=json --outputFile=$L/dg-$2.json > $L/dg-$2.log 2>&1; echo "rc=$?"
sed 's/\x1b\[[0-9;]*m//g' $L/dg-$2.log | grep -E '^ *(Test Files|Tests) |FAIL|statement timeout|test.ts:[0-9]+:'; IR drop-db $db --acknowledge-destroy $db > /dev/null; echo DGFILE-DONE
