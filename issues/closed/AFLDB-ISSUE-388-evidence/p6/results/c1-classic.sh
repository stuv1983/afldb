#!/usr/bin/env bash
# ISSUE-388 P6 C1 (18 Dec 2026): Classic comparison, C1 Classic candidate a557e41b (cand-20261218T0829Z, :3891) vs the previous Classic
# candidate 11eabb7a (cand-20261217T1340Z, reached through the link base-c1prev, :3892). Reuses run.sh phases unchanged.
set -uo pipefail
K=/mnt/ssd/afldb-i388-p6-kit; L=/mnt/ssd/afldb-i388-p6-base-c1prev
[ -L "$L" ] || ln -s /mnt/ssd/afldb-i388-p6-cand-20261217T1340Z "$L"
R() { bash "$K/run.sh" "$K" c1prev 20261218T0829Z 20261218T0829Z "$@"; }
OUT=/mnt/ssd/afldb-i388-p6-cand-20261218T0829Z/p6/out; mkdir -p "$OUT"
log() { echo "$(date -u +%H:%M:%S) $*" >> "$OUT/c1-classic-times.txt"; }
R serve; log "serve rc=$?"
{ echo "== cand a557e41b vs cand 11eabb7a"; diff "$L/p6/route-table.txt" /mnt/ssd/afldb-i388-p6-cand-20261218T0829Z/p6/route-table.txt && echo IDENTICAL; echo "== sd a557e41b vs sd 11eabb7a"; diff /mnt/ssd/afldb-i388-p6-sd-20261217T1340Z/p6/route-table.txt /mnt/ssd/afldb-i388-p6-sd-20261218T0829Z/p6/route-table.txt && echo IDENTICAL; } > "$OUT/route-tables.txt" 2>&1; log "routes"
R html all-nolog > /dev/null 2>&1; log "html rc=$?"
R css-bytes > /dev/null 2>&1; log "css rc=$?"
R classic-font-check > /dev/null 2>&1; log "font rc=$?"
PW_GREP_CLASSIC='\[c1-none-no-test\]' R pw-classic > /dev/null 2>&1; log "pw-classic rc=$?"
R styles /mnt/ssd/afldb-i388-p6-cand-20261218T0829Z/repo/issues/open/AFLDB-ISSUE-388-evidence/baseline/computed-style.json > "$OUT/styles.txt" 2>&1; log "styles rc=$?"
log FINISHED
