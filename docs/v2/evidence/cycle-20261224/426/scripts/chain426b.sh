# Stream J, review RJ: validate claude/c24-426b at 9ecc257f on Linux Node 22 (through the semaphore), then capture the
# read-only page variant on an isolated build. $J/src is detached at the new head (same package-lock as 4930000b).
source /mnt/ssd/afldb-cycle-20261224/J/scripts/env.sh
S=$J/scripts; SHA=9ecc257f63decdefc0bc8c57c211ef6ea1e132ed
echo "chain426b started $(date -u +%FT%TZ)" >> $E/chain.txt
cd $J/src && git fetch -q origin claude/c24-426b && git -c advice.detachedHead=false checkout -q $SHA
echo "src co head $(git rev-parse HEAD) status $(git status --porcelain | wc -l) $(date -u +%FT%TZ)" >> $E/co.txt
[ "$(git rev-parse HEAD)" = "$SHA" ] && [ "$(git status --porcelain | wc -l)" = 0 ] || { echo "chain426b: checkout not clean" >> $E/chain.txt; exit 3; }
bash $S/j.sh checks b1 src
cd $J/src && step checks.txt focused-b1 H focused-b1 node node_modules/vitest/vitest.mjs run tests/db-promotion-check.test.ts \
  tests/player-link-mutations.test.ts --reporter=default --reporter=json --outputFile=$E/reports/focused-b1.json
sed "s/\x1b\[[0-9;]*m//g" $E/logs/focused-b1.log | grep -E "Test Files|Tests |FAIL|×" | head -20 >> $E/checks.txt
bash $S/j.sh pf b1 src afldb_v2_j426base_test tests/integration/dob-enrichment-issues.test.ts \
  tests/integration/privileges.test.ts tests/integration/release-gates.test.ts
bash $S/appro.sh prep && bash $S/appro.sh build && bash $S/appro.sh run
bash $S/appro.sh drop
echo "chain426b done $(date -u +%FT%TZ)" >> $E/chain.txt
