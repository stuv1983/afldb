#!/usr/bin/env bash
# Committed negative controls: one disposable copy of the bridged base per corruption, release-gates on it, then drop it.
set -u
LBL=${LBL:?label}
source /mnt/ssd/afldb-i416r2-20261222T0620Z/env.sh
BASE=afldb_v2_${LBL}base_test
mkdir -p "$W/runs/neg-$LBL"
summary="$W/runs/neg-$LBL/summary.txt"; : > "$summary"
for s in "$@"; do
  db=afldb_v2_i416neg_${s}_test
  copy "$BASE" "$db" > "$W/runs/neg-$LBL/$s.log" 2>&1
  IR run "$db" -- node "$W/corrupt.mjs" "$W/src" "$s" >> "$W/runs/neg-$LBL/$s.log" 2>&1; c=$?
  vt "$db" "$W/runs/neg-$LBL/$s.json" tests/integration/release-gates.test.ts >> "$W/runs/neg-$LBL/$s.log" 2>&1; v=$?
  { echo "== $s: corrupt exit $c, vitest exit $v"; summ "$W/runs/neg-$LBL/$s.json" "$s"; } >> "$summary"
  IR drop-db "$db" --acknowledge-destroy "$db" >> "$W/runs/neg-$LBL/$s.log" 2>&1
done
cat "$summary"
