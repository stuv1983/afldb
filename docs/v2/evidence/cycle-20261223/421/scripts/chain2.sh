# Stream P: second chain (the first refused its rebuild on the isolated name rule: afldb_v2_rb_*_test).
source /mnt/ssd/afldb-cycle-20261223/P/scripts/env.sh
echo "chain2 start $(date -u +%FT%TZ)" >> $E/chain.txt
IR drop-db afldb_v2_p421rb2_test --acknowledge-destroy afldb_v2_p421rb2_test >> $E/chain.txt 2>&1
bash $P/scripts/e2e.sh rebuild &
R=$!
while pgrep -f "e2e.sh live" > /dev/null; do sleep 20; done
bash $P/scripts/itest.sh pf r1
wait $R
bash $P/scripts/e2e.sh promote
bash $P/scripts/e2e.sh changed
echo "chain2 done $(date -u +%FT%TZ)" >> $E/chain.txt
