#!/usr/bin/env bash
# stream 351 run 2: drive every lifecycle phase in order, in one session (SIM_SID); a failed setup/cluster/pack/profiles aborts the run
export N=3439bb3f3c5ebb369deb05b47315a0f8be7c8310 W=/mnt/ssd/afldb-c1222b-351-candm
export SIM_SID=$(ps -o sid= -p $$ | tr -d " ")
D=$W.drv; for ph in setup qual cluster pack profiles resolve s1 s2 s2x build-r0 build-c5 s3 s4 build-n s5 s6 s7 s8 s9 s9b s10 stop; do
  echo "=== PHASE $ph $(date -u +%FT%TZ)"; bash $D/m119-life.sh $ph; rc=$?; echo "=== PHASE $ph exit $rc $(date -u +%FT%TZ)"
  if [ $rc != 0 ]; then case $ph in setup|cluster|pack|profiles) echo "=== ABORT at $ph"; bash $D/m119-life.sh stop; exit 1;; esac; fi
done; echo "=== ALL DONE $(date -u +%FT%TZ)"
