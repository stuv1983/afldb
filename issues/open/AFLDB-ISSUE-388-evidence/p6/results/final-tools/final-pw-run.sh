#!/usr/bin/env bash
# ISSUE-388 P6 final (19 Dec 2026): the browser suites (pw-live-p6, then pw-live) of ONE design on the real final build, through the parameterised run driver
# (c1-run-sdpw.sh: PW_REPO and C1_TELE; the WS map is made from the stamp arguments). The design's own repo, own telemetry folder, own server port (fr 3893, sd 3894, ca 3895).
# Usage: bash final-pw-run.sh <fr|ca|sd>
set -uo pipefail
export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH"
D="$1"; K=/mnt/ssd/afldb-i388-p6-kit; S=20261219T0451Z; C=/mnt/ssd/afldb-i388-p6-cand-$S; OUT=$C/p6/out; W=/mnt/ssd/afldb-i388-p6-$D-$S
case "$D" in fr|ca|sd) ;; *) echo "REFUSE design"; exit 4;; esac
mkdir -m 700 -p "$OUT/telemetry-pw-$D"
log() { echo "$(date -u +%FT%TZ) $*" >> "$OUT/final-pw-times.txt"; }
R() { C1_TELE="$OUT/telemetry-pw-$D" PW_REPO="$W/repo" bash "$K/c1-run-sdpw.sh" "$K" c1final "$S" "$S" "$@"; }
log "START $D"
R pw-live-p6 "$D" > /dev/null 2>&1; log "pw-live-p6 $D rc=$?"
R pw-live "$D" > /dev/null 2>&1; log "pw-live $D rc=$?"
log "FINISHED $D"
