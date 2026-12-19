#!/usr/bin/env bash
# ISSUE-388 P6 RA-01 (19 Dec 2026): shade probe (final probe code) of the pages the extra-width audits flagged. Usage: bash ra01-run6.sh <fr|ca> <repo> <port> <outdir>
set -uo pipefail
export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH"
D="$1"; R="$2"; P="$3"; O="$4"; K=/mnt/ssd/afldb-i388-p6-kit; U="http://127.0.0.1:$P"
case "$P" in 389[0-9]) ;; *) echo "REFUSE port"; exit 4;; esac
mkdir -p -m 700 "$O/telemetry6-$D"; export AFLDB_P5_TELEMETRY_DIR="$O/telemetry6-$D"
cd "$K"; S=$(date +%s)
for L in before after; do
  INJ=""; [ "$L" = after ] && INJ="--inject $K/ra01-fix-inject.css"
  AFLDB_P5_PASS_ID="ra01-shadex-$D-$L" node ra01-probe.cjs "$K" "$R" "$U" "$O/probe-shadex-$D-$L.json" "$L" --design "$D" --mode shade --pages "$O/pages-x-$D.json" --shots "$O/shotsx-$D-$L" $INJ > "$O/probe-shadex-$D-$L.txt" 2>&1; echo "RC=$? t=$(( $(date +%s) - S ))s" >> "$O/probe-shadex-$D-$L.txt"
done
echo "ALL DONE6 $D $(date -u +%FT%TZ)" >> "$O/done6-$D.txt"
