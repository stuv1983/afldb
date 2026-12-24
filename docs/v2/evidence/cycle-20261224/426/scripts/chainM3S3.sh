# Stream J: final heads after the set-comparison fix. Main a21b5861: dob-enrichment-issues. Then, once chainS2 is done,
# schema 3f31b54d: dob-enrichment-issues (the only file changed since 23c83b32).
J=/mnt/ssd/afldb-cycle-20261224/J; S=$J/scripts
bash $S/j.sh co a21b586185e2fae324aa129875d46610a2b32e41
bash $S/j.sh pf m3 src afldb_v2_j426base_test tests/integration/dob-enrichment-issues.test.ts
for i in $(seq 1 480); do grep -q "chainS2 done" $J/evidence/chain.txt && break; sleep 15; done
grep -q "chainS2 done" $J/evidence/chain.txt || { echo "chainM3S3: chainS2 not done" >> $J/evidence/chain.txt; exit 3; }
cd $J/src122 && git fetch -q origin claude/c24-426-schema && git -c advice.detachedHead=false checkout -q 3f31b54d41319e21821bf1503d4189f16ee6a421
echo "src122 co head $(git rev-parse HEAD) status $(git status --porcelain | wc -l) $(date -u +%FT%TZ)" >> $J/evidence/co.txt
bash $S/j.sh pf s3 src122 afldb_v2_j426b122_test tests/integration/dob-enrichment-issues.test.ts
echo "chainM3S3 done $(date -u +%FT%TZ)" >> $J/evidence/chain.txt
