#!/usr/bin/env bash
# host scratch (S6a R3, brief 96): builds cand then fr at 2f38db26 one at a time, then route-table comparison
K=/mnt/ssd/afldb-i388-p6-kit; BS=20261214T1959Z; CS=20261215T2200Z; DS=20261215T2205Z
SHA=2f38db26482feb9e7038b2f6c958077848b3ce18; BUNDLE=$K/p6-2f38db26-inc.bundle
mkdir -p $K/s6ar3; D=$K/s6ar3/done.txt
bash $K/build.sh cand $CS $SHA $BUNDLE > $K/s6ar3/build-cand.log 2>&1; rc=$?; echo "build cand rc=$rc" >> $D
[ $rc = 0 ] || { echo "BUILD-CHAIN-STOP" >> $D; exit $rc; }
bash $K/build.sh fr $DS $SHA $BUNDLE > $K/s6ar3/build-fr.log 2>&1; rc=$?; echo "build fr rc=$rc" >> $D
[ $rc = 0 ] || { echo "BUILD-CHAIN-STOP" >> $D; exit $rc; }
B=/mnt/ssd/afldb-i388-p6-base-$BS
mkdir -p /mnt/ssd/afldb-i388-p6-cand-$CS/p6/out
for W in /mnt/ssd/afldb-i388-p6-cand-$CS /mnt/ssd/afldb-i388-p6-fr-$DS; do
  echo "== $(basename $W) vs base"; diff $B/p6/route-table.txt $W/p6/route-table.txt && echo IDENTICAL
done > /mnt/ssd/afldb-i388-p6-cand-$CS/p6/out/route-tables.txt 2>&1
cat /mnt/ssd/afldb-i388-p6-cand-$CS/p6/out/route-tables.txt >> $K/s6ar3/routes.log
echo "routes rc=0" >> $D
echo BUILD-CHAIN-DONE >> $D
