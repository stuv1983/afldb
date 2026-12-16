#!/usr/bin/env bash
# S6a R4 pass wrapper (host scratch, brief 108; copied from s6ar3-r.sh): s6ar4-r.sh <logname> <planned> <passid> <phase> [arg] [flag]
K=/mnt/ssd/afldb-i388-p6-kit; BS=20261214T1959Z; CS=20261216T0210Z; DS=20261216T0215Z
N="$1"; PL="$2"; PID="$3"; shift 3
mkdir -p $K/s6ar4
export AFLDB_P5_PLANNED_LOADS="$PL"
[ "$PID" = - ] || export AFLDB_P5_PASS_ID="$PID"
echo "START $(date -u +%FT%TZ) $N planned=$PL pass=$PID phase=$*" > $K/s6ar4/$N.log
bash $K/run.sh $K $BS $CS $DS "$@" >> $K/s6ar4/$N.log 2>&1; rc=$?
echo "EXIT=$rc" >> $K/s6ar4/$N.log; date -u +%FT%TZ >> $K/s6ar4/$N.log
echo "$N EXIT=$rc" >> $K/s6ar4/done.txt
exit $rc
