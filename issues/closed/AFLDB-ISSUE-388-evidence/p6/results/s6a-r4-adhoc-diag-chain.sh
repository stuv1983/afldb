#!/usr/bin/env bash
# S6a R4 pin diagnostic chain (host scratch, brief 108): new fr (:3893), GET-only computed-style read of the pinned cookie cells, stop
export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH"
K=/mnt/ssd/afldb-i388-p6-kit; D=$K/s6ar4/done.txt; R="bash $K/s6ar4-r.sh"
CS=20261216T0210Z; DS=20261216T0215Z; C=/mnt/ssd/afldb-i388-p6-cand-$CS; FRW=/mnt/ssd/afldb-i388-p6-fr-$DS; O=$C/p6/out
bash $K/serve.sh start $FRW 3893 > $K/s6ar4/serve-fr-diag.log 2>&1; rc=$?; echo "serve-fr-diag EXIT=$rc" >> $D
[ $rc = 0 ] || exit 1
export AFLDB_P5_TELEMETRY_DIR=$C/p6/telemetry AFLDB_P5_PLANNED_LOADS=0
AFLDB_P5_PASS_ID=s6ar4-pindiag node $K/s6ar4/s6ar4-adhoc-pindiag.cjs $K $FRW/repo http://127.0.0.1:3893 $O/s6ar4-pindiag.json > $K/s6ar4/pindiag.log 2>&1; echo "pindiag rc=$?" >> $D
bash $K/serve.sh stop $FRW 3893 > $K/s6ar4/stop-fr-diag.log 2>&1
$R after-count-diag 0 - search-count --since "$(cat $K/s6ar4/window-start.txt)"
$R after-ledger-diag 0 - ledger
echo DIAG-DONE >> $D
