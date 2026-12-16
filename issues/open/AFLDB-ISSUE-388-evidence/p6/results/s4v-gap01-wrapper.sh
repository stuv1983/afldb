#!/usr/bin/env bash
# host scratch wrapper (S4v-GAP-01, brief 32): serve fr/sd/ca, run first-paint-p6.cjs per design, always stop the three servers.
K=/mnt/ssd/afldb-i388-p6-kit; BS=20261214T1959Z; CS=20261215T1000Z; DS=20261215T1005Z
LOG=$K/s4v-gap01; mkdir -p $LOG
export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH"
export AFLDB_P5_TELEMETRY_DIR=/mnt/ssd/afldb-i388-p6-cand-$CS/p6/telemetry
export AFLDB_P5_PASS_ID=s4v-gap01-first-paint AFLDB_P5_PLANNED_LOADS=0
declare -A PORT=( [fr]=3893 [sd]=3894 [ca]=3895 )
stopall() { bash $K/run.sh $K $BS $CS $DS stop >> $LOG/stop.log 2>&1; echo "STOPPED $(date -u +%FT%TZ)" >> $LOG/main.log; }
trap stopall EXIT
echo "START $(date -u +%FT%TZ)" > $LOG/main.log
bash $K/run.sh $K $BS $CS $DS serve-designs > $LOG/serve.log 2>&1; rc=$?
echo "serve-designs rc=$rc" >> $LOG/main.log
if [ $rc -ne 0 ] || grep -q REFUSE $LOG/serve.log; then echo "SERVE FAILED" >> $LOG/main.log; exit 4; fi
for d in fr sd ca; do
  W=/mnt/ssd/afldb-i388-p6-$d-$DS
  mkdir -p $LOG/out-$d
  ( cd $W/repo && node $K/first-paint-p6.cjs $W/repo http://127.0.0.1:${PORT[$d]} $LOG/out-$d --design $d ) > $LOG/run-$d.log 2>&1
  echo "$d rc=$? $(date -u +%FT%TZ)" >> $LOG/main.log
done
echo "DONE $(date -u +%FT%TZ)" >> $LOG/main.log
