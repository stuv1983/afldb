# Stream J chain B (relaunched): wait for the running base122, move $J/src122 to the schema head, then q122, checks, pf.
J=/mnt/ssd/afldb-cycle-20261224/J; S=$J/scripts; SHA=${1:?sha}
for i in $(seq 1 240); do grep -q "== base122 r1 done" $J/evidence/base122.txt 2>/dev/null && break; sleep 15; done
grep -q "== base122 r1 done" $J/evidence/base122.txt || { echo "chainB2: base122 not done" >> $J/evidence/chain.txt; exit 3; }
cd $J/src122 && git fetch -q origin claude/c24-426-schema && git -c advice.detachedHead=false checkout -q "$SHA"
echo "src122 co head $(git rev-parse HEAD) status $(git status --porcelain | wc -l) $(date -u +%FT%TZ)" >> $J/evidence/co.txt
bash $S/j.sh q122
bash $S/j.sh checks s1 src122
bash $S/j.sh pf s1 src122 afldb_v2_j426b122_test tests/integration/dob-enrichment-issues.test.ts tests/integration/privileges.test.ts tests/integration/release-gates.test.ts tests/integration/draftguru-import.test.ts
echo "chainB2 done $(date -u +%FT%TZ)" >> $J/evidence/chain.txt
