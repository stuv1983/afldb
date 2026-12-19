#!/usr/bin/env bash
# ISSUE-388 P6 brief 106 (worker): one measurement step per invocation, loopback builds only, one server at a time. Usage: bash s6x-step.sh <step> [arg]
# steps: census <label> [since-iso] | ph <fr|sd|ca> | ctl | completed <fr|sd|ca> | sd1440 | chain
# Writes under /mnt/ssd/afldb-i388-p6-kit/s6x only (never into a workspace's p6/out); the telemetry ledger is s6x/telemetry (a directory of its own).
set -uo pipefail
export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH" NEXT_TELEMETRY_DISABLED=1
K=/mnt/ssd/afldb-i388-p6-kit; X=$K/s6x; mkdir -p "$X/logs" "$X/out" "$X/telemetry"
export AFLDB_KIT_DIR="$K" AFLDB_P5_TELEMETRY_DIR="$X/telemetry" AFLDB_P5_PLANNED_LOADS=0
declare -A WS=( [fr]=/mnt/ssd/afldb-i388-p6-fr-20261215T2205Z [sd]=/mnt/ssd/afldb-i388-p6-sd-20261215T1835Z [ca]=/mnt/ssd/afldb-i388-p6-ca-20261215T1005Z )
declare -A PORT=( [fr]=3893 [sd]=3894 [ca]=3895 )
declare -A DESIGN=( [fr]=footy-record [sd]=stats-desk [ca]=club-archive )
declare -A PHX=( [fr]=80 [sd]=64 [ca]=64 )
STEP="${1:?step}"; ARG="${2:-}"; ARG2="${3:-}"
now() { date -u +%FT%TZ; }
# a listener on 389x, a chrome-like process or a running build means another actor is working: wait (bounded, 60 min) and say so
await_idle() {
  local i
  for i in $(seq 1 60); do
    local l c b=0
    l="$(ss -ltnH 2>/dev/null | grep -E ':389[0-9]\b' || true)"; c="$(ps -eo comm 2>/dev/null | grep -c -E 'chrom|headless_shell|playwright' || true)"
    [ -d /mnt/ssd/afldb-i388-p6-build.lock ] && b=1
    if [ -z "$l" ] && [ "$c" = 0 ] && [ "$b" = 0 ]; then return 0; fi
    echo "$(now) WAIT other activity: listeners=[$l] chrome-like=$c build=$b (minute $i of 60)"; sleep 60
  done
  echo "$(now) GAVE-UP waiting for idle host"; return 1
}
serve_start() { local d="$1"; await_idle || return 1; bash "$K/serve.sh" start "${WS[$d]}" "${PORT[$d]}"; }
serve_stop() { local d="$1"; bash "$K/serve.sh" stop "${WS[$d]}" "${PORT[$d]}"; }
phrun() { # <d> <out-subdir> <build-label> <extra args...>  (the command line of run.sh phase `ph`, with a private output directory)
  local d="$1" sub="$2" lab="$3"; shift 3
  node "$K/ph-probe.cjs" "${WS[$d]}/repo" "http://127.0.0.1:${PORT[$d]}" "$X/out/$sub" --mode served --design "${DESIGN[$d]}" --build "$lab" --shots "$X/out/$sub/shots" "$@"
}
case "$STEP" in
  census) # read-only: tagged, untagged census, health totals, rows 63-68, ledger reconciliation
    L="${ARG:?label}"; SINCE="${ARG2:-}"; R="${WS[fr]}/repo"
    echo "$(now) census $L since=${SINCE:-none}"
    node "$X/s6x-census.cjs" "$R" ${SINCE:+--since "$SINCE"}
    if [ -n "$SINCE" ]; then node "$K/search-log-count.cjs" "$R" --since "$SINCE" --ledger "$X/telemetry"; fi
    node "$K/lib-telemetry.cjs" --ledger-summary "$X/telemetry" ;;
  ph) d="${ARG:?d}"; export AFLDB_P5_PASS_ID="s6x-ph-$d"
    echo "$(now) START ph $d"; serve_start "$d" || exit 4
    phrun "$d" "ph-$d" "$d" --routes "$(node "$K/routes.cjs" ph-routes p6)" "--expect-filter=${PHX[$d]}"; rc=$?
    echo "PH-EXIT=$rc"; serve_stop "$d"; echo "$(now) END ph $d rc=$rc"; exit "$rc" ;;
  ctl) d=fr; export AFLDB_P5_PASS_ID="s6x-ctl"
    echo "$(now) START ctl"; serve_start "$d" || exit 4
    node "$X/s6x-make-ctl.cjs"
    printf 'input[type="search"] { width: 96px !important; min-width: 0 !important; max-width: 96px !important; flex: 0 0 96px !important; }\n' > "$X/narrow.css"
    echo "== baseline (unmodified ph-probe, same narrowed matrix, no control)"
    node "$K/ph-probe.cjs" "${WS[$d]}/repo" "http://127.0.0.1:${PORT[$d]}" "$X/out/ctl-baseline" --mode served --design footy-record --build fr-ctl-baseline --shots "$X/out/ctl-baseline/shots" --routes /aflw --widths 390,834 --no-states; echo "CTL-BASELINE-EXIT=$?"
    echo "== control (i): attribute churn (never-completing placeholder), --tw-timeout 4000"
    S6X_CHURN=1 node "$X/ph-probe-ctl.cjs" "${WS[$d]}/repo" "http://127.0.0.1:${PORT[$d]}" "$X/out/ctl-timeout" --mode served --design footy-record --build fr-ctl-timeout --shots "$X/out/ctl-timeout/shots" --routes /aflw --widths 390,834 --no-states --tw-timeout 4000; echo "CTL-TIMEOUT-EXIT=$?"
    echo "== control (ii): injected narrow field (96 px)"
    node "$K/ph-probe.cjs" "${WS[$d]}/repo" "http://127.0.0.1:${PORT[$d]}" "$X/out/ctl-narrow" --mode served --design footy-record --build fr-ctl-narrow --shots "$X/out/ctl-narrow/shots" --routes /aflw --widths 390,834 --no-states --inject "$X/narrow.css"; echo "CTL-NARROW-EXIT=$?"
    serve_stop "$d"; echo "$(now) END ctl" ;;
  completed) d="${ARG:?d}"; export AFLDB_P5_PASS_ID="s6x-completed-$d"
    echo "$(now) START completed $d"; serve_start "$d" || exit 4
    node "$K/ph-probe.cjs" "${WS[$d]}/repo" "http://127.0.0.1:${PORT[$d]}" "$X/out/completed-$d" --mode completed --design "${DESIGN[$d]}" --build "$d-completed" --shots "$X/out/completed-$d/shots" --routes /aflw --widths 360,390,760,761,834,1440; rc=$?
    echo "COMPLETED-EXIT=$rc"; serve_stop "$d"; echo "$(now) END completed $d rc=$rc"; exit "$rc" ;;
  sd1440) d=sd; export AFLDB_P5_PASS_ID="s6x-sd1440"
    echo "$(now) START sd1440"; serve_start "$d" || exit 4
    node "$X/s6x-sd1440.cjs" "${WS[$d]}/repo" "http://127.0.0.1:${PORT[$d]}" "$X/out/sd1440" --build sd --shots "$X/out/sd1440/shots"; rc=$?
    echo "SD1440-EXIT=$rc"; serve_stop "$d"; echo "$(now) END sd1440 rc=$rc"; exit "$rc" ;;
  sd1440p5) d=sd; export AFLDB_P5_PASS_ID="s6x-sd1440p5"
    echo "$(now) START sd1440p5"; serve_start "$d" || exit 4
    node "$X/s6x-sd1440.cjs" "${WS[$d]}/repo" "http://127.0.0.1:${PORT[$d]}" "$X/out/sd1440p5" --build sd-p5 --shots "$X/out/sd1440p5/shots" --only p5-players,p5-match-search,p5-players-smith,p5-ms-results --extra "p5-players-smith=/players?name=smith;p5-ms-results=/match-search?search=1&season_min=2000&season_max=2005&margin_max=10" --tray-all; rc=$?
    echo "SD1440P5-EXIT=$rc"; serve_stop "$d"; echo "$(now) END sd1440p5 rc=$rc"; exit "$rc" ;;
  *) echo "unknown step $STEP"; exit 2 ;;
esac
