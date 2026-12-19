#!/usr/bin/env bash
# E1-final window (host scratch, brief 24): cand fd205ce9 vs base 1d819a91, one window
export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH"
K=/mnt/ssd/afldb-i388-p6-kit; R="bash $K/s4b2-r.sh"; D=$K/s4b2/done.txt
C=/mnt/ssd/afldb-i388-p6-cand-20261215T1000Z; B=/mnt/ssd/afldb-i388-p6-base-20261214T1959Z; O=$C/p6/out
stop() { echo "E1-CHAIN-STOP at $1" >> $D; exit 1; }
$R before-count 0 - search-count || stop before-count
$R before-ledger 0 - ledger || stop before-ledger
date -u +%FT%TZ > $K/s4b2/window-start.txt; WS=$(cat $K/s4b2/window-start.txt)
$R serve 0 - serve || stop serve
$R html 2 s4b2-e1f-html html p6e1 || stop html
# masked layout/error chunk gate (file based)
( cd $C/repo && node $K/html-compare.cjs --chunk-files $C/repo/.next/static/chunks/app $B/repo/.next/static/chunks/app $O/chunk-gate.json ) > $K/s4b2/chunk-gate.log 2>&1; echo "chunk-gate rc=$?" >> $D
# /_not-found chunk set (ad hoc, from E1-mid)
mkdir -p $C/p6/adhoc && cp $K/s4b2/notfound-chunks.cjs $C/p6/adhoc/
node $C/p6/adhoc/notfound-chunks.cjs $K $C/repo http://127.0.0.1:3891 $B/repo http://127.0.0.1:3892 $C/p6/telemetry $O/notfound-chunks.json > $K/s4b2/notfound-chunks.log 2>&1; echo "notfound-chunks rc=$?" >> $D
$R css1 0 s4b2-e1f-css1 css-bytes || echo "css1 nonzero" >> $D
cp $O/css-bytes.json $O/css-bytes-run1.json; cp $O/css-bytes.txt $O/css-bytes-run1.txt
$R css2 0 s4b2-e1f-css2 css-bytes || echo "css2 nonzero" >> $D
cp $O/css-bytes.json $O/css-bytes-run2.json; cp $O/css-bytes.txt $O/css-bytes-run2.txt
$R font 88 s4b2-e1f-font classic-font-check || stop font
# computed styles: Classic captures carried from part A (pw-classic must not be re-run)
A=/mnt/ssd/afldb-i388-p6-cand-20261214T2148Z/p6/out
node $K/compare-styles.cjs $C/repo/issues/open/AFLDB-ISSUE-388-evidence/baseline/computed-style.json $A/pw-classic-cand $A/pw-classic-base $O/classic-style-cand-vs-base.json > $K/s4b2/styles.log 2>&1; echo "styles rc=$?" >> $D
$R stop 0 - stop
$R after-count-e1 0 - search-count --since $WS
$R after-ledger-e1 0 - ledger
echo E1-CHAIN-DONE >> $D
