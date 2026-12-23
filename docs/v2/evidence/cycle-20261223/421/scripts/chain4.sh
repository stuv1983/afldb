# Stream P: fourth chain, on head 4348de60 (coverage SQL precedence fix). The rebuild from chain2/3 is reused
# (afldb_v2_rb_p421b_test, rebuilt at 777f9d45; the fix touches no rebuild code, only the replay's SQL).
source /mnt/ssd/afldb-cycle-20261223/P/scripts/env.sh
echo "chain4 start $(date -u +%FT%TZ)" >> $E/chain.txt
bash $P/scripts/e2e.sh live
bash $P/scripts/e2e.sh promote
bash $P/scripts/e2e.sh changed
bash $P/scripts/itest.sh pf r2
bash $P/scripts/checks.sh r2
echo "chain4 done $(date -u +%FT%TZ)" >> $E/chain.txt
