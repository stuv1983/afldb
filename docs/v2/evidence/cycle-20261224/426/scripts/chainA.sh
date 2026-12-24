# Stream J chain A: the main-branch head (claude/c24-426) in $J/src.
J=/mnt/ssd/afldb-cycle-20261224/J; S=$J/scripts
bash $S/j.sh co 9535056c06861a311aeed3b8cb65b7fabcb9fef5
bash $S/j.sh checks m1 src
bash $S/j.sh pf m1 src afldb_v2_j426base_test tests/integration/dob-enrichment-issues.test.ts tests/integration/privileges.test.ts tests/integration/release-gates.test.ts
echo "chainA done $(date -u +%FT%TZ)" >> $J/evidence/chain.txt
