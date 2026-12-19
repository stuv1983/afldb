#!/usr/bin/env bash
# S7 shake-down chain (host scratch, brief 118): fr server on :3893, one sweep load (/aflw, 360, light), stop
export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH"
K=/mnt/ssd/afldb-i388-p6-kit; D=$K/s7/done.txt; R="bash $K/s7-r.sh"
DS=20261216T0530Z; FRW=/mnt/ssd/afldb-i388-p6-fr-$DS
bash $K/serve.sh start $FRW 3893 > $K/s7/serve-fr-shake.log 2>&1; rc=$?; echo "serve-fr-shake EXIT=$rc" >> $D
[ $rc = 0 ] || { echo "SHAKE-STOP serve" >> $D; exit 1; }
export AFLDB_SWEEP_PLANNED_LOADS=1
export AFLDB_SWEEP_ROUTES=/aflw AFLDB_SWEEP_WIDTHS=360 AFLDB_SWEEP_SCHEMES=light
$R shake-fr 1 s7-shake-fr sweep fr
bash $K/serve.sh stop $FRW 3893 > $K/s7/stop-fr-shake.log 2>&1; echo "stop-fr-shake EXIT=$?" >> $D
echo SHAKE-DONE >> $D
