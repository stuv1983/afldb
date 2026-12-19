#!/usr/bin/env bash
# ISSUE-388 P6 final checks, phase 2b (19 Dec 2026): isolation tool rerun after fixing its Classic expectation and Set-Cookie rule (tool defect, not a build finding).
set -uo pipefail
export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH"
K=/mnt/ssd/afldb-i388-p6-kit; S="$1"; BS=c1final
C=/mnt/ssd/afldb-i388-p6-cand-$S; O=$C/p6/out; TELE=$C/p6/telemetry; OLD=/mnt/ssd/afldb-i388-p6-cand-20261218T0829Z
declare -A W=( [cand]=$C [fr]=/mnt/ssd/afldb-i388-p6-fr-$S [sd]=/mnt/ssd/afldb-i388-p6-sd-$S [ca]=/mnt/ssd/afldb-i388-p6-ca-$S )
declare -A P=( [cand]=3891 [fr]=3893 [sd]=3894 [ca]=3895 )
declare -A D=( [cand]=classic [fr]=footy-record [sd]=stats-desk [ca]=club-archive )
R() { bash "$K/final-run.sh" "$K" "$BS" "$S" "$S" "$@"; }
log() { echo "$(date -u +%FT%TZ) $*" >> "$O/final-times.txt"; }
export AFLDB_P5_TELEMETRY_DIR="$TELE"
log P2B-START
for t in cand fr ca sd; do
  R serve-four $t > "$O/final-serve-four-iso-$t.txt" 2>&1; log "serve-four $t rc=$?"
  node "$K/final-isolation.cjs" "$K" "${W[$t]}/repo" "${P[$t]}" "${D[$t]}" "$O/final-isolation-$t.json" > "$O/final-isolation-$t.txt" 2>&1; log "isolation $t rc=$?"
  R stop >> "$O/final-serve-four-iso-$t.txt" 2>&1; log "stop $t rc=$?"
done
# the a557e41b Classic candidate (pre-existing behaviour): one single-process server, run directly from its own workspace
bash "$K/serve.sh" start "$OLD" 3892 > "$O/final-serve-old.txt" 2>&1; log "serve old rc=$?"
node "$K/final-isolation.cjs" "$K" "$OLD/repo" 3892 classic "$O/final-isolation-a557e41b.json" > "$O/final-isolation-a557e41b.txt" 2>&1; log "isolation a557e41b rc=$?"
bash "$K/serve.sh" stop "$OLD" 3892 >> "$O/final-serve-old.txt" 2>&1; log "stop old rc=$?"
log P2B-DONE
