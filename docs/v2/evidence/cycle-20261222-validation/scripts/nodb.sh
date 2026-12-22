# DB-free gates. No database variable is set (env.sh unsets them; the checkout has no .env).
set -uo pipefail
source /mnt/ssd/afldb-c1222-final-20261222T0318Z/env.sh
E=$W/evidence; mkdir -p $E/logs $E/reports
ROOT=/mnt/ssd/afldb-retained-sources/i413-afl-api-2025-20261222
run() { local name=$1; shift; local t0=$(date +%s); "$@" > $E/logs/$name.log 2>&1; local rc=$?; echo "$name rc=$rc $(( $(date +%s)-t0 ))s $(date -u +%FT%TZ)" >> $E/nodb.txt; }
echo "== start $(date -u +%FT%TZ) head $(git rev-parse HEAD) node $(node -v) npm $(npm -v) .env:$(test -e .env && echo PRESENT || echo absent)" >> $E/nodb.txt
run preflight npm run test:preflight
run preflight-root env AFLDB_BROWNLOW_REHEARSAL_SOURCE_ROOT=$ROOT npm run test:preflight
run typecheck npm run typecheck
run lintgate npm run lint:gate
run unit-root env AFLDB_BROWNLOW_REHEARSAL_SOURCE_ROOT=$ROOT node node_modules/vitest/vitest.mjs run --exclude "tests/integration/**" --reporter=default --reporter=json --outputFile.json=$E/reports/unit-root.json
run unit-noroot node node_modules/vitest/vitest.mjs run --exclude "tests/integration/**" --reporter=default --reporter=json --outputFile.json=$E/reports/unit-noroot.json
echo "status: $(git status --porcelain | wc -l)" >> $E/nodb.txt
echo "== done $(date -u +%FT%TZ)" >> $E/nodb.txt
