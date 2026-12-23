#!/usr/bin/env bash
# Stream O: after-measurement on fix-f2 (amendment A1): admin walks both engines, G-1 step shots, audit geometry, public captures.
set -u
O=/mnt/ssd/afldb-cycle-20261223/O; cd $O
export PATH=$HOME/.nvm/versions/node/v22.23.2/bin:$PATH PLAYWRIGHT_BROWSERS_PATH=$O/pw-browsers
./run-g.sh fix-f2 3661 a2 390,1440
./run-s.sh fix-f2 3664 s2
./build-serve.sh start fix-f2 3664 && { echo "== audit fix-f2"; node audit-geom.cjs base/src 3664 admin-cred firefox /admin/audit 8; ./build-serve.sh stop 3664; }
./build-serve.sh start base-b0 3664 && { echo "== audit base-b0"; node audit-geom.cjs base/src 3664 admin-cred firefox /admin/audit 8; ./build-serve.sh stop 3664; }
./run-public.sh fix-f2 3662 p2 "/,/players,/clubs,/seasons/2019,/draft"
echo AFTER2-DONE
