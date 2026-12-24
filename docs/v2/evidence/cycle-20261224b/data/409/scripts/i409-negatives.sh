#!/usr/bin/env bash
# ISSUE-409 and dev-restore: the refusals added after the review, on the private stand-in only (127.0.0.1:55931). Run after `i409-packet-rehearse.sh … standin`.
set -u -o pipefail; umask 077
W=/mnt/ssd/afldb-cycle-20261224b/data; S=$W/packet/docs/v2/evidence/cycle-20261224b/data; X=$W/neg; rm -rf "$X"; mkdir -p "$X"
export I409_OPS=$W I409_VERIFY_PORT=55932 I409_PROFILE=standin I409_STANDIN_ENV=$W/standin.env I409_STANDIN_ID=$W/standin.id
grep -q ':5432/' $W/standin.env && exit 9
PLAN=$(ls $W/evidence-standin/plan-*.json | head -1); B=$W/backup-standin; PY=$W/co/.venv/bin/python
C() { local want=$1 say=$2 label=$3 rc; shift 3; "$@" > $X/out.txt 2>&1; rc=$?
  if [ $rc = $want ] && grep -qF -- "$say" $X/out.txt; then echo "CHECK PASS $label (exit $rc): $(grep -F -- "$say" $X/out.txt | head -1 | cut -c1-190)"
  else echo "CHECK FAIL $label exit=$rc want=$want"; tail -4 $X/out.txt; fi; }
# 1. a plan file with another new-rows digest: `approve` and `apply` refuse it
"$PY" -c 'import json,sys; p=json.load(open(sys.argv[1])); p["newRows"]["digest"]="0"*64; json.dump(p,open(sys.argv[2],"w"))' "$PLAN" $X/other-plan.json
C 6 'is not the approved' 'approve, another new-rows digest' bash $S/409/scripts/i409-dev.sh approve $X/other-plan.json ref "$(date -u -d '+1 hour' +%FT%TZ)"
C 6 'is not the approved' 'apply, another new-rows digest' bash $S/409/scripts/i409-dev.sh apply $X/other-plan.json
# 2. `plan` itself: a copy of the script in which only the expected digest is changed
cp -r $S $X/tree; sed -i 's/^NEWROWS=4e7ca699/NEWROWS=00000000/' $X/tree/409/scripts/i409-dev.sh
# `before` = this case only; the packet driver calls it while the stand-in is at BASELINE, the only state in which `plan` makes a plan at all
[ "${1:-}" = before ] && { C 6 'is not the approved' 'plan, digest other than the expected one' bash $X/tree/409/scripts/i409-dev.sh plan; echo "RUN-DONE negatives before $(date -u +%FT%TZ)"; exit 0; }
# 3. altered sibling scripts
echo '# x' >> $X/tree/409/scripts/i409-rollback.py; echo '# x' >> $X/tree/dev-restore/scripts/dev-restore.sh
C 3 'is not the pinned file' 'rollback with an altered i409-rollback.py' bash $X/tree/409/scripts/i409-dev.sh rollback "$PLAN" x ref
I409_BDIR=$X/b C 3 'is not the pinned file' 'capture with an altered dev-restore.sh' bash $X/tree/409/scripts/i409-dev.sh capture
# 4. the connection is lost while the rollback commits: the outcome is reported as unknown, and `state` answers
D=$("$PY" -c 'import json,sys; print(json.load(open(sys.argv[1]))["digest"])' "$PLAN")
cat > $X/lost.py <<'PY'
import runpy, sys, psycopg
def lost(self):
    raise psycopg.OperationalError("simulated: connection lost during COMMIT")
psycopg.Connection.commit = lost
sys.argv = sys.argv[1:]
runpy.run_path(sys.argv[0], run_name="__main__")
PY
export AFLDB_GAP029_WRITE_DSN; AFLDB_GAP029_WRITE_DSN=$(sed -n 's/^AFLDB_IMPORT_DATABASE_URL=//p' $W/standin.env)
C 3 'ROLLBACK OUTCOME UNKNOWN' 'rollback, connection lost during COMMIT (simulated)' "$PY" $X/lost.py $S/409/scripts/i409-rollback.py $W/co "$PLAN" "$D" ref --commit
unset AFLDB_GAP029_WRITE_DSN; C 0 'VERDICT-OK present' 'state afterwards answers' bash $S/409/scripts/i409-dev.sh state "$PLAN" present
# 5. dev-restore.sh
DR=$S/dev-restore/scripts/dev-restore.sh; export DR_ENV=$W/standin.env DR_APP=$W/co PGPASSWORD; PGPASSWORD=$(cat $W/standin-pg/secrets/superuser.pw)
SUP="/usr/lib/postgresql/16/bin/psql -h 127.0.0.1 -p 55931 -U afldb_v2_super"; export DR_SU=$SUP
dbs() { $SUP -X -At -d postgres -c "SELECT string_agg(datname,' ' ORDER BY datname) FROM pg_database WHERE datname LIKE 'afldb_dev%'"; }
Q=$(sha256sum < $B/facts.txt); C 2 'never overwritten' 'facts over an existing file' bash $DR facts afldb_dev $B/facts.txt
[ "$Q" = "$(sha256sum < $B/facts.txt)" ] && echo "CHECK PASS the first fingerprint is unchanged" || echo "CHECK FAIL fingerprint changed"
DUMP=$(ls $B/*.dump); H=$(sha256sum $DUMP | cut -d' ' -f1); L=$(dbs); sed '/^AFLDB_OWNER/s#/afldb_dev$#/afldb_other#' $W/standin.env > $X/env
DR_ENV=$X/env C 2 'nothing was created' 'candidate, owner DSN names another database' bash $DR candidate $DUMP $H $B/facts.txt
[ "$L" = "$(dbs)" ] && echo "CHECK PASS no database was created" || echo "CHECK FAIL databases changed"
# a second rename that fails, then a reversal that fails too: psql wrapped so that the chosen ALTER fails
cat > $X/psql <<'SH'
#!/usr/bin/env bash
for a in "$@"; do case "$a" in "ALTER DATABASE"*) n=$(($(cat "$NEGN")+1)); echo $n > "$NEGN"; [[ " $NEGFAIL " == *" $n "* ]] && { echo "simulated failure" >&2; exit 3; };; esac; done
exec /usr/lib/postgresql/16/bin/psql -h 127.0.0.1 -p 55931 -U afldb_v2_super "$@"
SH
chmod 700 $X/psql; export NEGN=$X/n NEGFAIL; ST=20261224t000001; $SUP -X -q -d postgres -c "CREATE DATABASE afldb_dev_restore_$ST"; L=$(dbs)
echo 0 > $X/n; NEGFAIL="2"; DR_SU=$X/psql C 2 'the first was reversed, nothing changed' 'swap, second rename fails' bash $DR swap $ST
[ "$L" = "$(dbs)" ] && echo "CHECK PASS names unchanged" || echo "CHECK FAIL names: $(dbs)"
echo 0 > $X/n; NEGFAIL="2 3"; DR_SU=$X/psql C 2 'NO afldb_dev now' 'swap, second rename and the reversal fail' bash $DR swap $ST
M=$(grep -oE 'ALTER DATABASE .*' $X/out.txt | tail -1); $SUP -X -q -d postgres -c "$M"
[ "$L" = "$(dbs)" ] && echo "CHECK PASS the printed command brings afldb_dev back: $M" || echo "CHECK FAIL names: $(dbs)"
$SUP -X -q -d postgres -c "DROP DATABASE afldb_dev_restore_$ST"; echo "RUN-DONE negatives $(date -u +%FT%TZ)"
