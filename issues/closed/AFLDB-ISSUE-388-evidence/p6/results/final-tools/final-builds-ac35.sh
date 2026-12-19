#!/usr/bin/env bash
# ISSUE-388 P6 final builds (19 Dec 2026), head ac35f473: cand, fr, ca, sd, one UTC stamp, one build at a time.
set -uo pipefail
K=/mnt/ssd/afldb-i388-p6-kit; ST="$1"; SHA=ac35f4735939f5d7c1a002b06c11a63adfc98551; BUN=$K/p6-final-ac35f473.bundle
for L in cand fr ca sd; do
  bash $K/build.sh $L $ST $SHA $BUN
  echo "$L-RC=$?"
done
echo "ALL-BUILDS-DONE $(date -u +%FT%TZ)"
