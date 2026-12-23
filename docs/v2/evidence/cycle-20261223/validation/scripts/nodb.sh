# Stream V: DB-free gates on the candidate. No database variable is set (env.sh unsets them; the checkout has no .env).
set -uo pipefail
source /mnt/ssd/afldb-cycle-20261223/M/V/scripts/env.sh
F=nodb.txt
echo "== start $(date -u +%FT%TZ) head $(git rev-parse HEAD) node $(node -v) npm $(npm -v) python $($AFLDB_PYTHON --version 2>&1) .env:$(test -e .env && echo PRESENT || echo absent)" >> $E/$F
VT="node node_modules/vitest/vitest.mjs run"
step $F preflight npm run test:preflight
step $F preflight-root env AFLDB_BROWNLOW_REHEARSAL_SOURCE_ROOT=$ROOT413 npm run test:preflight
step $F typecheck H typecheck npm run typecheck
step $F lintgate H lintgate npm run lint:gate
tail -4 $E/logs/lintgate.log >> $E/$F
step $F ledger-suites $VT tests/gap029-ops.test.ts tests/gap029-assembly.test.ts tests/deploy-release.test.ts tests/migration-checksum.test.ts --reporter=default --reporter=json --outputFile.json=$E/reports/ledger-suites.json
step $F unit-root H unit-root env AFLDB_BROWNLOW_REHEARSAL_SOURCE_ROOT=$ROOT413 $VT --exclude "tests/integration/**" --reporter=default --reporter=json --outputFile.json=$E/reports/unit-root.json
step $F unit-noroot H unit-noroot npm run test:unit -- --reporter=default --reporter=json --outputFile.json=$E/reports/unit-noroot.json
# ISSUE-418 probe: the DB-free Python ladder label contract, with the acquired witness staged
step $F ladder-contract $AFLDB_PYTHON tests/python/ladder_identity_contract.py
echo "status: $(git status --porcelain | wc -l)" >> $E/$F
echo "== done $(date -u +%FT%TZ)" >> $E/$F
