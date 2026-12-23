#!/usr/bin/env bash
# Stream A: ISSUE-406 keyboard walks on one isolated loopback build, Chromium and Firefox (Linux, private browsers).
# usage: run-walks.sh <build> <port> <tag> <widths> <routes> [extra probe args...]
set -u
A=/mnt/ssd/afldb-cycle-20261223b/A; b="$1"; port="$2"; tag="$3"; widths="$4"; routes="$5"; shift 5
export PATH=$HOME/.nvm/versions/node/v22.23.2/bin:$PATH PLAYWRIGHT_BROWSERS_PATH=$A/pw-browsers
$A/build-serve.sh start "$b" "$port" || exit 1
mkdir -p $A/shots/$tag $A/results
for e in chromium firefox; do
  s=$(date +%s)
  timeout 3600 node $A/a-probe.cjs $A/fix/src "http://127.0.0.1:$port" $A/results/$tag-$e.json "$tag-$e" --engine "$e" \
    --widths "$widths" --routes "$routes" --steps 60 --shots $A/shots/$tag "$@" 2>&1 | tail -2
  echo "done $tag-$e in $(( $(date +%s) - s ))s"
done
$A/build-serve.sh stop "$port"
echo RUN-WALKS-DONE
