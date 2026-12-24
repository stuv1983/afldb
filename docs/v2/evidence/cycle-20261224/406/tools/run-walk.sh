#!/usr/bin/env bash
# Stream A (c24): keyboard focus walks (a-probe.cjs, the cycle 23 Dec (b) probe 'a4-sidecell') on one isolated build:
# Chromium and Firefox in parallel; consent declined at 320/390/1024/1440 (800 high), then the banner unanswered at
# 1440x800, 390x600 and 320x568. usage: run-walk.sh <build> <port> <tag>
set -u
A=/mnt/ssd/afldb-cycle-20261224/A; b="$1"; port="$2"; tag="$3"
ROUTES=${ROUTES:-/,/players,/seasons/2026,/seasons/2019,/clubs/footscray,/draft,@match,@player,@records}
export PATH=$HOME/.nvm/versions/node/v22.23.2/bin:$PATH PLAYWRIGHT_BROWSERS_PATH=$A/pw-browsers
$A/build-serve.sh start "$b" "$port" || exit 1
mkdir -p $A/results $A/shots/$tag
P="node $A/a-probe.cjs $A/fix/src http://127.0.0.1:$port"
for e in chromium firefox; do
  ( s=$(date +%s)
    timeout 5400 $P $A/results/$tag-w-$e.json "$tag-w-$e" --engine $e --widths 320,390,1024,1440 --routes "$ROUTES" --steps 60 --shots $A/shots/$tag 2>&1 | tail -1
    timeout 3600 $P $A/results/$tag-wn-$e.json "$tag-wn-$e" --engine $e --widths 1440 --consent none --routes "$ROUTES" --steps 60 2>&1 | tail -1
    timeout 3600 $P $A/results/$tag-wn6-$e.json "$tag-wn6-$e" --engine $e --widths 390 --height 600 --consent none --routes "$ROUTES" --steps 60 2>&1 | tail -1
    timeout 3600 $P $A/results/$tag-wn5-$e.json "$tag-wn5-$e" --engine $e --widths 320 --height 568 --consent none --routes "$ROUTES" --steps 60 2>&1 | tail -1
    echo "done $tag-$e in $(( $(date +%s) - s ))s" ) &
done
wait
$A/build-serve.sh stop "$port"
echo RUN-WALK-DONE $tag
