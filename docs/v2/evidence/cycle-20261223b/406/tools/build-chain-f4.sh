#!/usr/bin/env bash
# Stream A: the four builds at the A3 head (f4), one heavy slot at a time; then the gates on the same workspace.
set -u
A=/mnt/ssd/afldb-cycle-20261223b/A
for d in club-archive classic footy-record stats-desk; do
  [ -d $A/out/fix-$d-f4 ] && { echo "have fix-$d-f4"; continue; }
  $A/build-serve.sh build fix "$d" f4 2>&1 | grep -E "^build |BUILD-DONE|rc=" | tail -2
done
echo CHAIN-F4-DONE
$A/gates.sh
