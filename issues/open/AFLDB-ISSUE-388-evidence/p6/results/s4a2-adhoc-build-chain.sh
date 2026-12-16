#!/usr/bin/env bash
# host scratch (S4a final head, brief 24): builds cand then fr sd ca at fd205ce9 one at a time, then the routes phase
K=/mnt/ssd/afldb-i388-p6-kit; BS=20261214T1959Z; CS=20261215T1000Z; DS=20261215T1005Z
SHA=fd205ce9671656eca5496360009e968df0937ffb; BUNDLE=$K/p6-fd205ce9-inc.bundle
mkdir -p $K/s4b2
D=$K/s4b2/done.txt
bash $K/build.sh cand $CS $SHA $BUNDLE > $K/s4b2/build-cand.log 2>&1; rc=$?; echo "build cand rc=$rc" >> $D
[ $rc = 0 ] || { echo "BUILD-CHAIN-STOP" >> $D; exit $rc; }
for l in fr sd ca; do
  bash $K/build.sh $l $DS $SHA $BUNDLE > $K/s4b2/build-$l.log 2>&1; rc=$?; echo "build $l rc=$rc" >> $D
  [ $rc = 0 ] || { echo "BUILD-CHAIN-STOP" >> $D; exit $rc; }
done
bash $K/run.sh $K $BS $CS $DS routes > $K/s4b2/routes.log 2>&1; echo "routes rc=$?" >> $D
echo BUILD-CHAIN-DONE >> $D
