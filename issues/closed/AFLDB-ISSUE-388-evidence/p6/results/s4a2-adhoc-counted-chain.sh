#!/usr/bin/env bash
# S4a final-head counted chain (host scratch, brief 24)
K=/mnt/ssd/afldb-i388-p6-kit; R="bash $K/s4b2-r.sh"; D=$K/s4b2/done.txt
stop() { echo "CHAIN-STOP at $1" >> $D; exit 1; }
$R serve-designs 0 - serve-designs || stop serve-designs
for d in fr sd ca; do
  $R counted-$d 6 s4b2-p6-$d-counted pw-live-p6 $d
  $R consent-$d 0 s4b2-p6-$d-consent pw-live-p6 $d --consent-unanswered
done
echo CHAIN-DONE >> $D
for d in fr sd ca; do $R ph-$d 0 s4b2-ph-$d ph $d; done
for d in sd fr ca; do $R e11-$d 150 s4b2-e11-$d pw-live $d; done
echo CHAIN2-DONE >> $D
$R stop2 0 - stop
$R after-count 0 - search-count --since "$(cat $K/s4b2/window-start.txt)"
$R after-ledger 0 - ledger
echo ALL-DONE >> $D
