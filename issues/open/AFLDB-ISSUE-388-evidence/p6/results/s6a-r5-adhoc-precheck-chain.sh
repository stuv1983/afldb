#!/usr/bin/env bash
# host scratch (S6a R5, brief 114 Step 0): 709b5ea8 fr build on :3893, privacy probe with the new rule injected, stop. GET-only, tagged pass s6ar5-precheck.
export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH"
K=/mnt/ssd/afldb-i388-p6-kit; D=$K/s6ar5/done.txt; mkdir -p $K/s6ar5
FRW=/mnt/ssd/afldb-i388-p6-fr-20261216T0215Z; C=/mnt/ssd/afldb-i388-p6-cand-20261216T0210Z
bash $K/serve.sh start $FRW 3893 > $K/s6ar5/serve-pre.log 2>&1; rc=$?; echo "serve-pre EXIT=$rc" >> $D
[ $rc = 0 ] || { echo "PRECHECK-STOP serve" >> $D; exit 1; }
export AFLDB_P5_TELEMETRY_DIR=$C/p6/telemetry AFLDB_P5_PLANNED_LOADS=0 AFLDB_P5_PASS_ID=s6ar5-precheck
AFLDB_INJECT_CSS_FILE=$K/s6ar5/precheck-rule.css node $K/s6ar5/s6ar5-adhoc-privacy-probe.cjs $K $FRW/repo http://127.0.0.1:3893 $K/s6ar5/precheck-probe.json precheck-709b5ea8-injected > $K/s6ar5/precheck-probe.log 2>&1; echo "precheck-probe rc=$?" >> $D
bash $K/serve.sh stop $FRW 3893 > $K/s6ar5/stop-pre.log 2>&1; echo "stop-pre rc=$?" >> $D
echo PRECHECK-DONE >> $D
