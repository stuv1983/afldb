#!/usr/bin/env bash
# E1 window (host scratch, brief 76): cand 15662e59 vs base 1d819a91, one window
export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH"
K=/mnt/ssd/afldb-i388-p6-kit; R="bash $K/s4r1-r.sh"; D=$K/s4r1/done.txt
CS=20261215T1830Z
C=/mnt/ssd/afldb-i388-p6-cand-$CS; B=/mnt/ssd/afldb-i388-p6-base-20261214T1959Z; O=$C/p6/out
stop() { echo "E1-CHAIN-STOP at $1" >> $D; exit 1; }
mkdir -p $O
# Classic read carried forward (pw-classic must not be re-run)
cp -p /mnt/ssd/afldb-i388-p6-cand-20261215T1000Z/p6/out/classic-nr.json $O/classic-nr.json
sha256sum /mnt/ssd/afldb-i388-p6-cand-20261215T1000Z/p6/out/classic-nr.json $O/classic-nr.json > $K/s4r1/classic-nr-sha.txt
$R before-count 0 - search-count || stop before-count
$R before-ledger 0 - ledger || stop before-ledger
date -u +%FT%TZ > $K/s4r1/window-start.txt
$R serve 0 - serve || stop serve
$R html 2 s4r1-e1-html html p6e1 || stop html
( cd $C/repo && node $K/html-compare.cjs --chunk-files $C/repo/.next/static/chunks/app $B/repo/.next/static/chunks/app $O/chunk-gate.json ) > $K/s4r1/chunk-gate.log 2>&1; echo "chunk-gate rc=$?" >> $D
mkdir -p $C/p6/adhoc && cp $K/s4r1/notfound-chunks2.cjs $C/p6/adhoc/
node $C/p6/adhoc/notfound-chunks2.cjs $K $C/repo http://127.0.0.1:3891 $B/repo http://127.0.0.1:3892 $C/p6/telemetry $O/notfound-chunks.json > $K/s4r1/notfound-chunks.log 2>&1; echo "notfound-chunks rc=$?" >> $D
$R css1 0 s4r1-e1-css1 css-bytes || echo "css1 nonzero" >> $D
cp $O/css-bytes.json $O/css-bytes-run1.json; cp $O/css-bytes.txt $O/css-bytes-run1.txt
$R css2 0 s4r1-e1-css2 css-bytes || echo "css2 nonzero" >> $D
cp $O/css-bytes.json $O/css-bytes-run2.json; cp $O/css-bytes.txt $O/css-bytes-run2.txt
$R font 88 s4r1-e1-font classic-font-check || stop font
A=/mnt/ssd/afldb-i388-p6-cand-20261214T2148Z/p6/out
node $K/compare-styles.cjs $C/repo/issues/open/AFLDB-ISSUE-388-evidence/baseline/computed-style.json $A/pw-classic-cand $A/pw-classic-base $O/classic-style-cand-vs-base.json > $K/s4r1/styles.log 2>&1; echo "styles rc=$?" >> $D
$R stop 0 - stop
$R after-count-e1 0 - search-count --since "$(cat $K/s4r1/window-start.txt)"
$R after-ledger-e1 0 - ledger
echo E1-CHAIN-DONE >> $D
