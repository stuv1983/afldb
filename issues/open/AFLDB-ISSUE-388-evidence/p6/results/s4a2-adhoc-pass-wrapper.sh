#!/usr/bin/env bash
# S4a final-head pass wrapper (host scratch, brief 24): s4b2-r.sh <logname> <planned> <passid> <phase> [arg] [flag]
K=/mnt/ssd/afldb-i388-p6-kit; BS=20261214T1959Z; CS=20261215T1000Z; DS=20261215T1005Z
N="$1"; PL="$2"; PID="$3"; shift 3
mkdir -p $K/s4b2
export AFLDB_P5_PLANNED_LOADS="$PL"
[ "$PID" = - ] || export AFLDB_P5_PASS_ID="$PID"
echo "START $(date -u +%FT%TZ) $N planned=$PL pass=$PID phase=$*" > $K/s4b2/$N.log
bash $K/run.sh $K $BS $CS $DS "$@" >> $K/s4b2/$N.log 2>&1; rc=$?
echo "EXIT=$rc" >> $K/s4b2/$N.log; date -u +%FT%TZ >> $K/s4b2/$N.log
echo "$N EXIT=$rc" >> $K/s4b2/done.txt
exit $rc
