# Stream P: third chain, on head 777f9d45 (the subject advisory lock fix). The rebuild (e2e.sh rebuild) is already
# running from chain2; the live phase is redone from scratch.
source /mnt/ssd/afldb-cycle-20261223/P/scripts/env.sh
echo "chain3 start $(date -u +%FT%TZ)" >> $E/chain.txt
bash $P/scripts/e2e.sh live
bash $P/scripts/itest.sh pf r1
while pgrep -f "e2e.sh rebuild" > /dev/null; do sleep 20; done
bash $P/scripts/e2e.sh promote
bash $P/scripts/e2e.sh changed
echo "chain3 done $(date -u +%FT%TZ)" >> $E/chain.txt
