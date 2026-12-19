#!/usr/bin/env bash
# S7 chain A (host scratch, brief 118): counted sweeps of cand (:3891), fr (:3893), sd (:3894), three single-process servers, three sweeps in parallel
export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH"
K=/mnt/ssd/afldb-i388-p6-kit; D=$K/s7/done.txt; R="bash $K/s7-r.sh"
CS=20261216T0525Z; DS=20261216T0530Z
C=/mnt/ssd/afldb-i388-p6-cand-$CS; FRW=/mnt/ssd/afldb-i388-p6-fr-$DS; SDW=/mnt/ssd/afldb-i388-p6-sd-$DS; O=$C/p6/out
stop() { echo "CHAIN-A-STOP at $1" >> $D; bash $K/serve.sh stop $C 3891 >/dev/null 2>&1; bash $K/serve.sh stop $FRW 3893 >/dev/null 2>&1; bash $K/serve.sh stop $SDW 3894 >/dev/null 2>&1; exit 1; }
# keep the shake-down output out of the counted directory
[ -d $O/sweep-fr ] && mv $O/sweep-fr $O/sweep-fr-shakedown && mv $O/sweep-fr.log $O/sweep-fr-shakedown.log
bash $K/serve.sh start $C 3891 > $K/s7/serve-cand.log 2>&1; rc=$?; echo "serve-cand EXIT=$rc" >> $D; [ $rc = 0 ] || stop serve-cand
bash $K/serve.sh start $FRW 3893 > $K/s7/serve-fr.log 2>&1; rc=$?; echo "serve-fr EXIT=$rc" >> $D; [ $rc = 0 ] || stop serve-fr
bash $K/serve.sh start $SDW 3894 > $K/s7/serve-sd.log 2>&1; rc=$?; echo "serve-sd EXIT=$rc" >> $D; [ $rc = 0 ] || stop serve-sd
unset AFLDB_SWEEP_ROUTES AFLDB_SWEEP_WIDTHS AFLDB_SWEEP_SCHEMES
export AFLDB_SWEEP_PLANNED_LOADS=588
$R sweep-cand 588 s7-sweep-cand sweep cand &
$R sweep-fr 588 s7-sweep-fr sweep fr &
$R sweep-sd 588 s7-sweep-sd sweep sd &
wait
bash $K/serve.sh stop $C 3891 > $K/s7/stop-cand.log 2>&1; echo "stop-cand EXIT=$?" >> $D
bash $K/serve.sh stop $FRW 3893 > $K/s7/stop-fr.log 2>&1; echo "stop-fr EXIT=$?" >> $D
bash $K/serve.sh stop $SDW 3894 > $K/s7/stop-sd.log 2>&1; echo "stop-sd EXIT=$?" >> $D
$R after-count-a 0 - search-count --since "$(cat $K/s7/window-start.txt)"
$R after-ledger-a 0 - ledger
echo CHAIN-A-DONE >> $D
