#!/usr/bin/env bash
# Stream A (c24): measurement pass on one isolated build: c-probe (colour, focus, fields, scrollers, reflow, spacing)
# in Chromium and Firefox in parallel, at 390/1440 light+dark, plus a 320 (and 640 = 200 % of 1280) reflow/spacing pass.
# usage: run-c.sh <build> <port> <tag> [extra c-probe args...]
set -u
A=/mnt/ssd/afldb-cycle-20261224/A; b="$1"; port="$2"; tag="$3"; shift 3
ROUTES=${ROUTES:-/,/players,@player,/seasons/2026,/seasons/2026/fixtures,/clubs/footscray,@match,/draft,@records,/search?q=Marcus%20Bontempelli,/coaches,/admin/login,/no-such-page-c24}
export PATH=$HOME/.nvm/versions/node/v22.23.2/bin:$PATH PLAYWRIGHT_BROWSERS_PATH=$A/pw-browsers
$A/build-serve.sh start "$b" "$port" || exit 1
mkdir -p $A/results
for e in chromium firefox; do
  ( s=$(date +%s)
    timeout 5400 node $A/c-probe.cjs $A/fix/src "http://127.0.0.1:$port" $A/results/$tag-c-$e.json "$tag-$e" --engine "$e" \
      --widths 390,1440 --themes light,dark --routes "$ROUTES" "$@" 2>&1 | tail -2
    timeout 3600 node $A/c-probe.cjs $A/fix/src "http://127.0.0.1:$port" $A/results/$tag-r-$e.json "$tag-reflow-$e" --engine "$e" \
      --widths 320,640 --themes light,dark --routes "$ROUTES" --focus 0 --hover 0 "$@" 2>&1 | tail -2
    echo "done $tag-$e in $(( $(date +%s) - s ))s" ) &
done
wait
$A/build-serve.sh stop "$port"
echo RUN-C-DONE $tag
