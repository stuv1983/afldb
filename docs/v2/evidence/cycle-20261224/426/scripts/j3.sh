# j3.sh = j.sh with the q122 databases renamed (…2_test): the first q122 run left an unmarked afldb_v2_j426qup_test (a create-db interrupted at 20:46Z).
# Stream J (ISSUE-426) validation on Linux, Node 22. Logs to $E/<phase>.txt, detail in $E/logs, reports in $E/reports.
#   bash j.sh co <sha>                    detach $J/src at the pushed main-branch head (status must stay clean)
#   bash j.sh checks <tag> <dir>          typecheck, lint:gate, full DB-free suite in $J/<dir>
#   bash j.sh pf <tag> <dir> <base> <files...>   focused integration (per-file DBs) on a fresh copy of <base>
#   bash j.sh base122                     afldb_v2_j426b122_test = base + migration 122 (runner, from $J/src122)
#   bash j.sh q122                        migration 122 qualification on disposable copies (q122.mjs, pgenv.mjs)
source /mnt/ssd/afldb-cycle-20261224/J/scripts/env.sh
phase=$1; tag=${2:-r1}
S=$J/scripts
hdr() { echo "== $phase $tag $(date -u +%FT%TZ) dir ${1:-src} head $(git -C $J/${1:-src} rev-parse HEAD) node $(node -v) status $(git -C $J/${1:-src} status --porcelain | wc -l)" >> $E/$phase.txt; }
irin() { local d=$1 db=$2; shift 2; (cd $J/$d && node --import tsx tools/v2/isolated-pg.ts run "$db" -- "$@"); }
case "$phase" in
co)
  cd $J/src && git fetch -q origin claude/c24-426 claude/c24-426-schema && git -c advice.detachedHead=false checkout -q "${2:?sha}"
  echo "co head $(git rev-parse HEAD) status $(git status --porcelain | wc -l) $(date -u +%FT%TZ)" >> $E/co.txt
  ;;
checks)
  D=${3:?dir}; hdr $D; cd $J/$D
  step checks.txt typecheck-$tag H typecheck-$tag npx tsc --noEmit -p tsconfig.json
  step checks.txt lintgate-$tag H lintgate-$tag npm run lint:gate
  tail -3 $E/logs/lintgate-$tag.log >> $E/checks.txt
  step checks.txt unit-$tag H unit-$tag node node_modules/vitest/vitest.mjs run --exclude "tests/integration/**" \
    --reporter=default --reporter=json --outputFile=$E/reports/unit-$tag.json
  sed "s/\x1b\[[0-9;]*m//g" $E/logs/unit-$tag.log | grep -E "Test Files|Tests |FAIL|×" | head -40 >> $E/checks.txt
  ;;
pf)
  D=${3:?dir}; B=${4:?base}; shift 4; hdr $D; cd $J/$D
  C=afldb_v2_j426pf${tag}_test
  step pf.txt pf-copy-$tag IR create-db $C --template $B
  step pf.txt pf-run-$tag H pf-$tag node --import tsx tools/v2/isolated-pg.ts run $C -- env AFLDB_TEST_PER_FILE_DB=all \
    AFLDB_TEST_PER_FILE_ADMIN_USER=afldb_v2_super AFLDB_TEST_PER_FILE_ADMIN_PASSWORD_FILE=$AFLDB_V2_PG_ROOT/secrets/superuser.pw \
    AFLDB_DRAFTGURU_BRIDGE=$J/bridge/child.json \
    node node_modules/vitest/vitest.mjs run "$@" --reporter=default --reporter=json --outputFile=$E/reports/integration-$tag.json
  sed "s/\x1b\[[0-9;]*m//g" $E/logs/pf-run-$tag.log | grep -E "Test Files|Tests |FAIL|×" | head -40 >> $E/pf.txt
  step pf.txt pf-drop-$tag IR drop-db $C --acknowledge-destroy $C
  ;;
base122)
  hdr src122; cd $J/src122
  if [ "$tag" = defs ]; then  # re-read the definitions only (the database exists and is at 122)
    step base122.txt b122-defs-reread irin src122 afldb_v2_j426b122_test node $S/q122.mjs defs
    cat $E/logs/b122-defs-reread.log >> $E/base122.txt
    echo "== base122 defs done $(date -u +%FT%TZ)" >> $E/base122.txt; exit 0
  fi
  step base122.txt b122-create IR create-db afldb_v2_j426b122_test --template afldb_v2_j426base_test
  step base122.txt b122-defs-before irin src122 afldb_v2_j426b122_test node $S/q122.mjs defs
  cat $E/logs/b122-defs-before.log >> $E/base122.txt
  step base122.txt b122-migrate irin src122 afldb_v2_j426b122_test node --import tsx tools/db/migrate.ts --target test
  tail -6 $E/logs/b122-migrate.log >> $E/base122.txt
  step base122.txt b122-defs-after irin src122 afldb_v2_j426b122_test node $S/q122.mjs defs
  cat $E/logs/b122-defs-after.log >> $E/base122.txt
  ;;
q122)
  hdr src122; cd $J/src122
  O=q122.txt; M=$J/src122/src/db/migrations/122_data_issue_adjudications_internal_dob.sql
  for d in up pre scratch; do IR drop-db afldb_v2_j426q${d}2_test --acknowledge-destroy afldb_v2_j426q${d}2_test >> $E/logs/q122-drops.log 2>&1 || true; done
  # A. the upgrade path on a copy of the seeded base at 120
  step $O qa-create IR create-db afldb_v2_j426qup2_test --template afldb_v2_j426base_test
  step $O qa-admin irin src122 afldb_v2_j426qup2_test node $S/q122.mjs seed-admin
  step $O qa-probe120 irin src122 afldb_v2_j426qup2_test node $S/q122.mjs probe120; cat $E/logs/qa-probe120.log >> $E/$O
  step $O qa-rollback-at-120 irin src122 afldb_v2_j426qup2_test node $S/q122.mjs rollback ok; cat $E/logs/qa-rollback-at-120.log >> $E/$O
  step $O qa-migrate irin src122 afldb_v2_j426qup2_test node --import tsx tools/db/migrate.ts --target test; tail -6 $E/logs/qa-migrate.log >> $E/$O
  step $O qa-migrate-again irin src122 afldb_v2_j426qup2_test node --import tsx tools/db/migrate.ts --target test; tail -3 $E/logs/qa-migrate-again.log >> $E/$O
  step $O qa-defs irin src122 afldb_v2_j426qup2_test node $S/q122.mjs defs; cat $E/logs/qa-defs.log >> $E/$O
  step $O qa-rollback-empty irin src122 afldb_v2_j426qup2_test node $S/q122.mjs rollback ok; cat $E/logs/qa-rollback-empty.log >> $E/$O
  step $O qa-probe122 irin src122 afldb_v2_j426qup2_test node $S/q122.mjs probe122; cat $E/logs/qa-probe122.log >> $E/$O
  step $O qa-rollback-with-rows irin src122 afldb_v2_j426qup2_test node $S/q122.mjs rollback fail; cat $E/logs/qa-rollback-with-rows.log >> $E/$O
  step $O qa-count irin src122 afldb_v2_j426qup2_test node $S/q122.mjs count; cat $E/logs/qa-count.log >> $E/$O
  # B. the precondition fails closed on a hand-altered 120 ledger (and leaves it unchanged)
  step $O qb-create IR create-db afldb_v2_j426qpre2_test --template afldb_v2_j426base_test
  step $O qb-precond irin src122 afldb_v2_j426qpre2_test node $S/q122.mjs precond $M; cat $E/logs/qb-precond.log >> $E/$O
  # C. from scratch: every migration 001..122 (no 121 on this branch) on an empty database, then privileges
  step $O qc-create IR create-db afldb_v2_j426qscratch2_test
  step $O qc-migrate H q122-scratch bash -c "cd $J/src122 && node --import tsx tools/v2/isolated-pg.ts run afldb_v2_j426qscratch2_test -- node --import tsx tools/db/migrate.ts --target test"
  tail -4 $E/logs/qc-migrate.log >> $E/$O
  step $O qc-privileges irin src122 afldb_v2_j426qscratch2_test node --import tsx tools/db/privileges.ts --target test; tail -3 $E/logs/qc-privileges.log >> $E/$O
  step $O qc-admin irin src122 afldb_v2_j426qscratch2_test node $S/q122.mjs seed-admin
  step $O qc-defs irin src122 afldb_v2_j426qscratch2_test node $S/q122.mjs defs; cat $E/logs/qc-defs.log >> $E/$O
  # D. data-only reinstatement (what the promotion does with this table) of a ledger holding internal rows:
  #    into a 122 database (scratch, empty ledger) it restores; into a 120 database (the precondition copy) it refuses.
  mkdir -p $J/q122; chmod 700 $J/q122
  step $O qd-dump irin src122 afldb_v2_j426qup2_test node $S/pgenv.mjs pg_dump -Fc --data-only -t public.data_issue_adjudications -f $J/q122/ledger.dump
  step $O qd-restore-122 irin src122 afldb_v2_j426qscratch2_test node $S/pgenv.mjs pg_restore --data-only --single-transaction --exit-on-error $J/q122/ledger.dump
  step $O qd-count-122 irin src122 afldb_v2_j426qscratch2_test node $S/q122.mjs count; cat $E/logs/qd-count-122.log >> $E/$O
  step $O qd-admin-120 irin src122 afldb_v2_j426qpre2_test node $S/q122.mjs seed-admin
  step $O qd-restore-120 irin src122 afldb_v2_j426qpre2_test node $S/pgenv.mjs pg_restore --data-only --single-transaction --exit-on-error $J/q122/ledger.dump
  grep -E "ERROR|error" $E/logs/qd-restore-120.log | head -3 >> $E/$O
  step $O qd-count-120 irin src122 afldb_v2_j426qpre2_test node $S/q122.mjs count; cat $E/logs/qd-count-120.log >> $E/$O
  rm -f $J/q122/ledger.dump
  for d in up pre scratch; do step $O qz-drop-$d IR drop-db afldb_v2_j426q${d}2_test --acknowledge-destroy afldb_v2_j426q${d}2_test; done
  ;;
*) echo "unknown phase"; exit 2 ;;
esac
echo "== $phase $tag done $(date -u +%FT%TZ)" >> $E/$phase.txt
