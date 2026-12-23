#!/usr/bin/env bash
# Stream A: after-runs at the A3 head (f4). Club Archive: walks (390/1440, both engines) + axe; Classic, Footy Record,
# Stats Desk: axe only (A3 changes no layout outside Club Archive). Each starts when its build exists.
set -u
A=/mnt/ssd/afldb-cycle-20261223b/A
for d in club-archive classic footy-record stats-desk; do
  while ! grep -qE "build fix $d f4 end|CHAIN-F4-DONE" $A/logs/build-chain-f4.log; do sleep 30; done
  [ -d $A/out/fix-$d-f4 ] || { echo "MISSING fix-$d-f4"; continue; }
  if [ $d = club-archive ]; then $A/run-pass.sh fix-$d-f4 3753 f4-$d 390,1440 axe
  else $A/run-axe.sh fix-$d-f4 3754 f4-$d; echo "axe f4-$d $(grep -E '^\s+[0-9]+ (passed|failed|skipped|flaky|did not run)' $A/axe/f4-$d/run.log | tr -s ' ' | tr '\n' ' ')"; fi
done
echo F4-PASSES-DONE
