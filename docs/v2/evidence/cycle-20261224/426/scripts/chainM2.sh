# Stream J: final main head 21db9f16 (integration-test-only change after 9535056c): dob-enrichment-issues again.
J=/mnt/ssd/afldb-cycle-20261224/J; S=$J/scripts
bash $S/j.sh co 21db9f16f36f60827f16672cde047cd6a3e68a12
bash $S/j.sh pf m2 src afldb_v2_j426base_test tests/integration/dob-enrichment-issues.test.ts
echo "chainM2 done $(date -u +%FT%TZ)" >> $J/evidence/chain.txt
