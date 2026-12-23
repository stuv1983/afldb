#!/usr/bin/env bash
# Stream O (review RO-02): Firefox and Chromium 390x800, exact geometry per Tab step on three admin routes, base then fix-f3.
set -u
O=/mnt/ssd/afldb-cycle-20261223/O; cd $O
export PATH=$HOME/.nvm/versions/node/v22.23.2/bin:$PATH PLAYWRIGHT_BROWSERS_PATH=$O/pw-browsers
for b in base-b0 fix-f3; do
  ./build-serve.sh start $b 3665 >/dev/null || exit 1
  for e in firefox chromium; do for r in /admin/admins /admin/settings /admin/data-editor; do
    node audit-geom.cjs base/src 3665 admin-cred $e $r 90 | sed "s#^#$b $e $r #" >> results/ring-geom.txt
  done; done
  ./build-serve.sh stop 3665 >/dev/null
done
echo RING-DONE
