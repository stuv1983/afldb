#!/usr/bin/env bash
# Stream O: base / fix / base sandwich on the data-growing admin routes (audit rows and sessions grow by one per sign-in),
# Firefox and Chromium, 390 and 1440, so before and after are compared on (almost) the same data.
set -u
O=/mnt/ssd/afldb-cycle-20261223/O; cd $O
export PATH=$HOME/.nvm/versions/node/v22.23.2/bin:$PATH PLAYWRIGHT_BROWSERS_PATH=$O/pw-browsers
R=/admin,/admin/audit,/admin/admins
for step in "base-b0 sw1" "fix-f2 sw2" "base-b0 sw3"; do set -- $step
  ./build-serve.sh start $1 3664 >/dev/null || exit 1
  for e in firefox chromium; do
    timeout 900 node $O/o-probe.cjs $O/base/src 3664 $O/results/$2-admin-$e.json "$2-admin-$e" --mode admin --engine $e --widths 390,1440 --steps 90 \
      --admin-dir $O/admin-cred --shots $O/shots/$2 --geo-bad 1 --routes $R 2>&1 | tail -1
  done
  ./build-serve.sh stop 3664 >/dev/null
done
echo SANDWICH-DONE
