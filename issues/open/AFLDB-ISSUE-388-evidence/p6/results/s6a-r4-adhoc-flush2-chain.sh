#!/usr/bin/env bash
# S6a R4 INFO flush-class follow-up (host scratch, brief 108): re-fetch ONLY coach-josh-carr-zero-games (the one route that differed in the flush re-check), three times
export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH"
K=/mnt/ssd/afldb-i388-p6-kit; R="bash $K/s6ar4-r.sh"; D=$K/s6ar4/done.txt
O=/mnt/ssd/afldb-i388-p6-cand-20261216T0210Z/p6/out
$R serve3 0 - serve || { echo "FLUSH2-STOP serve" >> $D; exit 1; }
for i in 1 2 3; do
  rm -rf $O/html-compare
  HTML_ONLY=coach-josh-carr-zero-games $R flush2-$i 0 s6ar4-e1-flush2-$i html all-nolog
  mv $O/html-compare $O/html-compare-flush2-$i; cp $O/html-compare.txt $O/html-compare-flush2-$i.txt
done
$R stop4 0 - stop
$R after-count-flush2 0 - search-count --since "$(cat $K/s6ar4/window-start.txt)"
$R after-ledger-flush2 0 - ledger
echo FLUSH2-DONE >> $D
