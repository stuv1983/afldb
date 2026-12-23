# Stream P: ISSUE-421 end-to-end on the isolated cluster (port 55710). Every database is afldb_v2_p421*_test.
#   bash e2e.sh live      live copy of the base; acceptances + a reopen via the real mutation functions; real imports
#   bash e2e.sh rebuild   a second, complete, real rebuild (rebuild-test.ts --target isolated, its default DraftGuru)
#   bash e2e.sh promote   dumps, the real promotion plan (--plan, dev names), truncate + reinstate + resync on a
#                         candidate copy of the rebuild, privileges, players override replay, the ISSUE-421 replay
#   bash e2e.sh changed   changed source evidence on a pre-replay candidate copy: re-evaluated, not auto-accepted
# Logs to $E/e2e.txt; JSON under $E/e2e/.
source /mnt/ssd/afldb-cycle-20261223/P/scripts/env.sh
cd $P/src
S=$P/scripts
D=$P/e2e
mkdir -p $D $E/e2e
O=$E/e2e.txt
LIVE=afldb_v2_p421live_test RB=afldb_v2_rb_p421b_test CAND=afldb_v2_p421cand_test PRE=afldb_v2_p421pre_test CHG=afldb_v2_p421chg_test
LABEL=$(node --import tsx -e "import('./tools/db/rebuild-test.ts').then((m) => console.log(m.afltablesClubListPin().label))")
TSXR="node --conditions=react-server --import tsx"
state() { IR run $1 -- node --import tsx $S/e2e-state.mts > $E/e2e/state-$2.json; }
withpg() { local db=$1; shift; IR run $db -- bash -c "eval \"\$(node $S/pgenv.cjs)\"; $*"; }
replay() { IR run $1 -- node --import tsx tools/migration/replay_data_issue_adjudications.ts ${2:+$2} --expect-database $1 --json $E/e2e/replay-$3.json; }
# review RP MED-2/MED-3: the checker's new gates, read-only, on one database
gates() { IR run $1 -- node --import tsx $S/e2e-gates.mts > $E/e2e/gates-$2.json; }
overrides() { IR run $1 -- $AFLDB_PYTHON -c "import os, sys; sys.path.insert(0, 'tools/migration'); import common, psycopg
c = psycopg.connect(os.environ['AFLDB_IMPORT_DATABASE_URL']); common.replay_admin_overrides(c, 'players'); c.commit(); c.close(); print('players overrides replayed')"; }
phase=$1
echo "== e2e $phase start $(date -u +%FT%TZ) head $(git rev-parse HEAD) node $(node -v) status $(git status --porcelain | wc -l) club-list label $LABEL" >> $O
case "$phase" in
live)
  IR drop-db $LIVE --acknowledge-destroy $LIVE >> $O 2>&1 || true
  # The UNBRIDGED real rebuild (rebuild-test.ts default: no --draftguru-bridge), which carries the DraftGuru matching
  # backlog the writers file (the bridged base links every backlog person, so it has no backlog discrepancy to accept).
  step e2e.txt live-copy IR create-db $LIVE --template afldb_v2_rb_p421_test
  step e2e.txt live-state0 state $LIVE live0
  step e2e.txt live-accept IR run $LIVE -- $TSXR $S/e2e-accept.mts
  tail -1 $E/logs/live-accept.log > $E/e2e/accept.json
  step e2e.txt live-state1 state $LIVE live1
  # acceptance followed by import: the real DraftGuru import and the real birth-date stage, unchanged inputs
  step e2e.txt live-import-dg H live-dg node --import tsx tools/v2/isolated-pg.ts run $LIVE -- $AFLDB_PYTHON tools/rebuild/draftguru/import_draftguru.py --label annual-html-20260826
  step e2e.txt live-import-dob H live-dob node --import tsx tools/v2/isolated-pg.ts run $LIVE -- $AFLDB_PYTHON tools/migration/enrich_birth_dates_afltables.py --label $LABEL
  step e2e.txt live-state2 state $LIVE live2
  step e2e.txt live-replay-dry replay $LIVE "" live-dry
  tail -1 $E/logs/live-replay-dry.log >> $O
  step e2e.txt live-gates gates $LIVE live
  cat $E/e2e/gates-live.json >> $O
  ;;
rebuild)
  IR drop-db $RB --acknowledge-destroy $RB >> $O 2>&1 || true
  step e2e.txt rb-create IR create-db $RB
  step e2e.txt rb-run H rebuild2 node --import tsx tools/v2/isolated-pg.ts run $RB -- node node_modules/tsx/dist/cli.mjs tools/db/rebuild-test.ts --target isolated --acknowledge-destroy $RB
  tail -5 $E/logs/rb-run.log >> $O
  step e2e.txt rb-state state $RB rebuilt
  ;;
promote)
  rm -rf $D/plan; mkdir -p $D/plan
  step e2e.txt dump-live withpg $LIVE "$AFLDB_V2_PG_BIN/pg_dump -Fc -f $D/live.dump"
  step e2e.txt dump-rebuilt withpg $RB "$AFLDB_V2_PG_BIN/pg_dump -Fc -f $D/rebuilt.dump"
  sha256sum $D/live.dump $D/rebuilt.dump >> $O
  step e2e.txt plan node --import tsx tools/db/promotion-check.ts --plan --environment dev --database afldb_dev_candidate_p421 \
    --old-database afldb_dev --pre-cutover-dump $D/live.dump --rebuilt-dump $D/rebuilt.dump --plan-dir $D/plan
  grep -n "data_issue_adjudications" $D/plan/promotion-reinstate.sh >> $O
  # the candidate: the rebuilt database (a template copy is byte-for-byte the rebuilt dump's content)
  IR drop-db $CAND --acknowledge-destroy $CAND >> $O 2>&1 || true
  step e2e.txt cand-create IR create-db $CAND --template $RB
  # 1. the plan's truncate, 2. its DIRECT per-table reinstatement lines (staged 2b-2e lineage tables are outside
  # this E2E: they need --phase restored's remap file, which cannot address isolated database names), 3. resync.
  awk '/^# 2\. Reinstate/{f=1} /^# 2b\./{f=0} f && /^pg_restore/{l=$0; getline n; print l " " n}' $D/plan/promotion-reinstate.sh \
    | sed 's/\\ *//; s/--dbname="\$CANDIDATE_DSN"/--dbname="$PGDATABASE"/' > $D/direct-restore.sh
  wc -l < $D/direct-restore.sh >> $O
  step e2e.txt cand-truncate withpg $CAND "psql -X -v ON_ERROR_STOP=1 -f $D/plan/promotion-truncate.sql"
  step e2e.txt cand-reinstate withpg $CAND "set -e; PATH=$AFLDB_V2_PG_BIN:\$PATH; source $D/direct-restore.sh"
  step e2e.txt cand-resync withpg $CAND "psql -X -v ON_ERROR_STOP=1 -f $D/plan/promotion-resync-identity.sql"
  step e2e.txt cand-privileges IR run $CAND -- node --import tsx tools/db/privileges.ts --target dev
  step e2e.txt cand-overrides overrides $CAND
  step e2e.txt cand-state0 state $CAND cand0
  IR drop-db $PRE --acknowledge-destroy $PRE >> $O 2>&1 || true
  step e2e.txt pre-copy IR create-db $PRE --template $CAND
  step e2e.txt cand-gates-before gates $CAND cand-before
  cat $E/e2e/gates-cand-before.json >> $O
  # review RP LOW-5: a replay pointed at the wrong database refuses before reading anything
  IR run $CAND -- node --import tsx tools/migration/replay_data_issue_adjudications.ts --apply --expect-database afldb_prod > $E/logs/cand-replay-wrongdb.log 2>&1
  echo "cand-replay-wrongdb rc=$? (must be non-zero)" >> $O
  tail -2 $E/logs/cand-replay-wrongdb.log >> $O
  step e2e.txt cand-replay-dry replay $CAND "" cand-dry
  tail -1 $E/logs/cand-replay-dry.log >> $O
  step e2e.txt cand-replay replay $CAND --apply cand-apply
  tail -1 $E/logs/cand-replay.log >> $O
  step e2e.txt cand-gates-after gates $CAND cand-after
  cat $E/e2e/gates-cand-after.json >> $O
  step e2e.txt cand-state1 state $CAND cand1
  step e2e.txt cand-replay2 replay $CAND --apply cand-apply2
  tail -1 $E/logs/cand-replay2.log >> $O
  step e2e.txt cand-state2 state $CAND cand2
  # unchanged imports after the promotion: the acceptances stand, nothing is refiled or duplicated
  step e2e.txt cand-import-dg H cand-dg node --import tsx tools/v2/isolated-pg.ts run $CAND -- $AFLDB_PYTHON tools/rebuild/draftguru/import_draftguru.py --label annual-html-20260826
  step e2e.txt cand-import-dob H cand-dob node --import tsx tools/v2/isolated-pg.ts run $CAND -- $AFLDB_PYTHON tools/migration/enrich_birth_dates_afltables.py --label $LABEL
  step e2e.txt cand-state3 state $CAND cand3
  step e2e.txt cand-replay3 replay $CAND --apply cand-apply3
  tail -1 $E/logs/cand-replay3.log >> $O
  ;;
changed)
  IR drop-db $CHG --acknowledge-destroy $CHG >> $O 2>&1 || true
  step e2e.txt chg-copy IR create-db $CHG --template $PRE
  # The source moves on between the acceptance and the rebuild: the first accepted backlog person now reports one more
  # game (the real writer refreshes the open issue), and the first accepted birth-date assertion now asserts another
  # date (as the club list would). Applied with the owner role, as the rebuilt import would have left them.
  step e2e.txt chg-mutate IR run $CHG -- node --import tsx $S/e2e-change.mts
  tail -1 $E/logs/chg-mutate.log >> $O
  step e2e.txt chg-replay replay $CHG --apply chg-apply
  tail -3 $E/logs/chg-replay.log >> $O
  step e2e.txt chg-state state $CHG chg
  step e2e.txt chg-gates gates $CHG chg
  cat $E/e2e/gates-chg.json >> $O
  ;;
*) echo "unknown phase"; exit 2 ;;
esac
echo "== e2e $phase done $(date -u +%FT%TZ)" >> $O
