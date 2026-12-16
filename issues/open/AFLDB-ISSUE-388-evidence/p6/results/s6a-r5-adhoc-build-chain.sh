#!/usr/bin/env bash
# host scratch (S6a R5, brief 114): builds cand, fr, sd, ca at 53a7bc7d ONE AT A TIME (disk check before each), then route tables vs base
K=/mnt/ssd/afldb-i388-p6-kit; BS=20261214T1959Z; CS=20261216T0525Z; DS=20261216T0530Z
SHA=53a7bc7da8aba821ed3204f9b0e30a247991175c; BUNDLE=$K/p6-53a7bc7d-inc.bundle
mkdir -p $K/s6ar5; D=$K/s6ar5/done.txt
disk() { local g; g=$(df -BG --output=avail /mnt/ssd | tail -1 | tr -dc 0-9); echo "disk free before $1: ${g} GB" >> $D; [ "$g" -ge 15 ] || { echo "LOW-DISK-STOP at $1" >> $D; exit 5; }; }
b() { # label stamp
  disk $1
  bash $K/build.sh $1 $2 $SHA $BUNDLE > $K/s6ar5/build-$1.log 2>&1; rc=$?; echo "build $1 rc=$rc" >> $D
  [ $rc = 0 ] || { echo "BUILD-CHAIN-STOP" >> $D; exit $rc; }
}
b cand $CS; b fr $DS; b sd $DS; b ca $DS
B=/mnt/ssd/afldb-i388-p6-base-$BS
mkdir -p /mnt/ssd/afldb-i388-p6-cand-$CS/p6/out
for W in /mnt/ssd/afldb-i388-p6-cand-$CS /mnt/ssd/afldb-i388-p6-fr-$DS /mnt/ssd/afldb-i388-p6-sd-$DS /mnt/ssd/afldb-i388-p6-ca-$DS; do
  echo "== $(basename $W) vs base"; diff $B/p6/route-table.txt $W/p6/route-table.txt && echo IDENTICAL
done > /mnt/ssd/afldb-i388-p6-cand-$CS/p6/out/route-tables.txt 2>&1
cat /mnt/ssd/afldb-i388-p6-cand-$CS/p6/out/route-tables.txt >> $K/s6ar5/routes.log
echo "routes rc=0" >> $D
echo BUILD-CHAIN-DONE >> $D
