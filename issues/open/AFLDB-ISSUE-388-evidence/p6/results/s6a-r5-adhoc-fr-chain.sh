#!/usr/bin/env bash
# S6a R5 Footy Record chain (host scratch, brief 114; from s6ar3-fr-chain.sh): counted, consent-unanswered, ph, E11, telemetry after
K=/mnt/ssd/afldb-i388-p6-kit; R="bash $K/s6ar5-r.sh"; D=$K/s6ar5/done.txt
CS=20261216T0525Z; DS=20261216T0530Z
FRW=/mnt/ssd/afldb-i388-p6-fr-$DS; C=/mnt/ssd/afldb-i388-p6-cand-$CS
export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH"
stop() { echo "FR-CHAIN-STOP at $1" >> $D; exit 1; }
bash $K/serve.sh start $FRW 3893 > $K/s6ar5/serve-fr.log 2>&1; rc=$?; echo "serve-fr EXIT=$rc" >> $D
[ $rc = 0 ] || stop serve-fr
$R counted-fr 6 s6ar5-p6-fr-counted pw-live-p6 fr
$R consent-fr 0 s6ar5-p6-fr-consent pw-live-p6 fr --consent-unanswered
echo CHAIN-DONE >> $D
$R ph-fr 0 s6ar5-ph-fr ph fr
$R e11-fr 150 s6ar5-e11-fr pw-live fr
echo CHAIN2-DONE >> $D
$R stop2 0 - stop
$R after-count 0 - search-count --since "$(cat $K/s6ar5/window-start.txt)"
$R after-ledger 0 - ledger
echo ALL-DONE >> $D
