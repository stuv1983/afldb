#!/bin/bash
# Stage 5: install the batched prune script and the re-pinned wrapper into the trial ops dir, reseed, rerun 3b and 4.
set -u
. "$(dirname "$0")/env.sh"
install -m 644 $R/tools/maintenance/prune-not-found.sh $OPS/prune-not-found.sh
install -m 644 $R/deploy/afldb-isr-prune.sh $R/deploy/afldb-disk-status.sh $R/deploy/afldb-disk-check.sh $OPS/
sha256sum $OPS/*.sh
bash $W/stage2.sh
bash $W/stage3b.sh
bash $W/stage4.sh
