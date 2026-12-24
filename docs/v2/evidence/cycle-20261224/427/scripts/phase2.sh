#!/usr/bin/env bash
# Stream G (c24, ISSUE-427) phase 2: DEV-shaped copy + its writer A/B, then the full-importer A/B with fingerprints.
set -uo pipefail
G=/mnt/ssd/afldb-cycle-20261224/G
cd $G
# never overlap the measurement (its cold phase restarts the cluster)
while ! grep -q "measure cold done" $G/measure.txt; do sleep 20; done
echo "== phase2 start $(date -u +%FT%TZ)"
bash restore-dev.sh
MTAG=dev TPL=afldb_v2_g427dev_test REPS=5 STATES=dev,stale,forced,committed bash run-measure.sh
REPS=3 bash imports.sh
echo "== phase2 done $(date -u +%FT%TZ)"
