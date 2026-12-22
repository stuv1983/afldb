#!/usr/bin/env bash
# Stream X: the ISSUE-411 focused DB-free suites at the checkout head, log + rc
source /mnt/ssd/afldb-cycle-20261223/X/env.sh
cd $W/src
L=$W/ev/focused-run.log
{ echo "rev $(git rev-parse HEAD) node $(node -v) host $(hostname) start $(date -Is)"
  echo "cmd: npx vitest run tests/public-fixtures.test.ts tests/site-design.test.ts tests/site-design-parity.test.ts"
  npx vitest run tests/public-fixtures.test.ts tests/site-design.test.ts tests/site-design-parity.test.ts 2>&1
  echo "focused rc=$? end $(date -Is)"; } > $L 2>&1
tail -12 $L
