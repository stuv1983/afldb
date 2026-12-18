#!/usr/bin/env bash
# ISSUE-388 P6 C1 (18 Dec 2026): before/after measures of one loopback Stats Desk build. Usage: bash c1-run.sh <label> <repo> <port>
set -uo pipefail
export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH"
L="$1"; R="$2"; P="$3"; K=/mnt/ssd/afldb-i388-p6-kit; O=$K/c1-out-20261218T0829Z; U="http://127.0.0.1:$P"
case "$P" in 389[0-9]) ;; *) echo "REFUSE port"; exit 4;; esac
mkdir -m 700 -p "$O/telemetry-$L"
export AFLDB_P5_TELEMETRY_DIR="$O/telemetry-$L"
cd "$K"
AFLDB_P5_PASS_ID="c1-probe-$L" node c1-probe.cjs "$K" "$R" "$U" "$O/probe" "$L" > "$O/probe-$L.log" 2>&1; echo "PROBE-RC=$?" >> "$O/probe-$L.log"
AFLDB_P5_PASS_ID="c1-audit-std-$L" node region-audit.cjs "$R" "$U" "$O/audit-std-$L.json" --design sd --widths 360,390,760,761,834,1024,1440 --schemes light,dark --detail > "$O/audit-std-$L.txt" 2>&1; echo "RC=$?" >> "$O/audit-std-$L.txt"
AFLDB_P5_PASS_ID="c1-audit-x1024-$L" node region-audit.cjs "$R" "$U" "$O/audit-x1024-$L.json" --design sd --widths 1024 --schemes light,dark --all-instances --detail > "$O/audit-x1024-$L.txt" 2>&1; echo "RC=$?" >> "$O/audit-x1024-$L.txt"
echo "ALL DONE $L $(date -u +%FT%TZ)" >> "$O/done-$L.txt"
