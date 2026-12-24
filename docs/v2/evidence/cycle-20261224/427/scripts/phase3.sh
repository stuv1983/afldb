#!/usr/bin/env bash
# Stream G (c24, ISSUE-427) phase 3: tests at the pushed branch head, Linux, Node 22.
#  1. focused integration files, per-file mode, on a copy of the bridged base (fix in place);
#  2. negative control: the new release-gates test alone with the ORIGINAL writer text swapped in (restored after);
#  3. the full DB-free suite (with and without the Brownlow rehearsal source root).
set -uo pipefail
. /mnt/ssd/afldb-cycle-20261224/G/env.sh
T=$G/tests; mkdir -p $T
REV=${REV:?REV}
cd $G/src
git fetch -q origin claude/c24-427 && git checkout -q "$REV"
echo "== phase3 start $(date -u +%FT%TZ) head $(git rev-parse HEAD) node $(node -v) status $(git status --porcelain | wc -l)"
C=afldb_v2_g427t_test
PERFILE=(env AFLDB_TEST_PER_FILE_DB=all AFLDB_TEST_PER_FILE_ADMIN_USER=afldb_v2_super
         AFLDB_TEST_PER_FILE_ADMIN_PASSWORD_FILE=$AFLDB_V2_PG_ROOT/secrets/superuser.pw AFLDB_DRAFTGURU_BRIDGE=$G/bridge/child.json)
fresh() { IR drop-db $C --acknowledge-destroy $C > /dev/null 2>&1; IR create-db $C --template afldb_v2_g427base_test > /dev/null 2>&1; }
if [ "${SKIP_INTEG:-no}" != yes ]; then
for f in release-gates draftguru-import player-matching; do
  fresh
  s=$(date +%s)
  IR run $C -- "${PERFILE[@]}" node node_modules/vitest/vitest.mjs run tests/integration/$f.test.ts \
    --reporter=default --reporter=json --outputFile=$T/integ-$f.json > $T/integ-$f.log 2>&1
  rc=$?
  echo "integ $f rc=$rc $(( $(date +%s) - s ))s $(sed 's/\x1b\[[0-9;]*m//g' $T/integ-$f.log | grep -E '^ +Tests ' | tail -1)"
done
fi
# 2. negative control (original text in place, only the ISSUE-427 test selected). phase2's importer A/B runs the M
# variant from this same checkout, so never swap the file while phase2 is running.
while [ -f $G/phase2.txt ] && ! grep -q "phase2 done" $G/phase2.txt; do sleep 20; done
F=tools/rebuild/draftguru/backlog_issues.sql
fresh
cp $G/sql/O.sql $F
IR run $C -- "${PERFILE[@]}" node node_modules/vitest/vitest.mjs run tests/integration/release-gates.test.ts \
  -t "AFLDB-ISSUE-427" > $T/negctl-release-gates.log 2>&1
rc=$?
git checkout -- $F
echo "negctl release-gates (original SQL) rc=$rc $(sed 's/\x1b\[[0-9;]*m//g' $T/negctl-release-gates.log | grep -E '^ +Tests ' | tail -1); restored status $(git status --porcelain | wc -l)"
sed 's/\x1b\[[0-9;]*m//g' $T/negctl-release-gates.log | grep -E "AssertionError|^ +[0-9]+\| .*expect" | head -4
# same selection with the fix (positive)
fresh
IR run $C -- "${PERFILE[@]}" node node_modules/vitest/vitest.mjs run tests/integration/release-gates.test.ts \
  -t "AFLDB-ISSUE-427" > $T/posctl-release-gates.log 2>&1
echo "posctl release-gates (fixed SQL) rc=$? $(sed 's/\x1b\[[0-9;]*m//g' $T/posctl-release-gates.log | grep -E '^ +Tests ' | tail -1)"
IR drop-db $C --acknowledge-destroy $C > /dev/null 2>&1
# 3. DB-free suite
if [ "${SKIP_UNIT:-no}" != yes ]; then
for mode in root noroot; do
  s=$(date +%s)
  if [ $mode = root ]; then
    env -u AFLDB_TEST_DATABASE_URL AFLDB_BROWNLOW_REHEARSAL_SOURCE_ROOT=/mnt/ssd/afldb-retained-sources/i413-afl-api-2025-20261222 \
      node node_modules/vitest/vitest.mjs run --exclude "tests/integration/**" --reporter=default --reporter=json --outputFile=$T/unit-$mode.json > $T/unit-$mode.log 2>&1
  else
    env -u AFLDB_TEST_DATABASE_URL -u AFLDB_BROWNLOW_REHEARSAL_SOURCE_ROOT \
      node node_modules/vitest/vitest.mjs run --exclude "tests/integration/**" --reporter=default --reporter=json --outputFile=$T/unit-$mode.json > $T/unit-$mode.log 2>&1
  fi
  rc=$?
  echo "unit $mode rc=$rc $(( $(date +%s) - s ))s $(sed 's/\x1b\[[0-9;]*m//g' $T/unit-$mode.log | grep -E '^ +(Test Files|Tests) ' | tr -s ' ' | tr '\n' ' ')"
done
fi
echo "status at end $(git status --porcelain | wc -l)"
echo "== phase3 done $(date -u +%FT%TZ)"
