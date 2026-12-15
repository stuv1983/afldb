#!/usr/bin/env bash
# S4v R1 fix-measurement chain (host scratch, brief 76): sd server again, the ad hoc fix probe, stop, telemetry after
export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH"
K=/mnt/ssd/afldb-i388-p6-kit; D=$K/s4r1/done.txt; R="bash $K/s4r1-r.sh"
CS=20261215T1830Z; DS=20261215T1835Z; C=/mnt/ssd/afldb-i388-p6-cand-$CS; SDW=/mnt/ssd/afldb-i388-p6-sd-$DS; O=$C/p6/out
bash $K/serve.sh start $SDW 3894 > $K/s4r1/serve-sd2.log 2>&1; rc=$?; echo "serve-sd2 EXIT=$rc" >> $D
[ $rc = 0 ] || { echo "PROBE-STOP serve" >> $D; exit 1; }
export AFLDB_P5_TELEMETRY_DIR=$C/p6/telemetry AFLDB_P5_PASS_ID=s4r1-fix-probe AFLDB_P5_PLANNED_LOADS=0
node $K/s4r1/s4r1-fix-probe.cjs $K $C/repo http://127.0.0.1:3894 $O/s4r1-fix-probe.json > $K/s4r1/fix-probe.log 2>&1; echo "fix-probe rc=$?" >> $D
$R stop4 0 - stop
$R after-count2 0 - search-count --since "$(cat $K/s4r1/window-start.txt)"
$R after-ledger2 0 - ledger
echo PROBE-DONE >> $D
