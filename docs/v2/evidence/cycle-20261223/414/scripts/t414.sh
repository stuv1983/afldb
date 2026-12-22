# Stream T: ISSUE-414 N-1 validation on Node 22. Current guard, then the 8aaf8be0 guard (discrimination), then the
# reproducer and workflow-preflight. DB-free; no database variable is set (env.sh unsets them).
set -uo pipefail
source /mnt/ssd/afldb-cycle-20261223/T/scripts/env.sh
G=tools/v2/rehearsal-resolution-guard.mjs; O=$E/t414.txt
V="node node_modules/vitest/vitest.mjs run"
summ() { node -e "const r=require('$1'); const f=r.testResults.flatMap(t=>t.assertionResults).filter(a=>a.status==='failed').map(a=>a.title); console.log('  passed='+r.numPassedTests+' failed='+r.numFailedTests+' skipped='+(r.numPendingTests+r.numTodoTests)+' total='+r.numTotalTests); f.forEach(t=>console.log('  FAILED: '+t))" >> $O; }
echo "== t414 start $(date -u +%FT%TZ) head $(git rev-parse --short HEAD) node $(node -v) load $(cut -d' ' -f1-3 /proc/loadavg)" >> $O
step t414.txt dtr-current $V tests/db-test-rebuild.test.ts --reporter=json --outputFile.json=$E/reports/dtr-current.json; summ $E/reports/dtr-current.json
git show 8aaf8be0:$G > $G; echo "old guard in place: [$(git status --porcelain)]" >> $O
step t414.txt dtr-oldguard $V tests/db-test-rebuild.test.ts --reporter=json --outputFile.json=$E/reports/dtr-oldguard.json; summ $E/reports/dtr-oldguard.json
git checkout -q -- $G; echo "restored: [$(git status --porcelain)]" >> $O
step t414.txt wfp $V tests/workflow-preflight.test.ts --reporter=json --outputFile.json=$E/reports/wfp.json; summ $E/reports/wfp.json
step t414.txt vectors node docs/v2/evidence/issue414-candidate-b-20261222/guard-vectors.mjs
tail -5 $E/logs/vectors.log >> $O
echo "== t414 done $(date -u +%FT%TZ) status [$(git status --porcelain)]" >> $O
