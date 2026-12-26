# Rebuild and promotion survival at the fixed head (adapts cycle-20261223/421/scripts/e2e.sh). A "live" copy with real decisions, one of them on a stored date corrected in the
# data editor; a second complete rebuild; the real promotion plan; reinstatement (once killed in the middle); privileges; override replay; decision replay; real re-imports.
#   d-e2e.sh live | rebuild | promote
source "$(dirname "$0")/d-env.sh"; S=$W/scripts; D=$W/e2e; mkdir -p $D; O=$W/e2e.txt; T421=docs/v2/evidence/cycle-20261223/421/scripts
LIVE=afldb_v2_c1226dlive_test RB2=afldb_v2_rb_c1226db_test CAND=afldb_v2_c1226dcand_test BASE=afldb_v2_rb_c1226d_test
for f in e2e-accept.mts e2e-state.mts e2e-gates.mts pgenv.cjs; do sed "s#/mnt/ssd/afldb-cycle-20261223/P/src#$W/src#; s/p421/c1226d/g; s/P421/C1226D/g" $T421/$f > $S/$f; done
CL=$(node --import tsx -e "import('./tools/db/rebuild-test.ts').then((m) => console.log(m.afltablesClubListPin().label))")
say() { echo "$*" | tee -a $O; }
s() { local n=$1; shift; step e2e-$n "$@"; local rc=$?; say "$n rc=$rc"; return $rc; }
state() { IR run $1 -- node --import tsx $S/e2e-state.mts | tail -1 > $D/state-$2.json; node -e 'const s=JSON.parse(require("fs").readFileSync(process.argv[1]));const v=Object.entries(s.state).map(([k,x])=>{const r=Array.isArray(x)?x:x.rows;return (Array.isArray(x)?"backlog ":"dob     ")+r.map(y=>y.open?"open":(y.reopened?"accepted+reopened":"accepted")+(y.replayed?"(replayed)":"")).join(",")+(Array.isArray(x)?"":" disputed="+x.disputed)});const c=s.counts;console.log(process.argv[2],JSON.stringify({ledger:c.ledger,ledgerMd5:c.ledgerMd5.slice(0,8),accepted:c.acceptedRows,open:c.dataIssuesOpen,duplicateKeys:c.duplicateOpenKeys,duplicateDob:c.duplicateOpenDob,disputed:c.playersDisputed,edits:c.dataEdits,activity:c.authAuditLog}));v.forEach(x=>console.log("   "+x))' $D/state-$2.json $2 | tee -a $O; }
withpg() { local db=$1; shift; IR run $db -- bash -c "eval \"\$(node $S/pgenv.cjs)\"; $*"; }
imports() { s $2-dg node --import tsx tools/v2/isolated-pg.ts run $1 -- $AFLDB_PYTHON tools/rebuild/draftguru/import_draftguru.py --label annual-html-20260826; grep -h 'backlog issues' $L/e2e-$2-dg.log | tee -a $O
  s $2-dob node --import tsx tools/v2/isolated-pg.ts run $1 -- $AFLDB_PYTHON tools/migration/enrich_birth_dates_afltables.py --label $CL; grep -h ' filed ' $L/e2e-$2-dob.log | tee -a $O; }
replay() { s $2 IR run $1 -- node --import tsx tools/migration/replay_data_issue_adjudications.ts $3 --expect-database ${4:-$1}; tail -1 $L/e2e-$2.log | cut -c1-300 | tee -a $O; }
say "== e2e $1 $(date -u +%FT%TZ) head $(git rev-parse HEAD)"
case "$1" in
live) s live-copy IR create-db $LIVE --template $BASE; s live-moved IR run $LIVE -- node --conditions=react-server --import tsx $S/d-moved.mts $CL; tail -1 $L/e2e-live-moved.log | tee -a $O
  s live-accept IR run $LIVE -- node --conditions=react-server --import tsx $S/e2e-accept.mts; state $LIVE live; imports $LIVE live-reimport; state $LIVE live-reimported ;;
rebuild) s rb2-create IR create-db $RB2; s rb2-run H rebuild2 node --import tsx tools/v2/isolated-pg.ts run $RB2 -- node node_modules/tsx/dist/cli.mjs tools/db/rebuild-test.ts --target isolated --acknowledge-destroy $RB2; grep -h 'VALIDATION' $L/e2e-rb2-run.log | tail -1 | tee -a $O ;;
promote) mkdir -p $D/plan
  s dump-live withpg $LIVE "$AFLDB_V2_PG_BIN/pg_dump -Fc -f $D/live.dump"; s dump-rebuilt withpg $RB2 "$AFLDB_V2_PG_BIN/pg_dump -Fc -f $D/rebuilt.dump"
  s plan node --import tsx tools/db/promotion-check.ts --plan --environment dev --database afldb_dev_candidate_c1226d --old-database afldb_dev --pre-cutover-dump $D/live.dump --rebuilt-dump $D/rebuilt.dump --plan-dir $D/plan
  s cand-create IR create-db $CAND --template $RB2
  awk '/^# 2\. Reinstate/{f=1} /^# 2b\./{f=0} f && /^pg_restore/{l=$0; getline n; print l " " n}' $D/plan/promotion-reinstate.sh | sed 's/\\ *//; s/--dbname="\$CANDIDATE_DSN"/--dbname="$PGDATABASE"/' > $D/direct-restore.sh; say "direct reinstatement lines $(wc -l < $D/direct-restore.sh)"
  grep data_issue_adjudications $D/direct-restore.sh > $D/ledger-restore.sh; say "ledger lines $(wc -l < $D/ledger-restore.sh)"
  s cand-truncate withpg $CAND "psql -X -v ON_ERROR_STOP=1 -f $D/plan/promotion-truncate.sql"
  cat > $D/interrupt.sh <<'X'
export PATH=$AFLDB_V2_PG_BIN:$PATH; n() { psql -X -At -c 'SELECT count(*) FROM data_issue_adjudications'; }
L1=$(sed -n 's/^pg_restore/exec pg_restore/p' "$1"); echo "ledger rows before $(n)"
grep -v data_issue_adjudications "$2" | grep auth_users > "$2.users"; . "$2.users"
psql -X -q -c 'BEGIN' -c 'LOCK TABLE data_issue_adjudications IN SHARE MODE' -c 'SELECT pg_sleep(6)' -c 'COMMIT' > /dev/null & H=$!; sleep 1; ( eval "$L1" ) & P=$!; sleep 2
echo "waiting sessions $(psql -X -At -c "SELECT count(*) FROM pg_stat_activity WHERE wait_event_type='Lock' AND query ILIKE '%data_issue_adjudications%' AND datname=current_database()")"
kill -9 $P; wait $P; echo "INJECT pg_restore killed, status $?"; wait $H; sleep 1; echo "ledger rows after the kill $(n)"
X
  s cand-interrupt withpg $CAND "bash $D/interrupt.sh $D/ledger-restore.sh $D/direct-restore.sh"; cat $L/e2e-cand-interrupt.log | tee -a $O
  grep -vxFf $D/direct-restore.sh.users $D/direct-restore.sh > $D/rest.sh; s cand-reinstate withpg $CAND "set -e; PATH=$AFLDB_V2_PG_BIN:\$PATH; source $D/rest.sh"
  withpg $CAND "PATH=$AFLDB_V2_PG_BIN:\$PATH; source $D/ledger-restore.sh" > $L/e2e-ledger-twice.log 2>&1; say "ledger reinstated a second time rc=$? (must fail) $(grep -o 'duplicate key.*' $L/e2e-ledger-twice.log | head -1)"
  s cand-resync withpg $CAND "psql -X -v ON_ERROR_STOP=1 -f $D/plan/promotion-resync-identity.sql"; s cand-privileges IR run $CAND -- node --import tsx tools/db/privileges.ts --target dev
  s cand-overrides IR run $CAND -- $AFLDB_PYTHON -c "import os, sys; sys.path.insert(0, 'tools/migration'); import common, psycopg
c = psycopg.connect(os.environ['AFLDB_IMPORT_DATABASE_URL']); common.replay_admin_overrides(c, 'players'); c.commit(); c.close(); print('players overrides replayed')"
  state $CAND cand-before-replay; replay $CAND replay-wrong-database --apply afldb_prod; replay $CAND replay-dry ""; replay $CAND replay-apply --apply; state $CAND cand-replayed; replay $CAND replay-again --apply; state $CAND cand-replayed-twice
  imports $CAND cand-reimport; state $CAND cand-reimported; replay $CAND replay-after-import --apply ;;
esac
say "== e2e $1 done $(date -u +%FT%TZ)"
