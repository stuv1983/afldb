#!/usr/bin/env bash
# S6a R5 INFO flush-class re-check of the css-bytes script-count-flagged routes (host scratch, brief 114; from s6ar3-flush-chain.sh)
export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH"
K=/mnt/ssd/afldb-i388-p6-kit; R="bash $K/s6ar5-r.sh"; D=$K/s6ar5/done.txt
O=/mnt/ssd/afldb-i388-p6-cand-20261216T0525Z/p6/out
node $K/s6ar5/s6ar5-flush-names.cjs $K $O/css-bytes-run1.json $O/css-bytes-run2.json > $K/s6ar5/flush-names.txt 2> $K/s6ar5/flush-names.err
mv $O/html-compare $O/html-compare-p6e1; cp $O/html-compare.txt $O/html-compare-p6e1.txt
$R serve2 0 - serve || { echo "FLUSH-STOP serve" >> $D; exit 1; }
HTML_ONLY="$(cat $K/s6ar5/flush-names.txt)" $R flush 0 s6ar5-e1-flush html all-nolog
$R stop3 0 - stop
$R after-count-flush 0 - search-count --since "$(cat $K/s6ar5/window-start.txt)"
$R after-ledger-flush 0 - ledger
echo FLUSH-DONE >> $D
