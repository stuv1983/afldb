#!/usr/bin/env bash
# Stream O (review RO-01): consent-absent Tab walks, base then fix, Firefox and Chromium, 1440x800 and 1440x600.
set -u
O=/mnt/ssd/afldb-cycle-20261223/O; cd $O; fix="${1:-fix-f3}"
export PATH=$HOME/.nvm/versions/node/v22.23.2/bin:$PATH PLAYWRIGHT_BROWSERS_PATH=$O/pw-browsers
for b in base-b0 "$fix"; do
  ./build-serve.sh start $b 3665 >/dev/null || exit 1
  for e in firefox chromium; do for v in 1440x800 1440x600; do
    timeout 900 node $O/consent-walk.cjs $O/base/src 3665 $O/admin-cred $e $v /admin,/admin/settings,/admin/nl-search 70 $O/results/cw-$b-$e-$v.json 2>&1 | sed "s/^/$b /"
  done; done
  ./build-serve.sh stop 3665 >/dev/null
done
echo CONSENT-DONE
