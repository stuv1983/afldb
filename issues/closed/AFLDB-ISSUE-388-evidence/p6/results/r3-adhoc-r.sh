#!/usr/bin/env bash
# orchestrator 9, R2 pass wrapper: r3-r.sh <logname> <planned> <passid> <phase> [arg] [flag]. RUNSH picks the driver (run-own.sh = Playwright from the design's own checkout, so designs can run side by side)
K=/mnt/ssd/afldb-i388-p6-kit; S=20261216T2215Z; BS=20261216T2150Z; N="$1"; PL="$2"; PID="$3"; shift 3
export AFLDB_P5_PLANNED_LOADS="$PL"; [ "$PID" = - ] || export AFLDB_P5_PASS_ID="$PID"
echo "START $(date -u +%FT%TZ) $N planned=$PL pass=$PID phase=$*" > $K/r9/r3/$N.log
bash $K/${RUNSH:-run.sh} $K $BS $S $S "$@" >> $K/r9/r3/$N.log 2>&1; rc=$?
echo "EXIT=$rc" >> $K/r9/r3/$N.log; date -u +%FT%TZ >> $K/r9/r3/$N.log; echo "$N EXIT=$rc $(date -u +%T)" >> $K/r9/r3/done.txt; exit $rc
