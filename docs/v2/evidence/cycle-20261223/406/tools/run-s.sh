#!/usr/bin/env bash
# Stream O: Firefox 390 screenshots of /admin/settings and /admin/data-editor at the G-1 steps, on one build.
set -u
O=/mnt/ssd/afldb-cycle-20261223/O; b="$1"; port="$2"; tag="$3"
export PATH=$HOME/.nvm/versions/node/v22.23.2/bin:$PATH PLAYWRIGHT_BROWSERS_PATH=$O/pw-browsers
$O/build-serve.sh start "$b" "$port" || exit 1
timeout 900 node $O/o-probe.cjs $O/base/src "$port" $O/results/$tag-admin-firefox.json "$tag-admin-firefox" --mode admin --engine firefox \
  --widths 390 --steps 90 --admin-dir $O/admin-cred --shots $O/shots/$tag --routes /admin/settings,/admin/data-editor --shot-steps 49,56 2>&1 | tail -1
$O/build-serve.sh stop "$port"
echo RUN-S-DONE
