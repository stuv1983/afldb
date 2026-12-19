#!/usr/bin/env bash
# orchestrator 9, R2: base at 220a5859, then cand, fr, sd, ca at 3fb37000, one at a time, then route tables vs base
K=/mnt/ssd/afldb-i388-p6-kit; S=20261216T2215Z; BS=20261216T2150Z; SHA=1c01a5410982b3a8b9c3382de932ccb7e230c53c; BUNDLE=$K/p6-r3.bundle; BSHA=$(git -C /home/arm/projects/afldb rev-parse 220a5859)
D=$K/r9/r3/done.txt
b() { g=$(df -BG --output=avail /mnt/ssd | tail -1 | tr -dc 0-9); echo "disk free before $1: ${g} GB" >> $D; [ "$g" -ge 30 ] || { echo LOW-DISK-STOP >> $D; exit 5; }
  bash $K/build.sh $1 $S $2 $3 > $K/r9/r3/build-$1.log 2>&1; rc=$?; echo "build $1 rc=$rc $(date -u +%T)" >> $D; [ $rc = 0 ] || { echo BUILD-CHAIN-STOP >> $D; exit $rc; }; }
b cand $SHA $BUNDLE; b fr $SHA $BUNDLE; b sd $SHA $BUNDLE; b ca $SHA $BUNDLE
P=/mnt/ssd/afldb-i388-p6; mkdir -p $P-cand-$S/p6/out
for w in cand fr sd ca; do echo "== $w vs base"; diff $P-base-$BS/p6/route-table.txt $P-$w-$S/p6/route-table.txt && echo IDENTICAL; done | tee $P-cand-$S/p6/out/route-tables.txt >> $D
echo BUILD-CHAIN-DONE >> $D
