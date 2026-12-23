# Stream Q: migration 120 rehearsal on ISOLATED copies of the fresh afldb_dev backup (OWNER-INSTRUCTION section 2).
#   bash reh.sh verify            the ISSUE-336 procedure: restore-verify the backup (BACKUP-VERIFIED), migrate+privileges rehearsal
#   bash reh.sh reh               step-by-step on afldb_v2_q120reh_test: restore, fp/grants/census/gates at 119, migrate (the
#                                 same runner db:migrate uses), fp/grants/census/gates at 120, re-run, privileges, gates
#   bash reh.sh rollback          on the migrated reh copy: the surgical rollback SQL, then fp/grants equal to the 119 copy
#   bash reh.sh restore2          recovery by restore: the dump into afldb_v2_q120rec_test, fp equal to the 119 copy
# Logs: $E/reh.txt and $E/logs/*. Never touches afldb_dev (the cluster is 127.0.0.1:55810 only).
source /mnt/ssd/afldb-cycle-20261223b/Q/scripts/env.sh
cd $Q/co
B=$(cat $Q/evidence/backup-dir.txt)
DUMP=$(ls $B/afldb_dev-*.dump); SHA=$(sha256sum "$DUMP" | cut -d' ' -f1)
O=$E/reh.txt
RDB=afldb_v2_q120reh_test; CDB=afldb_v2_q120rec_test
strip() { sed 's/\x1b\[[0-9;]*m//g' | grep -viE 'postgres(ql)?://|password='; }
RUN() { local db=$1; shift; node --import tsx tools/v2/isolated-pg.ts run "$db" -- "$@" 2>&1 | strip | grep -v '^isolated-pg:'; return "${PIPESTATUS[0]}"; }
ISO() { local db=$1; shift; RUN "$db" env Q_ISO=1 bash $Q/scripts/devro.sh "$@"; }
GATES() { RUN "$1" node --import tsx $Q/scripts/gates.mts > $E/iso/gates-$1-$2.json; echo "gates $1 $2: $(cut -c1-600 $E/iso/gates-$1-$2.json)" >> $O; }
FPCMP() { node -e '
  const fs=require("fs"); const rd=(f)=>new Map(fs.readFileSync(f,"utf8").trim().split("\n").filter(l=>l.includes("|")).map(l=>{const p=l.split("|");return [p[0],p.slice(1).join("|")];}));
  const [a,b]=[rd(process.argv[1]),rd(process.argv[2])]; let same=0, diff=[];
  for (const k of new Set([...a.keys(),...b.keys()])) { if (a.get(k)===b.get(k)) same++; else diff.push(`${k}: ${a.get(k)??"ABSENT"} -> ${b.get(k)??"ABSENT"}`); }
  console.log(`fp-compare ${process.argv[3]}: ${same} equal, ${diff.length} different`); for (const d of diff) console.log("  DIFF "+d);' "$1" "$2" "$3" | tee -a $O; }
mkdir -p $E/iso
echo "== reh $1 $(date -u +%FT%TZ) co $(git rev-parse HEAD) node $(node -v) dump $(basename $DUMP) sha256 $SHA" >> $O
case "$1" in
verify)
  step reh.txt bk-verify H bk-verify bash $Q/kit/dev-backup-verify.sh verify "$B" "$Q/co"
  grep -E "BACKUP-VERIFIED|DIFF|same ledger|pg_restore exit|after migrate|applying|Nothing" $E/logs/bk-verify.log | head -20 >> $O
  ;;
reh)
  step reh.txt reh-create IR create-db $RDB
  cp $Q/kit/restore.mjs .q-restore.mjs; trap 'rm -f $Q/co/.q-restore.mjs' EXIT
  step reh.txt reh-restore H reh-restore node --import tsx tools/v2/isolated-pg.ts run $RDB -- node .q-restore.mjs "$DUMP" "$SHA"
  grep -E "exit=|stderrLines" $E/logs/reh-restore.log | strip >> $O
  rm -f .q-restore.mjs
  ISO $RDB ledger r119 > /dev/null; ISO $RDB census r119 > /dev/null; ISO $RDB grants r119 > /dev/null; ISO $RDB fp r119 >> $O; ISO $RDB admins r119 > /dev/null
  GATES $RDB r119
  FPCMP $E/dev/fp-pre.txt $E/iso/$RDB/fp-r119.txt "DEV-pre(06:58) vs restored-119"
  step reh.txt reh-migrate-status RUN $RDB node --import tsx tools/db/migrate.ts --target test --status
  tail -6 $E/logs/reh-migrate-status.log >> $O
  step reh.txt reh-migrate RUN $RDB node --import tsx tools/db/migrate.ts --target test
  cat $E/logs/reh-migrate.log | tail -8 >> $O
  ISO $RDB ledger m120 > /dev/null; ISO $RDB census m120 > /dev/null; ISO $RDB grants m120 > /dev/null; ISO $RDB fp m120 >> $O; ISO $RDB admins m120 > /dev/null
  GATES $RDB m120
  FPCMP $E/iso/$RDB/fp-r119.txt $E/iso/$RDB/fp-m120.txt "restored-119 vs migrated-120"
  step reh.txt reh-migrate-rerun RUN $RDB node --import tsx tools/db/migrate.ts --target test
  tail -3 $E/logs/reh-migrate-rerun.log >> $O
  # db:privileges after the migration (what docs/deployment.md pairs with a migration): does it change anything 120 set?
  step reh.txt reh-privileges RUN $RDB node --import tsx tools/db/privileges.ts --target test
  tail -3 $E/logs/reh-privileges.log >> $O
  ISO $RDB grants m120priv > /dev/null; ISO $RDB fp m120priv >> $O
  diff <(grep -v '^20' $E/iso/$RDB/grants-m120.txt) <(grep -v '^20' $E/iso/$RDB/grants-m120priv.txt) > $E/iso/grants-m120-vs-priv.diff; echo "grants m120 vs m120+privileges: diff lines $(wc -l < $E/iso/grants-m120-vs-priv.diff)" >> $O
  diff <(grep -v '^20' $E/iso/$RDB/grants-r119.txt) <(grep -v '^20' $E/iso/$RDB/grants-m120.txt) > $E/iso/grants-r119-vs-m120.diff; echo "grants r119 vs m120: diff lines $(wc -l < $E/iso/grants-r119-vs-m120.diff)" >> $O
  diff <(grep -v '^20' $E/iso/$RDB/admins-r119.txt) <(grep -v '^20' $E/iso/$RDB/admins-m120.txt) && echo "admins r119 == m120" >> $O || echo "admins DIFFER" >> $O
  GATES $RDB m120priv
  step reh.txt reh-replay-dry RUN $RDB node --import tsx tools/migration/replay_data_issue_adjudications.ts --expect-database $RDB
  tail -4 $E/logs/reh-replay-dry.log >> $O
  step reh.txt reh-replay-wrongdb RUN $RDB node --import tsx tools/migration/replay_data_issue_adjudications.ts --expect-database afldb_dev
  tail -2 $E/logs/reh-replay-wrongdb.log >> $O
  ;;
rollback)
  # The surgical rollback of migration 120 (its header: drop the table, which drops both triggers; then the two
  # functions), plus the registry row grant_app_read() added and the ledger row the runner added. One transaction.
  cat > $E/iso/rollback-120.sql <<'SQL'
BEGIN;
DROP TABLE public.data_issue_adjudications;
DROP FUNCTION public.refuse_data_issue_adjudication_mutation();
DROP FUNCTION public.check_data_issue_adjudication_reopen();
DELETE FROM afldb_meta.app_readable_tables WHERE name = 'data_issue_adjudications';
DELETE FROM afldb_meta.schema_migrations WHERE name = '120_data_issue_adjudications.sql';
COMMIT;
SQL
  step reh.txt rb-apply RUN $RDB bash -c 'eval "$(node -e "const u=new URL(process.env.AFLDB_OWNER_DATABASE_URL);const q=s=>\"\x27\"+s+\"\x27\";console.log(\"export PGHOST=\"+q(u.hostname)+\" PGPORT=\"+q(u.port)+\" PGUSER=\"+q(decodeURIComponent(u.username))+\" PGPASSWORD=\"+q(decodeURIComponent(u.password))+\" PGDATABASE=\"+q(u.pathname.slice(1)))")"; [[ "$PGDATABASE" == afldb_v2_q120reh_test ]] || exit 9; /usr/lib/postgresql/16/bin/psql -X -v ON_ERROR_STOP=1 -f '"$E/iso/rollback-120.sql"
  cat $E/logs/rb-apply.log >> $O
  ISO $RDB ledger rb > /dev/null; ISO $RDB grants rb > /dev/null; ISO $RDB fp rb >> $O
  FPCMP $E/iso/$RDB/fp-r119.txt $E/iso/$RDB/fp-rb.txt "restored-119 vs rolled-back"
  diff <(grep -v '^20' $E/iso/$RDB/grants-r119.txt | grep -v '^schema-acl\|^default-acl') <(grep -v '^20' $E/iso/$RDB/grants-rb.txt | grep -v '^schema-acl\|^default-acl') > $E/iso/grants-r119-vs-rb.diff; echo "grants r119 vs rolled-back: diff lines $(wc -l < $E/iso/grants-r119-vs-rb.diff)" >> $O
  GATES $RDB rb
  step reh.txt rb-remigrate RUN $RDB node --import tsx tools/db/migrate.ts --target test
  tail -3 $E/logs/rb-remigrate.log >> $O
  ISO $RDB fp rbm > /dev/null; FPCMP $E/iso/$RDB/fp-m120.txt $E/iso/$RDB/fp-rbm.txt "migrated-120 vs rolled-back+re-migrated"
  ;;
restore2)
  step reh.txt rec-create IR create-db $CDB
  cp $Q/kit/restore.mjs .q-restore.mjs; trap 'rm -f $Q/co/.q-restore.mjs' EXIT
  step reh.txt rec-restore H rec-restore node --import tsx tools/v2/isolated-pg.ts run $CDB -- node .q-restore.mjs "$DUMP" "$SHA"
  grep -E "exit=|stderrLines" $E/logs/rec-restore.log | strip >> $O
  rm -f .q-restore.mjs
  ISO $CDB ledger rec > /dev/null; ISO $CDB fp rec >> $O; ISO $CDB grants rec > /dev/null
  FPCMP $E/iso/$RDB/fp-r119.txt $E/iso/$CDB/fp-rec.txt "restored-119 vs recovery-restore"
  ;;
*) echo "unknown phase"; exit 2 ;;
esac
echo "== reh $1 done $(date -u +%FT%TZ)" >> $O
