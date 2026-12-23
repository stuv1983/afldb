#!/usr/bin/env bash
# Stream A: the no-change control for the three designs: base (79c755ae) and fix (A2 head) per design, 390 and 1440,
# both engines, plus axe. Each pass runs as soon as its build exists; a pass with results already present is skipped.
# usage: design-passes.sh <base|fix> <port>
set -u
A=/mnt/ssd/afldb-cycle-20261223b/A; side="$1"; port="$2"
for d in footy-record stats-desk club-archive; do
  if [ "$side" = base ]; then b=base-$d-b0; tag=b-$d; log=build-chain2.log; done_re="build base $d b0 end|CHAIN-DONE"
  else b=fix-$d-f3; tag=f-$d; log=build-chain-f3.log; done_re="build fix $d f3 end|CHAIN-F3-DONE"; fi
  while ! grep -qE "$done_re" $A/logs/$log 2>/dev/null; do sleep 30; done
  [ -d $A/out/$b ] || { echo "MISSING $b"; continue; }
  [ -f $A/results/$tag-firefox.json ] && { echo "have $tag"; continue; }
  $A/run-pass.sh $b $port $tag 390,1440 axe
done
echo DESIGN-PASSES-$side-DONE
