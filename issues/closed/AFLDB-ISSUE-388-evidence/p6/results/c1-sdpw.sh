#!/usr/bin/env bash
# ISSUE-388 P6 C1 (18 Dec 2026): Stats Desk browser suites on the C1 SD build (:3894), run from that workspace's own repo (tests identical at a557e41b)
# so they do not share the Classic candidate's Playwright folders while pw-classic runs. The Classic not-recorded file is the 11eabb7a Classic run's (Classic HTML 206/206 equal).
set -uo pipefail
K=/mnt/ssd/afldb-i388-p6-kit; C=/mnt/ssd/afldb-i388-p6-cand-20261218T0829Z; SD=/mnt/ssd/afldb-i388-p6-sd-20261218T0829Z
OUT=$C/p6/out; log() { echo "$(date -u +%H:%M:%S) $*" >> "$OUT/c1-sdpw-times.txt"; }
[ -s "$OUT/classic-nr.json" ] || install -m 600 /mnt/ssd/afldb-i388-p6-cand-20261217T1340Z/p6/out/classic-nr.json "$OUT/classic-nr.json"
sha256sum /mnt/ssd/afldb-i388-p6-cand-20261217T1340Z/p6/out/classic-nr.json "$OUT/classic-nr.json" > "$OUT/classic-nr-reuse.sha256"
R() { PW_REPO="$SD/repo" bash "$K/c1-run-sdpw.sh" "$K" c1prev 20261218T0829Z 20261218T0829Z "$@"; }
R pw-live-p6 sd > /dev/null 2>&1; log "pw-live-p6 sd rc=$?"
R pw-live sd > /dev/null 2>&1; log "pw-live sd rc=$?"
log FINISHED
