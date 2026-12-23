# Stream B: focused test, then the full DB-free suite (Node 22, semaphore). No database variable is set.
set -uo pipefail
source /mnt/ssd/afldb-cycle-20261223b/B/val/scripts/env.sh
F=nodb.txt
echo "== start $(date -u +%FT%TZ) head $(git rev-parse HEAD) node $(node -v) npm $(npm -v) python $($AFLDB_PYTHON --version 2>&1) .env:$(test -e .env && echo PRESENT || echo absent) uid=$(id -u)" >> $E/$F
VT="node node_modules/vitest/vitest.mjs run"
step $F preflight npm run test:preflight
step $F focused $VT tests/deploy-web-unit.test.ts --reporter=default --reporter=json --outputFile.json=$E/reports/focused.json
step $F focused-fb1 $VT tests/deploy-web-unit.test.ts -t "F-B1" --reporter=default
step $F typecheck H typecheck npm run typecheck
step $F unit-noroot H unit-noroot npm run test:unit -- --reporter=default --reporter=json --outputFile.json=$E/reports/unit-noroot.json
echo "status: $(git status --porcelain | wc -l)" >> $E/$F
echo "== done $(date -u +%FT%TZ)" >> $E/$F
