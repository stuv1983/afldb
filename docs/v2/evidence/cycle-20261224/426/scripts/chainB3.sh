# Stream J chain B3: q122 (fixed probe), then the schema-head checks and focused integration in $J/src122.
J=/mnt/ssd/afldb-cycle-20261224/J; S=$J/scripts
echo "src122 head $(git -C $J/src122 rev-parse HEAD) status $(git -C $J/src122 status --porcelain | wc -l) $(date -u +%FT%TZ)" >> $J/evidence/co.txt
bash $S/j.sh base122 defs
bash $S/j.sh q122
bash $S/j.sh checks s1 src122
bash $S/j.sh pf s1 src122 afldb_v2_j426b122_test tests/integration/dob-enrichment-issues.test.ts tests/integration/privileges.test.ts tests/integration/release-gates.test.ts tests/integration/draftguru-import.test.ts
echo "chainB3 done $(date -u +%FT%TZ)" >> $J/evidence/chain.txt
