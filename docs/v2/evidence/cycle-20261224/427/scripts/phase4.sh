#!/usr/bin/env bash
# Stream G (c24, ISSUE-427) phase 4: on the DEV-shaped copy, the original writer in the stale state run ONCE to
# completion (diagnostic cap 60 min, own disposable copy), next to the fix; plus readable plans for that copy.
# One backend, one core (host has 24): not a heavy-list job, run outside the semaphore.
set -uo pipefail
. /mnt/ssd/afldb-cycle-20261224/G/env.sh
echo "== phase4 start $(date -u +%FT%TZ)"
PTAG=dev TPL=afldb_v2_g427dev_test bash $G/plans.sh
D=afldb_v2_g427long_test; M=$G/measure/devlong; mkdir -p $M
for v in M O; do
  IR drop-db $D --acknowledge-destroy $D > /dev/null 2>&1
  IR create-db $D --template afldb_v2_g427dev_test > /dev/null 2>&1
  s=$(date +%s)
  IR run $D -- node $G/measure.mjs --old $G/sql/O.sql --new $G/sql/M.sql --reps 1 --states stale --variants $v \
    --equivalence no --diag-timeout 3600s --out $M/run-$v.json 2>&1 | grep -E "^stale 0 "
  echo "long $v $(( $(date +%s) - s ))s"
done
IR drop-db $D --acknowledge-destroy $D > /dev/null 2>&1
echo "== phase4 done $(date -u +%FT%TZ)"
