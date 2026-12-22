# Stream T: like cc.sh, but first applies database-level settings (superuser, env credential) to the fresh copy.
# usage: ccset.sh <tag> "<ALTER DATABASE ... SET clauses, using DBNAME>" <test file>...
set -uo pipefail
source /mnt/ssd/afldb-cycle-20261223/T/scripts/env.sh
tag=$1; settings=$2; shift 2
BASE=${CC_BASE:-afldb_v2_t422base_test}; DB=afldb_v2_t422cc${tag}_test
echo "== $tag start $(date -u +%FT%TZ) head $(git rev-parse --short HEAD) dirty=$(git status --porcelain | wc -l) load $(cut -d' ' -f1-3 /proc/loadavg) settings [$settings] files $*" >> $E/cc.txt
step cc.txt create-$tag IR create-db $DB --template $BASE || exit 1
( export PGPASSWORD="$(cat $T/pg/secrets/superuser.pw)" PGHOST=127.0.0.1 PGPORT=55740 PGUSER=afldb_v2_super
  echo "${settings//DBNAME/$DB}" | $AFLDB_V2_PG_BIN/psql -d $DB -v ON_ERROR_STOP=1 -q ) >> $E/cc.txt 2>&1 || exit 1
step cc.txt run-$tag IR run $DB -- node node_modules/vitest/vitest.mjs run "$@" --reporter=verbose --reporter=json --outputFile.json=$E/reports/cc-$tag.json
rc=$?
mv $E/logs/run-$tag.log $E/logs/cc-$tag.log
echo "  load after: $(cut -d' ' -f1-3 /proc/loadavg)" >> $E/cc.txt
node -e "const r=require('$E/reports/cc-$tag.json'); console.log('  counts passed='+r.numPassedTests+' failed='+r.numFailedTests+' skipped='+(r.numPendingTests+r.numTodoTests)+' total='+r.numTotalTests+' vitest-rc=$rc')" >> $E/cc.txt
grep -E "getClubBrownlowHistory|AssertionError|route-equivalent" $E/logs/cc-$tag.log | sed 's/\x1b\[[0-9;]*m//g' | head -20 >> $E/cc.txt
step cc.txt drop-$tag IR drop-db $DB --acknowledge-destroy $DB
exit $rc
