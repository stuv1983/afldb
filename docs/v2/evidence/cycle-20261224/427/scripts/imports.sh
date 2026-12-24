#!/usr/bin/env bash
# Stream G (c24, ISSUE-427): full-importer A/B. For each variant (O = original SQL from the base checkout src-base,
# M = the fix in src) and rep: copy the bridged base, run the test's unbridged import (the hazard state), the same
# import again (idempotency), then the bridged import (restore). Fingerprint after each step (host only).
# Diagnostic cap: PGOPTIONS statement_timeout (session-level, own disposable DB) so a quadratic plan cannot hang the run.
set -uo pipefail
. /mnt/ssd/afldb-cycle-20261224/G/env.sh
REPS=${REPS:-3}
CAP=${CAP:-1800000}
ITAG=${ITAG:-base}
R=$G/imports/$ITAG; mkdir -p $R; chmod 700 $G/imports $R
B=${B:-afldb_v2_g427base_test}
echo "== imports start $(date -u +%FT%TZ) reps $REPS cap ${CAP}ms"
echo "src ${MCO:-$G/src} $(git -C ${MCO:-$G/src} rev-parse HEAD) src-base $(git -C $G/src-base rev-parse HEAD)"
grep -c "accepted AS MATERIALIZED" ${MCO:-$G/src}/tools/rebuild/draftguru/backlog_issues.sql $G/src-base/tools/rebuild/draftguru/backlog_issues.sql
for rep in $(seq 1 $REPS); do
  for v in $( [ $((rep % 2)) = 1 ] && echo "O M" || echo "M O" ); do
    [ $v = O ] && CO=$G/src-base || CO=${MCO:-$G/src}
    D=afldb_v2_g427i${ITAG}${v,,}${rep}_test
    IR drop-db $D --acknowledge-destroy $D > /dev/null 2>&1
    IR create-db $D --template $B > $R/create-$v$rep.log 2>&1 || { echo "create $D failed"; continue; }
    # A copy restored with --no-privileges (the DEV-shaped one) needs the repository's grants for the import role.
    if [ "${PRIV:-no}" = yes ]; then
      IR run $D -- node node_modules/tsx/dist/cli.mjs tools/db/privileges.ts --target test > $R/priv-$v$rep.log 2>&1
      echo "privileges $D rc=$?"
    fi
    for step in unbridged repeat bridged; do
      extra=""; [ $step = bridged ] && extra="--bridge $G/bridge/child.json"
      s=$(date +%s.%N)
      IR run $D -- env PGOPTIONS="-c statement_timeout=$CAP" bash -c "cd $CO && $AFLDB_PYTHON tools/rebuild/draftguru/import_draftguru.py --quiet $extra" \
        > $R/import-$v$rep-$step.log 2>&1
      rc=$?
      e=$(date +%s.%N)
      IR run $D -- node $G/fingerprint.mjs --out $R/fp-$v$rep-$step.json > $R/fp-$v$rep-$step.log 2>&1
      fprc=$?
      echo "RUN variant=$v rep=$rep step=$step rc=$rc wall_s=$(echo "$e - $s" | bc) fp_rc=$fprc"
    done
    IR drop-db $D --acknowledge-destroy $D > /dev/null 2>&1
  done
done
echo "== imports done $(date -u +%FT%TZ)"
