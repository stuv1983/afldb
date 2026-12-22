# Stream P: fifth chain, head 4348de60. Clean promote + changed (every candidate copy dropped and recreated),
# then the focused integration and the DB-free checks on the final head. The chain4 live phase stands (same head).
source /mnt/ssd/afldb-cycle-20261223/P/scripts/env.sh
echo "chain5 start $(date -u +%FT%TZ)" >> $E/chain.txt
bash $P/scripts/e2e.sh promote
bash $P/scripts/e2e.sh changed
bash $P/scripts/itest.sh pf r2
bash $P/scripts/checks.sh r2
echo "chain5 done $(date -u +%FT%TZ)" >> $E/chain.txt
