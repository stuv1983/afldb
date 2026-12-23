# Stream P: review RP MED-2 visual evidence. A production build against a copy of the PRE-REPLAY candidate
# (afldb_v2_p421pre_test from chain6), synthetic admin, banner and "not yet replayed" label captured at 1440 and 390 px.
export P421_E=/mnt/ssd/afldb-cycle-20261223/P/evidence-r3 P421_UITPL=afldb_v2_p421pre_test P421_UIMODE=banner
source /mnt/ssd/afldb-cycle-20261223/P/scripts/env.sh
cd $P/src
echo "chain7 start $(date -u +%FT%TZ) head $(git rev-parse HEAD)" >> $E/chain.txt
IR start >> $E/chain.txt 2>&1
bash $P/scripts/ui.sh prep
bash $P/scripts/ui.sh build
bash $P/scripts/ui.sh run
bash $P/scripts/ui.sh stop
IR stop >> $E/chain.txt 2>&1
echo "chain7 done $(date -u +%FT%TZ)" >> $E/chain.txt
