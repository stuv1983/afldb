#!/usr/bin/env bash
# Stream G (c24, ISSUE-427): writer A/B, every measurement on its OWN fresh copy of the template (identical physical
# state: rolled-back runs leave aborted row versions that VACUUM cannot give back, and that alone flips the original
# plan; see flip.json). Per copy: pass 1 = first execution on that copy (shared buffers cold for it), pass 2 = second
# execution after VACUUM (warm). Cold: the cluster is restarted before pass 1 (OS page cache cannot be dropped, no sudo).
# Variant order alternates per rep. Equivalence (O vs M outcome, plain writer) once per state on its own copy.
set -uo pipefail
. /mnt/ssd/afldb-cycle-20261224/G/env.sh
M=$G/measure; mkdir -p $M
TPL=${TPL:-afldb_v2_g427base_test}
MTAG=${MTAG:-base}
REPS=${REPS:-7}
STATES=${STATES:-stale,stale_acc,rerun,forced,committed,scale4}
DB=afldb_v2_g427m_${MTAG}_test
O="$M/$MTAG"; mkdir -p "$O"
fresh() { IR drop-db $DB --acknowledge-destroy $DB > /dev/null 2>&1; IR create-db $DB --template $TPL > /dev/null 2>&1; }
run() { IR run $DB -- node $G/measure.mjs --old $G/sql/O.sql --new $G/sql/M.sql "$@" 2>&1 | grep -v '^isolated-pg'; }
echo "== measure $MTAG start $(date -u +%FT%TZ) template $TPL reps $REPS states $STATES"
for state in ${STATES//,/ }; do
  fresh
  run --reps 0 --states $state --out "$O/eq-$state.json" | grep -E "equivalence"
  for rep in $(seq 0 $((REPS - 1))); do
    for v in $( [ $((rep % 2)) = 0 ] && echo "O M" || echo "M O" ); do
      fresh
      [ "${COLD:-no}" = yes ] && { IR stop > /dev/null 2>&1; IR start > /dev/null 2>&1; }
      run --reps 2 --states $state --variants $v --equivalence no --out "$O/run-$state-$v-$rep.json" | grep -E "^$state [01] "
    done
  done
done
IR drop-db $DB --acknowledge-destroy $DB > /dev/null 2>&1
echo "== measure $MTAG done $(date -u +%FT%TZ)"
