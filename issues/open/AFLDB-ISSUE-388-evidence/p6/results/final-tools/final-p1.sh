#!/usr/bin/env bash
# ISSUE-388 P6 final checks, phase 1 (19 Dec 2026): single-process loopback servers (A, D, E, F); no logging load. Usage: bash final-p1.sh <stamp>
set -uo pipefail
export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH"
K=/mnt/ssd/afldb-i388-p6-kit; S="$1"; BS=c1final
C=/mnt/ssd/afldb-i388-p6-cand-$S; B=/mnt/ssd/afldb-i388-p6-base-$BS; O=$C/p6/out; TELE=$C/p6/telemetry
declare -A W=( [fr]=/mnt/ssd/afldb-i388-p6-fr-$S [sd]=/mnt/ssd/afldb-i388-p6-sd-$S [ca]=/mnt/ssd/afldb-i388-p6-ca-$S )
declare -A P=( [fr]=3893 [sd]=3894 [ca]=3895 )
mkdir -p "$O" "$TELE"
[ -L "$B" ] || ln -s /mnt/ssd/afldb-i388-p6-cand-20261218T0829Z "$B"
R() { bash "$K/final-run.sh" "$K" "$BS" "$S" "$S" "$@"; }
log() { echo "$(date -u +%FT%TZ) $*" >> "$O/final-times.txt"; }
export AFLDB_P5_TELEMETRY_DIR="$TELE"
log START
R search-count > "$O/final-count-before.json" 2>&1; log "before-count rc=$?"
R ledger > "$O/final-ledger-before.json" 2>&1; log "before-ledger rc=$?"
date -u +%FT%TZ > "$O/final-window-start.txt"
# A: route tables
{ echo "== final cand (ac35f473) vs C1 Classic candidate a557e41b (cand-20261218T0829Z)"; diff "$B/p6/route-table.txt" "$C/p6/route-table.txt" && echo IDENTICAL
  for d in fr ca sd; do echo "== $d design build vs final cand"; diff "$C/p6/route-table.txt" "${W[$d]}/p6/route-table.txt" && echo IDENTICAL; done
  echo "== line counts"; wc -l "$B/p6/route-table.txt" "$C/p6/route-table.txt" ${W[fr]}/p6/route-table.txt ${W[ca]}/p6/route-table.txt ${W[sd]}/p6/route-table.txt; } > "$O/final-route-tables.txt" 2>&1; log "A route tables"
R serve > "$O/final-serve.txt" 2>&1; log "serve cand+base rc=$?"
R html all-nolog > /dev/null 2>&1; log "html all-nolog rc=$?"
R css-bytes > /dev/null 2>&1; log "css-bytes rc=$?"
node "$K/final-css.cjs" "$C/repo" "$B/repo" "$O/final-css-rules.json" > "$O/final-css-rules.txt" 2>&1; log "css rules rc=$?"
( cd "$C/repo" && node "$K/html-compare.cjs" --chunk-files "$C/repo/.next/static/chunks/app" "$B/repo/.next/static/chunks/app" "$O/final-chunk-gate.json" ) > "$O/final-chunk-gate.txt" 2>&1; log "chunk gate rc=$?"
node "$K/final-chunks.cjs" "$K" "$C/repo" "$B/repo" "$O/html-compare/html/cand" "$O/html-compare/html/base" "$O/final-chunks.json" > "$O/final-chunks.txt" 2>&1; log "chunks rc=$?"
node "$K/final-pw.cjs" "$K" "$C/repo" 3891 cand "$O/final-pw-cand.json" > "$O/final-pw-cand.txt" 2>&1; log "pw cand rc=$?"
node "$K/final-pw.cjs" "$K" "$B/repo" 3892 base "$O/final-pw-base.json" > "$O/final-pw-base.txt" 2>&1; log "pw base rc=$?"
for d in fr ca sd; do
  bash "$K/serve.sh" start "${W[$d]}" "${P[$d]}" > "$O/final-serve-$d.txt" 2>&1; log "serve $d rc=$?"
  R body $d > /dev/null 2>&1; log "body $d rc=$?"
  R seo $d > /dev/null 2>&1; log "seo $d rc=$?"
  node "$K/final-pw.cjs" "$K" "${W[$d]}/repo" "${P[$d]}" $d "$O/final-pw-$d.json" > "$O/final-pw-$d.txt" 2>&1; log "pw $d rc=$?"
  bash "$K/serve.sh" stop "${W[$d]}" "${P[$d]}" >> "$O/final-serve-$d.txt" 2>&1; log "stop $d rc=$?"
done
R stop > "$O/final-stop-p1.txt" 2>&1; log "stop rc=$?"
# F: Stats Desk CSS vs the a557e41b build
node "$K/final-css.cjs" "${W[sd]}/repo" /mnt/ssd/afldb-i388-p6-sd-20261218T0829Z/repo "$O/final-sd-css.json" > "$O/final-sd-css.txt" 2>&1; log "sd css rc=$?"
log P1-DONE
