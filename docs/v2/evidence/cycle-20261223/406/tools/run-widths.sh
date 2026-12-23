#!/usr/bin/env bash
# Stream O: ISSUE-406 residual, public Classic Tab walks at the widths never probed (320, 430, 720, 1024), base build on 3663.
set -u
O=/mnt/ssd/afldb-cycle-20261223/O
export PATH=$HOME/.nvm/versions/node/v22.23.2/bin:$PATH PLAYWRIGHT_BROWSERS_PATH=$O/pw-browsers
for e in chromium firefox; do
  timeout 3000 node $O/o-val-probe.cjs $O/base/src $O/probe.env 3663 $O/results/w4-public-$e.json w4-public-$e --engine $e --widths 320,430,720,1024 --steps 30 --mode tab --par 3 2>&1 | tail -1
done
echo WIDTHS-DONE
