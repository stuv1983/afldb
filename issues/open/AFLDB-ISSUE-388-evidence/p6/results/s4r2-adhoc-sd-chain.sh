#!/usr/bin/env bash
# S4v R2 Stats Desk chain (host scratch, brief 80): counted, consent-unanswered, stop, telemetry after.
# Telemetry before and the window start are taken by the caller before this chain starts.
K=/mnt/ssd/afldb-i388-p6-kit; R="bash $K/s4r2-r.sh"; D=$K/s4r2/done.txt
CS=20261215T1830Z; DS=20261215T1835Z
SDW=/mnt/ssd/afldb-i388-p6-sd-$DS; C=/mnt/ssd/afldb-i388-p6-cand-$CS
export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH"
stop() { echo "SD-CHAIN-STOP at $1" >> $D; $R stopx 0 - stop; exit 1; }
bash $K/serve.sh start $SDW 3894 > $K/s4r2/serve-sd.log 2>&1; rc=$?; echo "serve-sd EXIT=$rc" >> $D
[ $rc = 0 ] || stop serve-sd
$R counted-sd 6 s4r2-p6-sd-counted pw-live-p6 sd
$R consent-sd 0 s4r2-p6-sd-consent pw-live-p6 sd --consent-unanswered
echo CHAIN-DONE >> $D
$R stop2 0 - stop
$R after-count 0 - search-count --since "$(cat $K/s4r2/window-start.txt)"
$R after-ledger 0 - ledger
echo ALL-DONE >> $D
