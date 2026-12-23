# Stream P: after the base is built, run the focused integration and the E2E phases.
source /mnt/ssd/afldb-cycle-20261223/P/scripts/env.sh
echo "chain start $(date -u +%FT%TZ)" >> $E/chain.txt
bash $P/scripts/e2e.sh rebuild &
R=$!
bash $P/scripts/e2e.sh live
bash $P/scripts/itest.sh pf r1
wait $R
bash $P/scripts/e2e.sh promote
bash $P/scripts/e2e.sh changed
echo "chain done $(date -u +%FT%TZ)" >> $E/chain.txt
