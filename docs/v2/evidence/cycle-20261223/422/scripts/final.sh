# Stream T final validation on the branch head (Linux, Node 22): preflight, typecheck, lint gate, full DB-free suite,
# then the integration list per-file on a copy of the seeded base (testing.md section 5). Each heavy job via heavy.sh.
set -uo pipefail
source /mnt/ssd/afldb-cycle-20261223/T/scripts/env.sh
F=final.txt
VT="node node_modules/vitest/vitest.mjs run"
ISO="node --import tsx tools/v2/isolated-pg.ts"
PF="env AFLDB_TEST_PER_FILE_DB=all AFLDB_TEST_PER_FILE_ADMIN_USER=afldb_v2_super AFLDB_TEST_PER_FILE_ADMIN_PASSWORD_FILE=$AFLDB_V2_PG_ROOT/secrets/superuser.pw AFLDB_DRAFTGURU_BRIDGE=$T/bridge/child.json"
ILIST="tests/integration/ tests/fitzroy-core-import.test.ts tests/special-records-replay-parity.test.ts"
summ() { node -e "const r=require('$1'); const f=r.testResults.flatMap(t=>t.assertionResults.filter(a=>a.status==='failed').map(a=>t.name.split('/tests/')[1]+' > '+a.title)); const lf=r.testResults.filter(t=>t.status==='failed'&&t.assertionResults.length===0).map(t=>t.name); console.log('  files='+r.numTotalTestSuites+' passed='+r.numPassedTests+' failed='+r.numFailedTests+' skipped='+(r.numPendingTests+r.numTodoTests)+' total='+r.numTotalTests+' failedSuites='+r.numFailedTestSuites); f.forEach(t=>console.log('  FAILED: '+t)); lf.forEach(t=>console.log('  FILE-FAILED: '+t))" >> $E/$F; }
echo "== final start $(date -u +%FT%TZ) head $(git rev-parse HEAD) node $(node -v) npm $(npm -v) .env:$(test -e .env && echo PRESENT || echo absent) status [$(git status --porcelain)]" >> $E/$F
step $F preflight npm run test:preflight
step $F typecheck H typecheck npm run typecheck
step $F lintgate H lintgate npm run lint:gate
grep -h "PASSED\|FAILED\|ratchet\|baseline" $E/logs/lintgate.log | head -5 >> $E/$F
step $F unit-noroot H unit-noroot npm run test:unit -- --reporter=default --reporter=json --outputFile.json=$E/reports/unit-noroot.json; summ $E/reports/unit-noroot.json
echo "status after DB-free: [$(git status --porcelain)]" >> $E/$F
C=afldb_v2_t422ints_test
step $F create-ints IR create-db $C --template afldb_v2_t422base_test
step $F preflight-seeded IR run $C -- npm run test:preflight -- --expect-base seeded
step $F integ-seeded H integ-seeded $ISO run $C -- $PF $VT $ILIST --reporter=default --reporter=json --outputFile.json=$E/reports/integ-seeded.json; summ $E/reports/integ-seeded.json
step $F drop-ints IR drop-db $C --acknowledge-destroy $C
echo "status at end: [$(git status --porcelain)]" >> $E/$F
echo "== final done $(date -u +%FT%TZ)" >> $E/$F
