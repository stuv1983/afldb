#!/usr/bin/env bash
# S6a R3 fix-measurement chain (host scratch, brief 96): new fr (:3893) and the earlier fd205ce9 fr build (:3896, before-fix reference), the ad hoc privacy probe, stop, telemetry after
export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH"
K=/mnt/ssd/afldb-i388-p6-kit; D=$K/s6ar3/done.txt; R="bash $K/s6ar3-r.sh"
CS=20261215T2200Z; DS=20261215T2205Z; C=/mnt/ssd/afldb-i388-p6-cand-$CS; FRW=/mnt/ssd/afldb-i388-p6-fr-$DS; OLD=/mnt/ssd/afldb-i388-p6-fr-20261215T1005Z; O=$C/p6/out
bash $K/serve.sh start $FRW 3893 > $K/s6ar3/serve-fr-probe3.log 2>&1; rc=$?; echo "serve-fr-probe3 EXIT=$rc" >> $D
[ $rc = 0 ] || { echo "PROBE-STOP serve" >> $D; exit 1; }
bash $K/serve.sh start $OLD 3896 > $K/s6ar3/serve-fr-old2.log 2>&1; rc=$?; echo "serve-fr-old2 EXIT=$rc" >> $D
export AFLDB_P5_TELEMETRY_DIR=$C/p6/telemetry AFLDB_P5_PLANNED_LOADS=0
if [ $rc = 0 ]; then
  AFLDB_P5_PASS_ID=s6ar3-privacy-probe3 node $K/s6ar3/s6ar3-adhoc-privacy-probe.cjs $K $FRW/repo http://127.0.0.1:3893 $O/s6ar3-privacy-probe-new-v3.json new-2f38db26 > $K/s6ar3/probe3-new.log 2>&1; echo "probe3-new rc=$?" >> $D
  AFLDB_P5_PASS_ID=s6ar3-privacy-probe3-old node $K/s6ar3/s6ar3-adhoc-privacy-probe.cjs $K $FRW/repo http://127.0.0.1:3896 $O/s6ar3-privacy-probe-old-v3.json old-fd205ce9 > $K/s6ar3/probe3-old.log 2>&1; echo "probe3-old rc=$?" >> $D
else
  AFLDB_P5_PASS_ID=s6ar3-privacy-probe3 node $K/s6ar3/s6ar3-adhoc-privacy-probe.cjs $K $FRW/repo http://127.0.0.1:3893 $O/s6ar3-privacy-probe-new-v3.json new-2f38db26 > $K/s6ar3/probe3-new.log 2>&1; echo "probe3-new rc=$?" >> $D
fi
bash $K/serve.sh stop $OLD 3896 > $K/s6ar3/stop-fr-old2.log 2>&1
bash $K/serve.sh stop $FRW 3893 > $K/s6ar3/stop-fr-probe3.log 2>&1
$R after-count-probe3 0 - search-count --since "$(cat $K/s6ar3/window-start.txt)"
$R after-ledger-probe3 0 - ledger
echo PROBE3-DONE >> $D
