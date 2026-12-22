#!/usr/bin/env bash
# Stream O: ISSUE-406 G-1 / G-2 admin keyboard walks on one isolated loopback build (Chromium and Firefox).
# usage: run-g.sh <build> <port> <tag> [widths] [extra probe args...]
set -u
O=/mnt/ssd/afldb-cycle-20261223/O; b="$1"; port="$2"; tag="$3"; widths="${4:-390,1440}"; shift 4 2>/dev/null || shift $#
export PATH=$HOME/.nvm/versions/node/v22.23.2/bin:$PATH PLAYWRIGHT_BROWSERS_PATH=$O/pw-browsers
$O/build-serve.sh start "$b" "$port" || exit 1
mkdir -p $O/shots/$tag $O/results
for e in chromium firefox; do
  s=$(date +%s)
  timeout 2400 node $O/o-probe.cjs $O/base/src "$port" $O/results/$tag-admin-$e.json "$tag-admin-$e" --mode admin --engine "$e" \
    --widths "$widths" --steps 90 --admin-dir $O/admin-cred --shots $O/shots/$tag --geo-bad 1 --shot-texts "Marcus Bontempelli" "$@" 2>&1 | tail -2
  echo "done $tag-admin-$e in $(( $(date +%s) - s ))s"
done
$O/build-serve.sh stop "$port"
echo RUN-G-DONE
