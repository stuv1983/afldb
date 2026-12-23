#!/usr/bin/env bash
# Stream A: the no-change control for the three designs. For each design, once its base (79c755ae) and fix (A2 head)
# builds both exist, a base pass then a fix pass back to back (same data), 390 and 1440, both engines, plus axe.
set -u
A=/mnt/ssd/afldb-cycle-20261223b/A
for d in footy-record stats-desk club-archive; do
  while ! grep -qE "build base $d b0 end|CHAIN-DONE" $A/logs/build-chain2.log; do sleep 30; done
  while ! grep -qE "build fix $d f3 end|CHAIN-F3-DONE" $A/logs/build-chain-f3.log 2>/dev/null; do sleep 30; done
  for b in base-$d-b0 fix-$d-f3; do
    [ -d $A/out/$b ] || { echo "MISSING $b"; continue; }
    tag=$(echo $b | sed 's/-\(b0\|f3\)$/-\1/; s/^base-/b-/; s/^fix-/f-/')
    $A/run-pass.sh $b 3753 $tag 390,1440 axe
  done
done
echo DESIGN-PASSES-DONE
