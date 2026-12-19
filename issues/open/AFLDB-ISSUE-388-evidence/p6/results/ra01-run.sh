#!/usr/bin/env bash
# ISSUE-388 P6 RA-01 (19 Dec 2026): region audits of one loopback FR or CA build, before and with the injected fix. Usage: bash ra01-run.sh <fr|ca> <repo> <port> <outdir>
set -uo pipefail
export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH"
D="$1"; R="$2"; P="$3"; O="$4"; K=/mnt/ssd/afldb-i388-p6-kit; U="http://127.0.0.1:$P"
case "$P" in 389[0-9]) ;; *) echo "REFUSE port"; exit 4;; esac
mkdir -m 700 -p "$O/telemetry-$D" "$O/frames-$D-before" "$O/frames-$D-after"
export AFLDB_P5_TELEMETRY_DIR="$O/telemetry-$D"
cd "$K"
S=$(date +%s)
for L in before after; do
  INJ=""; [ "$L" = after ] && INJ="--inject $K/ra01-fix-inject.css"
  AFLDB_P5_PASS_ID="ra01-audit-std-$D-$L" node region-audit.cjs "$R" "$U" "$O/audit-std-$D-$L.json" --design "$D" --widths 360,390,760,761,834,1024,1280,1440 --schemes light,dark --detail --frames "$O/frames-$D-$L/std" $INJ > "$O/audit-std-$D-$L.txt" 2>&1; echo "RC=$? t=$(( $(date +%s) - S ))s" >> "$O/audit-std-$D-$L.txt"
  AFLDB_P5_PASS_ID="ra01-audit-x1024-$D-$L" node region-audit.cjs "$R" "$U" "$O/audit-x1024-$D-$L.json" --design "$D" --widths 1024 --schemes light,dark --all-instances --detail --frames "$O/frames-$D-$L/x1024" $INJ > "$O/audit-x1024-$D-$L.txt" 2>&1; echo "RC=$? t=$(( $(date +%s) - S ))s" >> "$O/audit-x1024-$D-$L.txt"
done
echo "ALL DONE $D $(date -u +%FT%TZ)" >> "$O/done-$D.txt"
