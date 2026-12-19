#!/usr/bin/env bash
# ISSUE-388 P6 RA-01 (19 Dec 2026): probes and extra-width audits of one loopback FR or CA build. Usage: bash ra01-run2.sh <fr|ca> <repo> <port> <outdir> <extra-widths-csv>
set -uo pipefail
export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH"
D="$1"; R="$2"; P="$3"; O="$4"; X="$5"; K=/mnt/ssd/afldb-i388-p6-kit; U="http://127.0.0.1:$P"
case "$P" in 389[0-9]) ;; *) echo "REFUSE port"; exit 4;; esac
export AFLDB_P5_TELEMETRY_DIR="$O/telemetry-$D"
cd "$K"; S=$(date +%s)
node ra01-pages.cjs "$O/pages-$D.json" "$O/audit-std-$D-before.json" "$O/audit-x1024-$D-before.json" > "$O/pages-$D.txt" 2>&1
for L in before after; do
  INJ=""; [ "$L" = after ] && INJ="--inject $K/ra01-fix-inject.css"
  AFLDB_P5_PASS_ID="ra01-shade-$D-$L" node ra01-probe.cjs "$K" "$R" "$U" "$O/probe-shade-$D-$L.json" "$L" --design "$D" --mode shade --pages "$O/pages-$D.json" --shots "$O/shots-$D-$L" $INJ > "$O/probe-shade-$D-$L.txt" 2>&1; echo "RC=$? t=$(( $(date +%s) - S ))s" >> "$O/probe-shade-$D-$L.txt"
done
AFLDB_P5_PASS_ID="ra01-focus-$D-before" node ra01-probe.cjs "$K" "$R" "$U" "$O/probe-focus-$D-before.json" before --design "$D" --mode focus --widths 390,834,1024 > "$O/probe-focus-$D-before.txt" 2>&1; echo "RC=$? t=$(( $(date +%s) - S ))s" >> "$O/probe-focus-$D-before.txt"
for W in $(echo "$X" | tr ',' ' '); do
  for L in before after; do
    INJ=""; [ "$L" = after ] && INJ="--inject $K/ra01-fix-inject.css"
    AFLDB_P5_PASS_ID="ra01-audit-x$W-$D-$L" node region-audit.cjs "$R" "$U" "$O/audit-x$W-$D-$L.json" --design "$D" --widths "$W" --schemes light,dark --all-instances --detail --frames "$O/frames-$D-$L/x$W" $INJ > "$O/audit-x$W-$D-$L.txt" 2>&1; echo "RC=$? t=$(( $(date +%s) - S ))s" >> "$O/audit-x$W-$D-$L.txt"
  done
done
AFLDB_P5_PASS_ID="ra01-focus-$D-after" node ra01-probe.cjs "$K" "$R" "$U" "$O/probe-focus-$D-after.json" after --design "$D" --mode focus --widths 390,834,1024 --inject "$K/ra01-fix-inject.css" > "$O/probe-focus-$D-after.txt" 2>&1; echo "RC=$? t=$(( $(date +%s) - S ))s" >> "$O/probe-focus-$D-after.txt"
echo "ALL DONE2 $D $(date -u +%FT%TZ)" >> "$O/done2-$D.txt"
