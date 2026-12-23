#!/usr/bin/env bash
# Stream O: public no-change control. Full-page captures of public routes, signed out, both engines; sha256 per capture.
# usage: run-public.sh <build> <port> <tag> [routes]
set -u
O=/mnt/ssd/afldb-cycle-20261223/O; b="$1"; port="$2"; tag="$3"; routes="${4:-/players}"
export PATH=$HOME/.nvm/versions/node/v22.23.2/bin:$PATH PLAYWRIGHT_BROWSERS_PATH=$O/pw-browsers
$O/build-serve.sh start "$b" "$port" || exit 1
mkdir -p $O/shots/$tag $O/results
for e in chromium firefox; do
  timeout 900 node $O/o-probe.cjs $O/base/src "$port" $O/results/$tag-public-$e.json "$tag-public-$e" --mode public --engine "$e" \
    --widths 390,1440 --routes "$routes" --shots $O/shots/$tag 2>&1 | tail -1
done
$O/build-serve.sh stop "$port"
echo RUN-PUBLIC-DONE
