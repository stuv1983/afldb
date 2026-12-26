# d-itest.sh <sha> <file stem>...: integration files at <sha>, each on its own copy of this stream's rebuilt base
source "$(dirname "$0")/d-env.sh"; cd $W/chk; git fetch -q origin claude/c1227-data; git checkout -q --detach "$1" || exit 1; shift; echo "revision $(git rev-parse HEAD)"
for f in "$@"; do n=$(tr -cd a-z <<< "$f" | cut -c1-24); db=afldb_v2_c1227dt${n}_test; IR create-db $db --template afldb_v2_rb_c1227d_test > /dev/null
  step it-$n H it-$n node --import tsx tools/v2/isolated-pg.ts run $db -- node node_modules/vitest/vitest.mjs run tests/integration/$f.test.ts --no-color; echo "$f"; grep -E '×|FAIL|Test Files|  Tests |Errors' $L/it-$n.log
  IR drop-db $db --acknowledge-destroy $db > /dev/null; done; echo ITEST-DONE
