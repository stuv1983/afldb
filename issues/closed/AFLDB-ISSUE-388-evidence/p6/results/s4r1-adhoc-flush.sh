#!/usr/bin/env bash
# S4v R1: INFO flush-class re-check of the css-bytes script-count-flagged routes (host scratch, brief 76)
export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH"
K=/mnt/ssd/afldb-i388-p6-kit; R="bash $K/s4r1-r.sh"; D=$K/s4r1/done.txt
O=/mnt/ssd/afldb-i388-p6-cand-20261215T1830Z/p6/out
mv $O/html-compare $O/html-compare-p6e1; cp $O/html-compare.txt $O/html-compare-p6e1.txt
$R serve2 0 - serve || { echo "FLUSH-STOP serve" >> $D; exit 1; }
HTML_ONLY="$(cat $K/s4r1/flush-names.txt)" $R flush 0 s4r1-e1-flush html all-nolog
$R stop3 0 - stop
echo FLUSH-DONE >> $D
