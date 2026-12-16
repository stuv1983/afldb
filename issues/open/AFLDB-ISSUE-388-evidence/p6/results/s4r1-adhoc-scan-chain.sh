#!/usr/bin/env bash
export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH"
K=/mnt/ssd/afldb-i388-p6-kit; D=$K/s4r1/done.txt; R="bash $K/s4r1-r.sh"
CS=20261215T1830Z; DS=20261215T1835Z; C=/mnt/ssd/afldb-i388-p6-cand-$CS; SDW=/mnt/ssd/afldb-i388-p6-sd-$DS; O=$C/p6/out
bash $K/serve.sh start $SDW 3894 > $K/s4r1/serve-sd3.log 2>&1; rc=$?; echo "serve-sd3 EXIT=$rc" >> $D
[ $rc = 0 ] || { echo "SCAN-STOP serve" >> $D; exit 1; }
export AFLDB_P5_TELEMETRY_DIR=$C/p6/telemetry AFLDB_P5_PASS_ID=s4r1-span-scan AFLDB_P5_PLANNED_LOADS=0
node $K/s4r1/s4r1-span-scan.cjs $K $C/repo http://127.0.0.1:3894 $O/s4r1-span-scan.json > $K/s4r1/span-scan.log 2>&1; echo "span-scan rc=$?" >> $D
$R stop5 0 - stop
$R after-count3 0 - search-count --since "$(cat $K/s4r1/window-start.txt)"
$R after-ledger3 0 - ledger
echo SCAN-DONE >> $D
