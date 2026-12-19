#!/usr/bin/env bash
# ISSUE-388 P6 RA-01 (19 Dec 2026): fourth shade pass (row share added) (full-height strip, edge columns split into clipped and covered) of one loopback FR or CA build. Usage: bash ra01-run5.sh <fr|ca> <repo> <port> <outdir>
set -uo pipefail
export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH"
D="$1"; R="$2"; P="$3"; O="$4"; K=/mnt/ssd/afldb-i388-p6-kit; U="http://127.0.0.1:$P"
case "$P" in 389[0-9]) ;; *) echo "REFUSE port"; exit 4;; esac
mkdir -p -m 700 "$O/telemetry5-$D"; export AFLDB_P5_TELEMETRY_DIR="$O/telemetry5-$D"
cd "$K"; S=$(date +%s)
for L in before after; do
  INJ=""; [ "$L" = after ] && INJ="--inject $K/ra01-fix-inject.css"
  AFLDB_P5_PASS_ID="ra01-shade4-$D-$L" node ra01-probe.cjs "$K" "$R" "$U" "$O/probe-shade4-$D-$L.json" "$L" --design "$D" --mode shade --pages "$O/pages-$D.json" --shots "$O/shots4-$D-$L" $INJ > "$O/probe-shade4-$D-$L.txt" 2>&1; echo "RC=$? t=$(( $(date +%s) - S ))s" >> "$O/probe-shade4-$D-$L.txt"
done
echo "ALL DONE5 $D $(date -u +%FT%TZ)" >> "$O/done5-$D.txt"
