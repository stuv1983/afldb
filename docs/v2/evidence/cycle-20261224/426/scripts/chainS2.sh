# Stream J: final schema head 23c83b32: after checks s1 (at 9acbeb50) finishes, move src122 and run the focused
# integration (4 files) plus the DB-free files that read docs/production-promotion.md (the only non-test diff).
J=/mnt/ssd/afldb-cycle-20261224/J; S=$J/scripts; SHA=23c83b3240aab3c741d0046599e37d564025624b
for i in $(seq 1 480); do grep -q "== checks s1 done" $J/evidence/checks.txt && break; sleep 15; done
grep -q "== checks s1 done" $J/evidence/checks.txt || { echo "chainS2: checks s1 not done" >> $J/evidence/chain.txt; exit 3; }
cd $J/src122 && git fetch -q origin claude/c24-426-schema && git -c advice.detachedHead=false checkout -q $SHA
echo "src122 co head $(git rev-parse HEAD) status $(git status --porcelain | wc -l) $(date -u +%FT%TZ)" >> $J/evidence/co.txt
source $S/env.sh; cd $J/src122
step checks.txt unit-docs-s2 H unit-docs-s2 node node_modules/vitest/vitest.mjs run tests/current-season-import.test.ts \
  tests/data-overrides-source-contract.test.ts tests/db-promotion-check.test.ts tests/issue246-retire-issue109-fixture.test.ts \
  tests/player-link-mutations.test.ts tests/v2-season-seal.test.ts tests/gap029-ops.test.ts tests/deploy-release.test.ts \
  --reporter=default --reporter=json --outputFile=$E/reports/unit-docs-s2.json
sed "s/\x1b\[[0-9;]*m//g" $E/logs/unit-docs-s2.log | grep -E "^ +(Test Files|Tests)|FAIL" | head -20 >> $E/checks.txt
bash $S/j.sh pf s2 src122 afldb_v2_j426b122_test tests/integration/dob-enrichment-issues.test.ts tests/integration/privileges.test.ts tests/integration/release-gates.test.ts tests/integration/draftguru-import.test.ts
echo "chainS2 done $(date -u +%FT%TZ)" >> $J/evidence/chain.txt
