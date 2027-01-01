#!/usr/bin/env bash
# nt-tools.sh WS CORE_TAR COACHES [FIXED] (ISSUE-351 A11, 30 Dec 2026): the production write tools against the disposable cluster of ../writer-guard/wg-setup.sh, with
# the writer guard off, set and cleared. They run from the checkout of the unchanged candidate CAND-M ($WS/co). Eight tools have a rehearsal mode of their own, for
# databases named afldb_v2_*_test only, which needs no approval. Two of them (rookies, i336) also ask migration 105 whether the actor is a real Super Admin; a test account is refused
# there, which is right, so their writes are not run (nt-pick.mts runs the rookie tool's write function on its own). The event-label tool has none: its apply needs an
# owner approval even here, none is made up, and its apply is NOT run. Run instead: its baseline and plan modes (which need no approval; the backup and its restored
# copy are real, of the synthetic database) and its write path, saveEdit, on its own (nt-save-edit.mts). CORE_TAR and COACHES: the hash-pinned public coach source.
# FIXED: a checkout of the branch that proves the writer in the event-label tool.
WS=${1:?WS}; TAR=${2:?CORE_TAR}; CO=${3:?COACHES}; FX=${4:-}; H=$(cd "$(dirname "$0")" && pwd); . "$H/../writer-guard/wg-lib.sh"
PY=$HOME/projects/afldb/.venv/bin/python; NT=$RUN/nt; mkdir -p "$NT"; RAW=$RUN/raw.txt; : > "$RAW"; APP=DATABASE_URL; BAK=AFLDB_BACKUP_DATABASE_URL
echo "== nt-tools $(date -u +%FT%TZ) tools $(git -C "$WS/co" rev-parse HEAD) guard $(sha256sum < "$S/r1-writer-guard.sh" | cut -c1-16) fixture $(sha256sum < "$H/nt-fixture.py" | cut -c1-16)"
[ -d "$WS/co/.git" ] && [ ! -L "$WS/co" ] || die "co is not a clone of its own"
"$PY" - "$ENVF" "$PORT" "$DB" <<'X' || die "the environment file names another database"
import sys
from urllib.parse import urlparse
n=0
for l in open(sys.argv[1]):
    k,_,v=l.strip().partition('=')
    if 'DATABASE_URL' in k:
        u=urlparse(v); n+=1
        if (u.hostname,str(u.port),u.path)!=('127.0.0.1',sys.argv[2],'/'+sys.argv[3]): sys.exit(1)
sys.exit(n<4)
X
mkdir -p "$WS/co/data/sources/afltables"; [ -e "$WS/co/data/sources/afltables/coaches" ] || ln -s "$CO" "$WS/co/data/sources/afltables/coaches"
val() { sed -n "s/^$1=//p" "$ENVF"; }
pgenv() { # ENV-KEY command...: the command with that role's PG* variables, nothing secret in an argument
  local k=$1; shift; ( export NT_DSN; NT_DSN=$(val "$k"); eval "$("$PY" -c 'import os,shlex
from urllib.parse import urlparse,unquote
u=urlparse(os.environ["NT_DSN"]); print("export PGHOST=%s PGPORT=%s PGDATABASE=%s PGUSER=%s PGPASSWORD=%s"%(u.hostname,u.port,u.path[1:],u.username,shlex.quote(unquote(u.password))))')"; unset NT_DSN; "$@" ); }
MARK="COMMENT ON DATABASE $DB IS 'afldb-v2-isolated-test'"
if [ "$(DBX=postgres su_ -c "SELECT count(*) FROM pg_database WHERE datname = 'afldb_v2_nttpl_test'")" = 0 ]; then
  clean; ( export AFLDB_IMPORT_DATABASE_URL; AFLDB_IMPORT_DATABASE_URL=$(val $IMP); cd "$WS/co" && "$PY" tools/migration/load_reference_data.py ) >> "$RAW" 2>&1 || die "reference data"
  pgenv $OWN "$PY" "$H/nt-fixture.py" "$WS/co" "$TAR" "$NT" >> "$RAW" 2>&1 || { tail -n 3 "$RAW"; die "fixture"; }
  ( export AFLDB_IMPORT_DATABASE_URL; AFLDB_IMPORT_DATABASE_URL=$(val $IMP); cd "$WS/co" && "$PY" tools/migration/family_siblings.py load --quiet ) >> "$RAW" 2>&1 || { tail -n 3 "$RAW"; die "siblings"; }
  su_w -c "DELETE FROM player_relationships WHERE source_record_id = 'siblings:afldb-sibling-supplement:015'" -c "ANALYZE" > /dev/null; quiet || die "sessions"
  DBX=postgres su_w -c "$MARK" > /dev/null
  ( export AFLDB_TEST_DATABASE_URL AFLDB_V2_ISOLATED_PG=1 AFLDB_V2_ISOLATED_PORT=$PORT; AFLDB_TEST_DATABASE_URL=$(val $OWN); cd "$WS/co" && "$PY" tools/rebuild/draftguru/export_person_bridge.py --resolve-against isolated \
    --parent data/reference/draftguru-person-bridge-20260918-v3.json --out "$WS/nt-child.json" ) >> "$RAW" 2>&1 || { tail -n 5 "$RAW"; die "child"; }
  DBX=postgres su_w -c "CREATE DATABASE afldb_v2_nttpl_test TEMPLATE $DB OWNER afldb_owner" > /dev/null || die "template"
fi
TPL=afldb_v2_nttpl_test; CHILD=$WS/nt-child.json; CSHA=$(sha256sum < "$CHILD" | cut -c1-64)
targetof() { DBX=$1 su_ -c "SELECT json_build_object('host','127.0.0.1','port',$PORT,'database',current_database(),'user','afldb_backup','systemIdentifier',c.system_identifier::text,'databaseOid',d.oid::text,'clusterName',current_setting('cluster_name'),'databaseComment',shobj_description(d.oid,'pg_database')) FROM pg_control_system() c CROSS JOIN pg_database d WHERE d.datname = current_database()" > "$2"; }
fresh() { clean; DBX=postgres su_w -c "$MARK" > /dev/null; targetof "$DB" "$NT/target.json"; }
dbsum() { # every row of every table and every sequence value: any change by a refused run shows here
  su_ -c "SELECT format('SELECT %L || count(*) || md5(coalesce(string_agg(t::text, %L ORDER BY t::text), %L)) FROM %I.%I t;', n.nspname||'.'||c.relname||' ', '|', '', n.nspname, c.relname) FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE c.relkind = 'r' AND n.nspname NOT IN ('pg_catalog','information_schema','pg_toast') ORDER BY 1" > "$NT/sum.sql"
  { su_ -f "$NT/sum.sql"; su_ -c "SELECT schemaname, sequencename, last_value FROM pg_sequences ORDER BY 1, 2"; } | sha256sum | cut -c1-24; }
run_() { # CHECKOUT WRITER-ENV-KEY FILE ARGS...: one run, as the operator's wrapper starts it: reader afldb_backup, writer the import connection
  local d=$1 wk=$2 f=$3 r=(); shift 3; case $f in *.py) r=("$PY");; *) r=(node --import tsx --conditions=react-server);; esac
  OUT=$( cd "$d" && export AFLDB_GAP029_DSN AFLDB_GAP029_WRITE_DSN AFLDB_IMPORT_DATABASE_URL DATABASE_URL; AFLDB_GAP029_DSN=${RDSN:-$(val $BAK)}; DATABASE_URL=$(val $APP)
    AFLDB_GAP029_WRITE_DSN=${WDSN:-$(val "$wk")}; AFLDB_IMPORT_DATABASE_URL=$AFLDB_GAP029_WRITE_DSN; timeout 600 "${r[@]}" "$f" "$@" 2>&1 < /dev/null ); RC=$?
  { echo "== ${f##*/} $1 writer=${WHO:-$wk} exit=$RC"; printf '%s\n' "$OUT"; } | sed -E 's#postgres(ql)?://[^ ]*#<dsn>#g' >> "$RAW"; }
tool() { local wk=$1 f=$2; shift 2; run_ "$WS/co" "$wk" "tools/v2/$f" "$@"; }
SUPER() { "$PY" -c 'import sys,urllib.parse as u; p=open(sys.argv[1]).read().rstrip("\n").split(":",4)[4]; print("postgresql://afldb_v2_super:%s@127.0.0.1:%s/%s"%(u.quote(p,safe=""),sys.argv[2],sys.argv[3]))' "$WS/pgpass" "$PORT" "$DB"; }
SEQ=$NT/seq; echo 0 > "$SEQ"; O() { local n; n=$(($(cat "$SEQ") + 1)); echo $n > "$SEQ"; echo "$NT/$n.json"; }
unchanged() { [ "$(dbsum)" = "$D0" ]; }; changed() { [ "$(dbsum)" != "$D0" ]; }; no_record() { [ ! -e "$LAST" ]; }
one() { # NAME FILE STATE-WHEN-APPLIED PLAN-ARGS... : the sequence for one of the eight tools with a rehearsal mode
  local name=$1 f=$2 want=$3 plan k; shift 3; echo "-- $name ($f)"; fresh
  plan=$(O); tool $IMP "$f" plan --target "$NT/target.json" --rehearsal "$@" --out "$plan"; t "$name: plan (read-only, as afldb_backup) succeeds" is 0 "no writes"; [ "$RC" = 0 ] || return
  D0=$(dbsum)
  LAST=$(O); tool $OWN "$f" apply --plan "$plan" --rehearsal --out "$LAST"; t "$name: writer afldb_owner: refused before mutation" is 1 "REFUSED_BEFORE_MUTATION" "afldb_import role"; t "  ... no row and no sequence changed" unchanged
  LAST=$(O); tool $APP "$f" apply --plan "$plan" --rehearsal --out "$LAST"; t "$name: writer afldb_app: refused before mutation" is 1 "REFUSED_BEFORE_MUTATION"; t "  ... no row and no sequence changed" unchanged
  LAST=$(O); WHO=superuser WDSN=$(SUPER) tool $IMP "$f" apply --plan "$plan" --rehearsal --out "$LAST"; t "$name: writer superuser: refused before mutation" is 1 "REFUSED_BEFORE_MUTATION" "afldb_import role"; t "  ... no row and no sequence changed" unchanged
  g set 118 $HOLD; k=$(tok); t "$name: guard SET" is 0 "WG RESULT SET"
  LAST=$(O); tool $IMP "$f" apply --plan "$plan" --rehearsal --out "$LAST"; t "$name: apply while the guard is set: exit 1, REFUSED_BEFORE_MUTATION" is 1 "REFUSED_BEFORE_MUTATION"
  echo "      | $(grep -v '^OUTCOME\|^REFUSED BEFORE' <<< "$OUT" | tail -n 1 | cut -c1-200)"
  t "  ... no row and no sequence changed" unchanged; t "  ... no outcome record that could be read as a write" no_record; t "  ... the guard is still set" role "$ON"
  tool $IMP "$f" state --plan "$plan" --out "$(O)"; t "  ... the tool's own state mode, while the guard is set: BASELINE" is 0 "STATE BASELINE"
  g clear aborted "$k"; t "$name: guard CLEARED" is 0 "WG RESULT CLEARED"
  if [ -n "${ACTOR:-}" ]; then
    LAST=$(O); tool $IMP "$f" apply --plan "$plan" --rehearsal --out "$LAST"; t "$name: the same plan after the clear: logs in, passes the writer check, then stops at the actor check (a test account may not act; not worked around)" is 1 "REFUSED_BEFORE_MUTATION" "is not a viable Super Admin"
    t "  ... no row and no sequence changed" unchanged; return; fi
  LAST=$(O); tool $IMP "$f" apply --plan "$plan" --rehearsal --out "$LAST"; t "$name: the same plan after the clear: COMMITTED_VERIFIED" is 0 "OUTCOME COMMITTED_VERIFIED"
  tool $IMP "$f" state --plan "$plan" --out "$(O)"; t "  ... state: $want" is 0 "$want"; t "  ... and the database did change" changed; }
pick() { # the write function of the rookie tool, on its own
  local k e=$H/nt-pick.mts; echo "-- pick (createManualPickInTransaction, the write function of gap029-rookie-selections-production.ts)"; fresh; D0=$(dbsum); g set 118 $HOLD; k=$(tok)
  run_ "$WS/co" $IMP "$e" x; t "pick: while the guard is set: refused by PostgreSQL" is 1 REFUSED "not permitted to log in"; t "  ... no row and no sequence changed" unchanged; g clear aborted "$k"
  run_ "$WS/co" $IMP "$e" x; t "pick: after the clear, as afldb_import: saved" is 0 SAVED; t "  ... and the database did change" changed; }
events() { # the event-label tool's write path; the tool itself is run by its own driver
  local d=$1 name=$2 p=$3 k m=10834 l='Anzac Day' e=$H/nt-save-edit.mts; echo "-- $name (saveEdit, the write path of apply-gap029-match-events-production.ts)"; fresh; D0=$(dbsum)
  g set 118 $HOLD; k=$(tok); run_ "$d" $IMP "$e" $m "$l" $p; t "$name: a label while the guard is set: refused by PostgreSQL" is 1 REFUSED "not permitted to log in"; t "  ... no row and no sequence changed" unchanged; t "  ... the guard is still set" role "$ON"
  g clear aborted "$k"; t "$name: guard CLEARED" is 0 "WG RESULT CLEARED"
  if [ -n "$p" ]; then
    run_ "$d" $OWN "$e" $m "$l" $p; t "$name: writer afldb_owner: refused" is 1 "logged in as afldb_owner"; t "  ... no row and no sequence changed" unchanged
    run_ "$d" $APP "$e" $m "$l" $p; t "$name: writer afldb_app: refused" is 1 "logged in as afldb_app"; t "  ... no row and no sequence changed" unchanged
    WHO=superuser WDSN=$(SUPER) run_ "$d" $IMP "$e" $m "$l" $p; t "$name: writer superuser: refused" is 1 "logged in as afldb_v2_super"; t "  ... no row and no sequence changed" unchanged
    for x in "ALTER ROLE afldb_import CREATEROLE|ALTER ROLE afldb_import NOCREATEROLE|unexpectedly privileged (createrole)" "GRANT afldb_owner TO afldb_import|REVOKE afldb_owner FROM afldb_import|can become a more privileged role (afldb_owner)"; do
      DBX=postgres su_w -c "${x%%|*}" > /dev/null; run_ "$d" $IMP "$e" $m "$l" $p; k=${x#*|}; DBX=postgres su_w -c "${k%%|*}" > /dev/null; t "$name: after '${x%%|*}': refused" is 1 "${k#*|}"; t "  ... no row and no sequence changed" unchanged; done
  else run_ "$d" $OWN "$e" $m "$l"; t "$name: THE GAP: with afldb_owner as the writer the candidate's write path SAVES" is 0 SAVED; t "  ... the database changed" changed; fresh; D0=$(dbsum); fi
  run_ "$d" $IMP "$e" $m "$l" $p; t "$name: after the clear, as afldb_import: saved" is 0 SAVED; t "  ... the match carries the label, with one audit row" [ "$(su_ -c "SELECT match_event || (SELECT count(*) FROM data_edits WHERE row_id = $m) FROM matches WHERE id = $m")" = "${l}1" ]; }
labelplan() { # CHECKOUT NAME FIXED(0|1): the event-label tool itself, as far as it goes without an approval
  local d=$1 name=$2 fixed=$3 f=tools/v2/apply-gap029-match-events-production.ts rst=afldb_v2_ntrst_test dump c0 c1 b2 bk ev k; echo "-- $name (apply-gap029-match-events-production.ts, baseline and plan)"; fresh; dump=$NT/$name.dump
  DBX=postgres su_w -c "DROP DATABASE IF EXISTS $rst" -c "CREATE DATABASE $rst OWNER afldb_owner" > /dev/null || die "restore database"; c0=$(date -u +%FT%T.000Z)
  { pgenv $OWN pg_dump -Fc -Z1 --no-password -f "$dump" && DBX=$rst sup_restore "$dump"; } >> "$RAW" 2>&1 || { tail -n 3 "$RAW"; die "dump and restore"; }
  sleep 1.1; c1=$(date -u +%FT%T.000Z); cp "$NT/target.json" "$NT/live.json"; targetof $rst "$NT/rst.json"
  g set 118 $HOLD; k=$(tok); run_ "$d" $IMP $f baseline --target "$NT/live.json" --out "$(O)"; t "$name: baseline (as afldb_backup) works while the guard is set" is 0 "Read-only GAP-029 baseline"; g clear aborted "$k"
  b2=$(O); RDSN=$(val $BAK | sed "s#/$DB\$#/$rst#") run_ "$d" $IMP $f baseline --target "$NT/rst.json" --out "$b2"; t "$name: baseline of the restored copy" is 0 "Read-only GAP-029 baseline"
  ev=$NT/ev.json; echo "{\"restored\":\"$rst\"}" > "$ev"; bk=$NT/bk.json
  "$PY" - "$NT/live.json" "$b2" "$dump" "$ev" "$c0" "$c1" > "$bk" <<'X'
import hashlib,json,sys
t,b,d,e,c0,c1=sys.argv[1:]; h=lambda p: hashlib.sha256(open(p,'rb').read()).hexdigest()
print(json.dumps(dict(target=json.load(open(t)),baselineDigest=json.load(open(b))['baselineDigest'],sha256=h(d),restoreEvidenceSha256=h(e),capturedAt=c0,restoredAt=c1)))
X
  local a=(plan --target "$NT/live.json" --actor-id 1 --backup "$bk" --backup-file "$dump" --restore-evidence "$ev"); D0=$(dbsum)
  if [ "$fixed" = 1 ]; then
    LAST=$(O); run_ "$d" $OWN $f "${a[@]}" --out "$LAST"; t "$name: plan with afldb_owner as the writer: refused" is 1 "the writer logged in as afldb_owner"; t "  ... no plan file" no_record
    LAST=$(O); run_ "$d" $APP $f "${a[@]}" --out "$LAST"; t "$name: plan with afldb_app as the writer: refused" is 1 "the writer logged in as afldb_app"
    LAST=$(O); WHO=superuser WDSN=$(SUPER) run_ "$d" $IMP $f "${a[@]}" --out "$LAST"; t "$name: plan with a superuser as the writer: refused" is 1 "the writer logged in as afldb_v2_super"
    g set 118 $HOLD; k=$(tok); LAST=$(O); run_ "$d" $IMP $f "${a[@]}" --out "$LAST"; t "$name: plan while the guard is set: refused, with the reason" is 1 "the writer role may not log in (is the writer guard set?)"; t "  ... no plan file" no_record; g clear aborted "$k"
  else LAST=$(O); run_ "$d" $OWN $f "${a[@]}" --out "$LAST"; t "$name: THE GAP: the candidate plans with afldb_owner configured as the writer and says nothing" is 0 "64 to label"; fi
  run_ "$d" $IMP $f "${a[@]}" --out "$(O)"; t "$name: plan as afldb_import: 64 to label" is 0 "64 to label"; t "  ... no row and no sequence changed" unchanged
  LAST=$(O); run_ "$d" $IMP $f apply --plan "$NT/$(cat "$SEQ").json" --backup-file "$dump" --restore-evidence "$ev" --out "$LAST"; t "$name: apply without an approval: refused, nothing written" is 1; t "  ... no row and no sequence changed" unchanged; }
sup_restore() { ( export PGPASSFILE=$WS/pgpass; pg_restore -h 127.0.0.1 -p "$PORT" -U afldb_v2_super -d "$DBX" --exit-on-error "$1" ); }
W=${ONLY:-events labelplan captaincy rookies pick i336 i350 draftlink sibling i333 o2}; A="PLANNED RESULT PRESENT"
for x in $W; do case $x in
  events) events "$WS/co" events-candidate ""; [ -z "$FX" ] || events "$FX" events-corrected prove;;
  labelplan) labelplan "$WS/co" labelplan-candidate 0; [ -z "$FX" ] || labelplan "$FX" labelplan-corrected 1;;
  captaincy) one captaincy gap029-captaincy-additions-production.ts "$A";;
  rookies) ACTOR=1 one rookies gap029-rookie-selections-production.ts "$A" --actor-user-id 1;;
  pick) pick;;
  i336) ACTOR=1 one i336 issue336-predraft-insert-production.ts "$A" --actor-user-id 1;;
  i350) one i350 issue350-season-open-production.ts "$A";;
  draftlink) one draftlink gap029-draft-link-production.py "$A" --child "$CHILD" --child-sha256 "$CSHA" --label synthetic-nine-tools;;
  sibling) one sibling gap029-sibling-pair-production.py "$A";;
  i333) one i333 issue333-coach-assignments-production.py "$A" --core-tar "$TAR" --staging-dir "$NT/core-plan";;
  o2) one o2 o2-converged-findings-production.py "$A";;
  *) die "unknown tool $x";; esac; done
clean; [ -z "$(git -C "$WS/co" status --porcelain)" ] || die "the checkout was changed"
echo "RAW $RAW"; finish nt-tools
