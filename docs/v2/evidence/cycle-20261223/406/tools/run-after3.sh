#!/usr/bin/env bash
# Stream O: after review RO (fix-f3 = amendment A2): consent-absent walks (RO-01), admin walks, G-1 shots, audit geometry, public captures.
set -u
O=/mnt/ssd/afldb-cycle-20261223/O; cd $O
export PATH=$HOME/.nvm/versions/node/v22.23.2/bin:$PATH PLAYWRIGHT_BROWSERS_PATH=$O/pw-browsers
./consent-runs.sh fix-f3
./run-g.sh fix-f3 3661 a3 390,1440
./run-s.sh fix-f3 3664 s3
./build-serve.sh start fix-f3 3664 && { echo "== audit fix-f3"; node audit-geom.cjs base/src 3664 admin-cred firefox /admin/audit 8; ./build-serve.sh stop 3664; }
./run-public.sh fix-f3 3662 p3 "/,/players,/clubs,/seasons/2019,/draft"
echo AFTER3-DONE
