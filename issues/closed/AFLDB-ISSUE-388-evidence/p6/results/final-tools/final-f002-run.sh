#!/usr/bin/env bash
# ISSUE-388 P6 final (19 Dec 2026): F-002 after on the REAL final build (no injection): focus (run sample, 360 variant, large sample), regress, click, frames
# (final = Tab to the press the unfixed build failed at; before = the same press with the fix suppressed by a synthetic pointerdown, same build).
# Usage: bash final-f002-run.sh <fr|ca|sd> <port> <outdir>
set -uo pipefail
export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH"
D="$1"; P="$2"; O="$3"; K=/mnt/ssd/afldb-i388-p6-kit; S=20261219T0451Z; R=/mnt/ssd/afldb-i388-p6-$D-$S/repo; U="http://127.0.0.1:$P"
case "$P" in 389[0-9]) ;; *) echo "REFUSE port"; exit 4;; esac
mkdir -m 700 -p "$O/telemetry-f002-$D"; export AFLDB_P5_TELEMETRY_DIR="$O/telemetry-f002-$D"
cd "$K"; T=$(date +%s)
run() { local name="$1" pass="$2"; shift 2; AFLDB_P5_PASS_ID="final-f002-$pass-$D" node final-f002-probe.cjs "$K" "$R" "$U" "$O/$name-$D.json" final --design "$D" "$@" > "$O/$name-$D.log" 2>&1; echo "RC=$? t=$(( $(date +%s) - T ))s" >> "$O/$name-$D.log"; }
run FA frames-final --mode framesat --cases "$O/cases-final-$D.json" --shots "$O/frames-final"
run FB frames-before --mode framesat --suppress-fix --cases "$O/cases-before-$D.json" --shots "$O/frames-before"
run F focus --mode focus --pages "$O/pages-f002-run.json" --max-regions 20 --sample 40 --lim 20 --par 2
run F360 focus360 --mode focus --pages "$O/pages-f002-run-360.json" --max-regions 20 --sample 40 --lim 20 --par 2
run R regress --mode regress --pages "$O/pages-f002-run.json" --max-regions 12 --sample 30 --par 2
run C click --mode click --per 3
run FL focuslarge --mode focus --pages "$O/pages-f002-large.json" --par 2
echo "ALL DONE $D $(date -u +%FT%TZ)" >> "$O/done-f002-$D.txt"
