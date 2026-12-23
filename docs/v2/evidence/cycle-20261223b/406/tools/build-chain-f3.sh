#!/usr/bin/env bash
# Stream A: fix-side design builds at the A2 head (f3), run only after the base design chain and the fix Classic f3
# build have finished, so stream A holds at most one heavy slot at a time.
set -u
A=/mnt/ssd/afldb-cycle-20261223b/A
while ! grep -q CHAIN-DONE $A/logs/build-chain2.log; do sleep 30; done
while ! grep -qE "BUILD-DONE|rc=[1-9]" $A/logs/build-f3.out; do sleep 30; done
for d in footy-record stats-desk club-archive; do
  [ -d $A/out/fix-$d-f3 ] && { echo "have fix-$d-f3"; continue; }
  $A/build-serve.sh build fix "$d" f3 2>&1 | tail -3
done
echo CHAIN-F3-DONE
