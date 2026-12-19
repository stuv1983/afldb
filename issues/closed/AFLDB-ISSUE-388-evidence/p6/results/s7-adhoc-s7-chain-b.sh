#!/usr/bin/env bash
# S7 chain B (host scratch, brief 118): ca sweep (:3895), and in parallel on the sd build: first-paint recapture (:3894) then E10 (:3894), and the fault recapture (:3896, run.sh fault sd).
# At most three single-process servers: ca + sd + fault.
export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH"
K=/mnt/ssd/afldb-i388-p6-kit; D=$K/s7/done.txt; R="bash $K/s7-r.sh"
CS=20261216T0525Z; DS=20261216T0530Z
C=/mnt/ssd/afldb-i388-p6-cand-$CS; CAW=/mnt/ssd/afldb-i388-p6-ca-$DS; SDW=/mnt/ssd/afldb-i388-p6-sd-$DS; O=$C/p6/out
export AFLDB_P5_TELEMETRY_DIR=$C/p6/telemetry AFLDB_KIT_DIR=$K
stop() { echo "CHAIN-B-STOP at $1" >> $D; bash $K/serve.sh stop $CAW 3895 >/dev/null 2>&1; bash $K/serve.sh stop $SDW 3894 >/dev/null 2>&1; exit 1; }
bash $K/serve.sh start $CAW 3895 > $K/s7/serve-ca.log 2>&1; rc=$?; echo "serve-ca EXIT=$rc" >> $D; [ $rc = 0 ] || stop serve-ca
bash $K/serve.sh start $SDW 3894 > $K/s7/serve-sd-b.log 2>&1; rc=$?; echo "serve-sd-b EXIT=$rc" >> $D; [ $rc = 0 ] || stop serve-sd-b
unset AFLDB_SWEEP_ROUTES AFLDB_SWEEP_WIDTHS AFLDB_SWEEP_SCHEMES
( export AFLDB_SWEEP_PLANNED_LOADS=588; $R sweep-ca 588 s7-sweep-ca sweep ca ) &
( # first-paint recapture: exactly the 12 cells (6 route x width cells, light and dark)
  FP=$O/s7-first-paint; mkdir -p $FP
  for spec in "aflw-match-2017-gf 360,390,760 fp1" "aflw-players 760 fp2" "aflw-venues 360,390 fp3"; do
    set -- $spec
    AFLDB_P5_PASS_ID=s7-first-paint-$3 AFLDB_P5_PLANNED_LOADS=0 node $K/first-paint-p6.cjs $SDW/repo http://127.0.0.1:3894 $FP/$3 --design sd --routes $1 --widths $2 > $K/s7/first-paint-$3.log 2>&1
    echo "first-paint-$3 EXIT=$?" >> $D
  done
  bash $K/s7-e10.sh sd > $K/s7/e10-sd.log 2>&1; echo "e10-sd EXIT=$?" >> $D
) &
( export FAULT_ROUTES=/aflw/venues FAULT_WIDTHS=360,390; $R fault-sd 0 s7-fault-sd fault sd ) &
wait
bash $K/serve.sh stop $SDW 3894 > $K/s7/stop-sd-b.log 2>&1; echo "stop-sd-b EXIT=$?" >> $D
bash $K/serve.sh stop $CAW 3895 > $K/s7/stop-ca.log 2>&1; echo "stop-ca EXIT=$?" >> $D
$R after-count-b 0 - search-count --since "$(cat $K/s7/window-start.txt)"
$R after-ledger-b 0 - ledger
echo CHAIN-B-DONE >> $D
