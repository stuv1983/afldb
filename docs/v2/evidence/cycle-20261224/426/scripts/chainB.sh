# Stream J chain B: the schema-branch head (claude/c24-426-schema) in $J/src122, after its setup completes.
J=/mnt/ssd/afldb-cycle-20261224/J; S=$J/scripts
for i in $(seq 1 120); do grep -q SETUP-DONE $J/evidence/setup-src122.txt 2>/dev/null && break; sleep 15; done
grep -q SETUP-DONE $J/evidence/setup-src122.txt || { echo "chainB: src122 setup not done" >> $J/evidence/chain.txt; exit 3; }
bash $S/j.sh base122
bash $S/j.sh q122
bash $S/j.sh checks s1 src122
bash $S/j.sh pf s1 src122 afldb_v2_j426b122_test tests/integration/dob-enrichment-issues.test.ts tests/integration/privileges.test.ts tests/integration/release-gates.test.ts tests/integration/draftguru-import.test.ts
echo "chainB done $(date -u +%FT%TZ)" >> $J/evidence/chain.txt
