#!/usr/bin/env bash
# usage: bash run-matrix.sh <W> <ref-design> <port> <tab-widths> <shot-widths-light> [modes...]
set -uo pipefail
export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH"
W="$1"; RD="$2"; PORT="$3"; TW="$4"; SW="$5"; shift 5
MODES="${*:-tab anchors pointer shots}"
cd "$W"; mkdir -p res shots
bash a11y-serve.sh start "$W" "$RD" "$PORT"
for m in $MODES; do
  case "$m" in
    tab) node a11y-probe.cjs "$W/base" "$W/base/.env" "$PORT" "res/$RD-tab.json" "$RD" --widths "$TW" --schemes light --steps 30 --par 4 --mode tab ;;
    tabdark) node a11y-probe.cjs "$W/base" "$W/base/.env" "$PORT" "res/$RD-tabdark.json" "$RD" --widths 390,1440 --schemes dark --steps 30 --par 4 --mode tab ;;
    anchors) node a11y-probe.cjs "$W/base" "$W/base/.env" "$PORT" "res/$RD-anchors.json" "$RD" --widths 390,1440 --schemes light --par 4 --mode anchors ;;
    pointer) node a11y-probe.cjs "$W/base" "$W/base/.env" "$PORT" "res/$RD-pointer.json" "$RD" --widths 390,1440 --schemes light --par 3 --mode pointer ;;
    nested) node a11y-probe.cjs "$W/base" "$W/base/.env" "$PORT" "res/$RD-nested.json" "$RD" --widths 390,1440 --schemes light --routes coaches,home --par 2 --mode nested ;;
    frames) node a11y-probe.cjs "$W/base" "$W/base/.env" "$PORT" "res/$RD-frames.json" "$RD" --widths 390,1440 --schemes light --routes players,player --par 2 --mode frames --shots "$W/frames" ${REF:+--ref $REF} ;;
    pinned) node a11y-probe.cjs "$W/base" "$W/base/.env" "$PORT" "res/$RD-pinned.json" "$RD" --widths 390,768 --schemes light --routes players,club,aflwseason,season --par 3 --mode pinned ;;
    shots) node a11y-probe.cjs "$W/base" "$W/base/.env" "$PORT" "res/$RD-shots-light.json" "$RD" --widths "$SW" --schemes light --par 4 --mode shots
           node a11y-probe.cjs "$W/base" "$W/base/.env" "$PORT" "res/$RD-shots-dark.json" "$RD" --widths 390,1440 --schemes dark --par 4 --mode shots ;;
  esac
done
bash a11y-serve.sh stop "$W" "$RD" "$PORT"
echo "MATRIX DONE $RD $(date -u +%T)"
