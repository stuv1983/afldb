#!/usr/bin/env bash
# Stream A: the eight isolated builds, Classic pair first (base = 79c755ae, fix = branch head), then the designs.
set -u
A=/mnt/ssd/afldb-cycle-20261223b/A
for spec in "base classic b0" "fix classic f1" "base footy-record b0" "base stats-desk b0" "base club-archive b0" \
            "fix footy-record f1" "fix stats-desk f1" "fix club-archive f1"; do
  set -- $spec
  [ -d $A/out/$1-$2-$3 ] && { echo "have $1-$2-$3"; continue; }
  $A/build-serve.sh build "$1" "$2" "$3" 2>&1 | tail -3
done
echo CHAIN-DONE
