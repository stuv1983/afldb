#!/usr/bin/env bash
# S6a R5 fix-measurement chain (host scratch, brief 114): new fr (:3893) and the 709b5ea8 fr build (:3896, before reference), ad hoc privacy probe, stop, telemetry after
export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH"
K=/mnt/ssd/afldb-i388-p6-kit; D=$K/s6ar5/done.txt; R="bash $K/s6ar5-r.sh"
CS=20261216T0525Z; DS=20261216T0530Z; C=/mnt/ssd/afldb-i388-p6-cand-$CS; FRW=/mnt/ssd/afldb-i388-p6-fr-$DS; OLD=/mnt/ssd/afldb-i388-p6-fr-20261216T0215Z; O=$C/p6/out
bash $K/serve.sh start $FRW 3893 > $K/s6ar5/serve-fr-probe.log 2>&1; rc=$?; echo "serve-fr-probe EXIT=$rc" >> $D
[ $rc = 0 ] || { echo "PROBE-STOP serve" >> $D; exit 1; }
bash $K/serve.sh start $OLD 3896 > $K/s6ar5/serve-fr-old.log 2>&1; rc=$?; echo "serve-fr-old EXIT=$rc" >> $D
export AFLDB_P5_TELEMETRY_DIR=$C/p6/telemetry AFLDB_P5_PLANNED_LOADS=0
AFLDB_P5_PASS_ID=s6ar5-privacy-probe node $K/s6ar5/s6ar5-adhoc-privacy-probe.cjs $K $FRW/repo http://127.0.0.1:3893 $O/s6ar5-privacy-probe-new.json new-53a7bc7d > $K/s6ar5/probe-new.log 2>&1; echo "probe-new rc=$?" >> $D
if [ $rc = 0 ]; then
  AFLDB_P5_PASS_ID=s6ar5-privacy-probe-old node $K/s6ar5/s6ar5-adhoc-privacy-probe.cjs $K $FRW/repo http://127.0.0.1:3896 $O/s6ar5-privacy-probe-old.json old-709b5ea8 > $K/s6ar5/probe-old.log 2>&1; echo "probe-old rc=$?" >> $D
fi
bash $K/serve.sh stop $OLD 3896 > $K/s6ar5/stop-fr-old.log 2>&1
bash $K/serve.sh stop $FRW 3893 > $K/s6ar5/stop-fr-probe.log 2>&1
$R after-count-probe 0 - search-count --since "$(cat $K/s6ar5/window-start.txt)"
$R after-ledger-probe 0 - ledger
echo PROBE-DONE >> $D
