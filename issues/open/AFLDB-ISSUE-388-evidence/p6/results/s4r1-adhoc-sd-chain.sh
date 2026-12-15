#!/usr/bin/env bash
# S4v R1 Stats Desk chain (host scratch, brief 76): counted, consent-unanswered, ph, E11, telemetry after
K=/mnt/ssd/afldb-i388-p6-kit; R="bash $K/s4r1-r.sh"; D=$K/s4r1/done.txt
CS=20261215T1830Z; DS=20261215T1835Z
SDW=/mnt/ssd/afldb-i388-p6-sd-$DS; C=/mnt/ssd/afldb-i388-p6-cand-$CS
export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH"
stop() { echo "SD-CHAIN-STOP at $1" >> $D; exit 1; }
bash $K/serve.sh start $SDW 3894 > $K/s4r1/serve-sd.log 2>&1; rc=$?; echo "serve-sd EXIT=$rc" >> $D
[ $rc = 0 ] || stop serve-sd
$R counted-sd 6 s4r1-p6-sd-counted pw-live-p6 sd
$R consent-sd 0 s4r1-p6-sd-consent pw-live-p6 sd --consent-unanswered
echo CHAIN-DONE >> $D
$R ph-sd 0 s4r1-ph-sd ph sd
$R e11-sd 150 s4r1-e11-sd pw-live sd
echo CHAIN2-DONE >> $D
$R stop2 0 - stop
$R after-count 0 - search-count --since "$(cat $K/s4r1/window-start.txt)"
$R after-ledger 0 - ledger
echo ALL-DONE >> $D
