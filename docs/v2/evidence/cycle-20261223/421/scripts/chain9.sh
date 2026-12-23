# Stream P: final head after the banner wrap fix (a TSX style attribute only): DB-free gates again, then the UI
# banner capture on a fresh copy of the pre-replay candidate.
export P421_E=/mnt/ssd/afldb-cycle-20261223/P/evidence-r3 P421_UITPL=afldb_v2_p421pre_test P421_UIMODE=banner
source /mnt/ssd/afldb-cycle-20261223/P/scripts/env.sh
cd $P/src
echo "chain9 start $(date -u +%FT%TZ) head $(git rev-parse HEAD)" >> $E/chain.txt
mv $E/ui $E/ui-4cd-before 2>/dev/null; mkdir -p $E/ui
bash $P/scripts/checks.sh r4
IR start >> $E/chain.txt 2>&1
bash $P/scripts/ui.sh prep
bash $P/scripts/ui.sh build
bash $P/scripts/ui.sh run
bash $P/scripts/ui.sh stop
IR stop >> $E/chain.txt 2>&1
echo "chain9 done $(date -u +%FT%TZ)" >> $E/chain.txt
