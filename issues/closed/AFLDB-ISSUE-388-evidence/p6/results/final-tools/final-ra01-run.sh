#!/usr/bin/env bash
# ISSUE-388 P6 final (19 Dec 2026): RA-01 "after" on the REAL final FR or CA build, NO injection. Audits (standard, 1024 all-instances, extra all-instance widths),
# then the shade probe (final probe code) over the same page lists as the injected pass. Usage: bash final-ra01-run.sh <fr|ca> <repo> <port> <outdir> <extra-widths-csv>
set -uo pipefail
export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH"
D="$1"; R="$2"; P="$3"; O="$4"; X="$5"; K=/mnt/ssd/afldb-i388-p6-kit; U="http://127.0.0.1:$P"; OLD=$K/ra01-out-20261219T0159Z
case "$P" in 389[0-9]) ;; *) echo "REFUSE port"; exit 4;; esac
mkdir -m 700 -p "$O/telemetry-$D" "$O/frames-$D"
export AFLDB_P5_TELEMETRY_DIR="$O/telemetry-$D"
cp -n "$OLD/pages-$D.json" "$OLD/pages-x-$D.json" "$O/"
cd "$K"; S=$(date +%s)
AFLDB_P5_PASS_ID="final-ra01-audit-std-$D" node region-audit.cjs "$R" "$U" "$O/audit-std-$D.json" --design "$D" --widths 360,390,760,761,834,1024,1280,1440 --schemes light,dark --detail --frames "$O/frames-$D/std" > "$O/audit-std-$D.txt" 2>&1; echo "RC=$? t=$(( $(date +%s) - S ))s" >> "$O/audit-std-$D.txt"
AFLDB_P5_PASS_ID="final-ra01-audit-x1024-$D" node region-audit.cjs "$R" "$U" "$O/audit-x1024-$D.json" --design "$D" --widths 1024 --schemes light,dark --all-instances --detail --frames "$O/frames-$D/x1024" > "$O/audit-x1024-$D.txt" 2>&1; echo "RC=$? t=$(( $(date +%s) - S ))s" >> "$O/audit-x1024-$D.txt"
for W in $(echo "$X" | tr ',' ' '); do
  AFLDB_P5_PASS_ID="final-ra01-audit-x$W-$D" node region-audit.cjs "$R" "$U" "$O/audit-x$W-$D.json" --design "$D" --widths "$W" --schemes light,dark --all-instances --detail --frames "$O/frames-$D/x$W" > "$O/audit-x$W-$D.txt" 2>&1; echo "RC=$? t=$(( $(date +%s) - S ))s" >> "$O/audit-x$W-$D.txt"
done
AFLDB_P5_PASS_ID="final-ra01-shade4-$D" node ra01-probe.cjs "$K" "$R" "$U" "$O/probe-shade4-$D.json" final --design "$D" --mode shade --pages "$O/pages-$D.json" --shots "$O/shots4-$D" > "$O/probe-shade4-$D.txt" 2>&1; echo "RC=$? t=$(( $(date +%s) - S ))s" >> "$O/probe-shade4-$D.txt"
AFLDB_P5_PASS_ID="final-ra01-shadex-$D" node ra01-probe.cjs "$K" "$R" "$U" "$O/probe-shadex-$D.json" final --design "$D" --mode shade --pages "$O/pages-x-$D.json" --shots "$O/shotsx-$D" > "$O/probe-shadex-$D.txt" 2>&1; echo "RC=$? t=$(( $(date +%s) - S ))s" >> "$O/probe-shadex-$D.txt"
echo "ALL DONE $D $(date -u +%FT%TZ)" >> "$O/done-$D.txt"
