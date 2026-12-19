#!/usr/bin/env bash
# ISSUE-388 P6 final: stability rerun of the one differing instance (coach-josh-carr-zero-games) cand vs a557e41b base, 3 times. Usage: bash final-p4.sh <stamp>
set -uo pipefail
export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH"
K=/mnt/ssd/afldb-i388-p6-kit; S="$1"; BS=c1final; C=/mnt/ssd/afldb-i388-p6-cand-$S; O=$C/p6/out; OLD=/mnt/ssd/afldb-i388-p6-cand-20261218T0829Z
export AFLDB_P5_TELEMETRY_DIR=$C/p6/telemetry
R() { bash "$K/final-run.sh" "$K" "$BS" "$S" "$S" "$@"; }
log() { echo "$(date -u +%FT%TZ) $*" >> "$O/final-times.txt"; }
log P4-START
cp -a "$O/html-compare" "$O/html-compare-run1"; cp "$O/html-compare.txt" "$O/html-compare-run1.txt"
R serve > "$O/final-serve-p4.txt" 2>&1; log "serve rc=$?"
for i in 1 2 3; do
  HTML_ONLY=coach-josh-carr-zero-games R html all-nolog "$O/html-compare-run1/html-compare.json" > "$O/final-rerun-josh-$i.txt" 2>&1; log "rerun $i rc=$?"
  cp "$O/html-compare-rerun/html-compare.json" "$O/final-rerun-josh-$i.json"
done
bash "$K/serve.sh" stop "$C" 3891 >> "$O/final-serve-p4.txt" 2>&1
bash "$K/serve.sh" stop "$OLD" 3892 >> "$O/final-serve-p4.txt" 2>&1
log P4-DONE
