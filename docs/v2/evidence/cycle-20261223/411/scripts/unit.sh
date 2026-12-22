#!/usr/bin/env bash
# Stream X: full DB-free suite at the checkout head (heavy.sh slot), log + rc
source /mnt/ssd/afldb-cycle-20261223/X/env.sh
cd $W/src
echo "rev $(git rev-parse HEAD) node $(node -v) host $(hostname) start $(date -Is)"
/mnt/ssd/afldb-cycle-20261223/heavy.sh X:unit -- npm run test:unit > $W/ev/unit.log 2>&1
rc=$?
echo "unit rc=$rc end $(date -Is)"
tail -8 $W/ev/unit.log
