# Stream T: run one integration file alone, shared mode, on a fresh copy of the seeded base; record load and counts.
# usage: cc.sh <tag> <test file>... ; logs to $E/logs/cc-<tag>.log, JSON to $E/reports/cc-<tag>.json, summary to $E/cc.txt
set -uo pipefail
source /mnt/ssd/afldb-cycle-20261223/T/scripts/env.sh
tag=$1; shift
BASE=${CC_BASE:-afldb_v2_t422base_test}; DB=afldb_v2_t422cc${tag}_test
echo "== $tag start $(date -u +%FT%TZ) head $(git rev-parse --short HEAD) dirty=$(git status --porcelain | wc -l) load $(cut -d' ' -f1-3 /proc/loadavg) files $*" >> $E/cc.txt
step cc.txt create-$tag IR create-db $DB --template $BASE || exit 1
step cc.txt run-$tag IR run $DB -- node node_modules/vitest/vitest.mjs run "$@" --reporter=verbose --reporter=json --outputFile.json=$E/reports/cc-$tag.json
rc=$?
mv $E/logs/run-$tag.log $E/logs/cc-$tag.log
echo "  load after: $(cut -d' ' -f1-3 /proc/loadavg)" >> $E/cc.txt
node -e "const r=require('$E/reports/cc-$tag.json'); console.log('  counts passed='+r.numPassedTests+' failed='+r.numFailedTests+' skipped='+(r.numPendingTests+r.numTodoTests)+' total='+r.numTotalTests+' vitest-rc=$rc')" >> $E/cc.txt
grep -E "getClubBrownlowHistory|AssertionError|warm median" $E/logs/cc-$tag.log | head -20 >> $E/cc.txt
step cc.txt drop-$tag IR drop-db $DB --acknowledge-destroy $DB
exit $rc
