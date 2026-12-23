# Stream P: sixth chain, review RP rework head. Migration 120 changed (triggers), so both bases are rebuilt from
# scratch, then the full E2E (live, rebuild, promote, changed), the comparison, the focused integration, the receipts
# suite and the DB-free checks, all at this head, evidence under $P/evidence-r3. Stops the cluster at the end.
export P421_E=/mnt/ssd/afldb-cycle-20261223/P/evidence-r3
source /mnt/ssd/afldb-cycle-20261223/P/scripts/env.sh
cd $P/src
echo "chain6 start $(date -u +%FT%TZ) head $(git rev-parse HEAD)" >> $E/chain.txt
IR start >> $E/chain.txt 2>&1
for d in afldb_v2_p421base_test afldb_v2_rb_p421_test afldb_v2_p421ui_test; do IR drop-db $d --acknowledge-destroy $d >> $E/chain.txt 2>&1; done
bash $P/scripts/base.sh resume
bash $P/scripts/e2e.sh live
bash $P/scripts/e2e.sh rebuild
bash $P/scripts/e2e.sh promote
bash $P/scripts/e2e.sh changed
node $P/scripts/compare.cjs $E/e2e > $E/e2e-compare.json 2>&1; echo "compare rc=$?" >> $E/chain.txt
bash $P/scripts/itest.sh pf r3
bash $P/scripts/receipts.sh r3
bash $P/scripts/checks.sh r3
IR stop >> $E/chain.txt 2>&1
echo "chain6 done $(date -u +%FT%TZ)" >> $E/chain.txt
