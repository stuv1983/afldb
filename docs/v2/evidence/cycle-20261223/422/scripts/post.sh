# Stream T post-review validation at the final code head (Linux, Node 22): typecheck, lint gate, db-test-rebuild,
# reproducer, then on a fresh copy of the seeded base club-comparison and the Brownlow-reader integration files
# (review RT MED-1 list) per-file. Each heavy job via heavy.sh. Run after T/src is checked out at the head.
set -uo pipefail
source /mnt/ssd/afldb-cycle-20261223/T/scripts/env.sh
F=post.txt
VT="node node_modules/vitest/vitest.mjs run"
ISO="node --import tsx tools/v2/isolated-pg.ts"
PF="env AFLDB_TEST_PER_FILE_DB=all AFLDB_TEST_PER_FILE_ADMIN_USER=afldb_v2_super AFLDB_TEST_PER_FILE_ADMIN_PASSWORD_FILE=$AFLDB_V2_PG_ROOT/secrets/superuser.pw AFLDB_DRAFTGURU_BRIDGE=$T/bridge/child.json"
RLIST="tests/integration/club-comparison.test.ts tests/integration/brownlow-pending-projection.test.ts tests/integration/brownlow-pending-populated.test.ts tests/integration/brownlow-pending-coverage.test.ts tests/integration/brownlow-season-attachment.test.ts tests/integration/club-honours.test.ts tests/integration/database.test.ts tests/integration/derived-rebuild-parity.test.ts tests/integration/grid-solver.test.ts tests/integration/v2-brownlow-eligibility.test.ts"
summ() { node -e "const r=require('$1'); const f=r.testResults.flatMap(t=>t.assertionResults.filter(a=>a.status==='failed').map(a=>t.name.split('/tests/')[1]+' > '+a.title)); const lf=r.testResults.filter(t=>t.status==='failed'&&t.assertionResults.length===0).map(t=>t.name); console.log('  files='+r.numTotalTestSuites+' passed='+r.numPassedTests+' failed='+r.numFailedTests+' skipped='+(r.numPendingTests+r.numTodoTests)+' total='+r.numTotalTests+' failedSuites='+r.numFailedTestSuites); r.testResults.forEach(t=>console.log('  '+t.name.split('/tests/')[1]+': '+t.status+' '+t.assertionResults.filter(a=>a.status==='passed').length+'/'+t.assertionResults.filter(a=>a.status==='failed').length+'/'+t.assertionResults.filter(a=>a.status!=='passed'&&a.status!=='failed').length)); f.forEach(t=>console.log('  FAILED: '+t)); lf.forEach(t=>console.log('  FILE-FAILED: '+t))" >> $E/$F; }
echo "== post start $(date -u +%FT%TZ) head $(git rev-parse HEAD) node $(node -v) .env:$(test -e .env && echo PRESENT || echo absent) status [$(git status --porcelain)]" >> $E/$F
step $F p-typecheck H p-typecheck npm run typecheck
step $F p-lintgate H p-lintgate npm run lint:gate
grep -h "PASSED\|FAILED" $E/logs/p-lintgate.log | head -3 >> $E/$F
step $F p-dtr H p-dtr $VT tests/db-test-rebuild.test.ts --reporter=json --outputFile.json=$E/reports/p-dtr.json; summ $E/reports/p-dtr.json
step $F p-vectors node docs/v2/evidence/issue414-candidate-b-20261222/guard-vectors.mjs
tail -2 $E/logs/p-vectors.log >> $E/$F
C=afldb_v2_t422post_test
step $F p-create IR create-db $C --template afldb_v2_t422base_test
step $F p-preflight-seeded IR run $C -- npm run test:preflight -- --expect-base seeded
step $F p-integ H p-integ $ISO run $C -- $PF $VT $RLIST --reporter=default --reporter=json --outputFile.json=$E/reports/p-integ.json; summ $E/reports/p-integ.json
step $F p-drop IR drop-db $C --acknowledge-destroy $C
step $F p-bpop H p-bpop env AFLDB_POPULATED_REHEARSAL_STATE=1 AFLDB_DRAFTGURU_BRIDGE=$T/bridge/child.json tools/dev/run-dedicated-suite.sh afldb_v2_t422base_test afldb_v2_t422bpop_test --profile brownlow-pending-populated
tail -4 $E/logs/p-bpop.log >> $E/$F
echo "status at end: [$(git status --porcelain)]" >> $E/$F
echo "== post done $(date -u +%FT%TZ)" >> $E/$F
