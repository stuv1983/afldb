#!/usr/bin/env bash
# host scratch (S4v R1, brief 76): builds cand then sd at 15662e59 one at a time, then route-table comparison for cand and sd
K=/mnt/ssd/afldb-i388-p6-kit; BS=20261214T1959Z; CS=20261215T1830Z; DS=20261215T1835Z
SHA=15662e591b91a886f0496fb5a8a22caa31a35c99; BUNDLE=$K/p6-15662e59-inc.bundle
mkdir -p $K/s4r1; D=$K/s4r1/done.txt
bash $K/build.sh cand $CS $SHA $BUNDLE > $K/s4r1/build-cand.log 2>&1; rc=$?; echo "build cand rc=$rc" >> $D
[ $rc = 0 ] || { echo "BUILD-CHAIN-STOP" >> $D; exit $rc; }
bash $K/build.sh sd $DS $SHA $BUNDLE > $K/s4r1/build-sd.log 2>&1; rc=$?; echo "build sd rc=$rc" >> $D
[ $rc = 0 ] || { echo "BUILD-CHAIN-STOP" >> $D; exit $rc; }
B=/mnt/ssd/afldb-i388-p6-base-$BS
mkdir -p /mnt/ssd/afldb-i388-p6-cand-$CS/p6/out
for W in /mnt/ssd/afldb-i388-p6-cand-$CS /mnt/ssd/afldb-i388-p6-sd-$DS; do
  echo "== $(basename $W) vs base"; diff $B/p6/route-table.txt $W/p6/route-table.txt && echo IDENTICAL
done > /mnt/ssd/afldb-i388-p6-cand-$CS/p6/out/route-tables.txt 2>&1
cat /mnt/ssd/afldb-i388-p6-cand-$CS/p6/out/route-tables.txt >> $K/s4r1/routes.log
echo "routes rc=0" >> $D
echo BUILD-CHAIN-DONE >> $D
