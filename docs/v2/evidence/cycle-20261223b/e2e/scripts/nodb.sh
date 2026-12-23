# Stream E: DB-free gates on the branch, in the test checkout $V/src (snapshots staged, .venv), Node 22.
set -uo pipefail
source /mnt/ssd/afldb-cycle-20261223b/E/scripts/env.sh
F=nodb.txt; REV=${1:?rev}
cd $V/src && git fetch -q origin claude/c23b-e2e && git checkout -q --detach $REV || exit 3
echo "== start $(date -u +%FT%TZ) head $(git rev-parse HEAD) node $(node -v) status $(git status --porcelain | wc -l) .env:$(test -e .env && echo PRESENT || echo absent)" >> $E/$F
VT="node node_modules/vitest/vitest.mjs run"
step $F preflight npm run test:preflight
step $F focused $VT tests/playwright-timeout-policy.test.ts
tail -5 $E/logs/focused.log >> $E/$F
step $F typecheck H typecheck npm run typecheck
step $F lintgate H lintgate npm run lint:gate
tail -4 $E/logs/lintgate.log >> $E/$F
step $F unit-root H unit-root env AFLDB_BROWNLOW_REHEARSAL_SOURCE_ROOT=$ROOT413 $VT --exclude "tests/integration/**" --reporter=default --reporter=json --outputFile.json=$E/reports/unit-root.json
tail -6 $E/logs/unit-root.log >> $E/$F
echo "status: $(git status --porcelain | wc -l)" >> $E/$F
echo "== done $(date -u +%FT%TZ)" >> $E/$F
