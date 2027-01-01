#!/usr/bin/env bash
# wg-guard.sh WS (C8 r7): the writer guard's cases on the disposable cluster: set, state, clear, refusals, interruptions, restarts, migration, rollback.
WS=${1:?WS}; . "$(dirname "$0")/wg-lib.sh"
echo "== wg-guard $(date -u +%FT%TZ) script $(sha256sum < "$S/r1-writer-guard.sh" | cut -c1-16) postgres $(su_ -c 'SHOW server_version')"
ROLES="SELECT rolname, rolsuper, rolinherit, rolcreaterole, rolcreatedb, rolcanlogin, rolreplication, rolbypassrls, rolconnlimit, md5(rolpassword) FROM pg_authid WHERE rolname LIKE 'afldb%' ORDER BY 1"
ACLS="SELECT md5(string_agg(relname || coalesce(relacl::text, ''), ',' ORDER BY oid)) FROM pg_class"
echo "-- 1. normal set, state, clear (aborted) at 118"
clean
g state; t "state before: OPEN at 118, rows 5a to 8 may not go on" is 0 "WG STATE OPEN ledger=118 release-head=118 running=yes" "may go on: no"
R0=$(su_ -c "$ROLES"); ACL0=$(su_ -c "$ACLS")
g set 118 $HOLD; K=$(tok); t "set 118: RESULT SET with a token" is 0 "WG RESULT SET ledger=118 token=$K"; t "  ... the role cannot log in and carries the marker" role "$ON"
t "  ... an independent login with the real connection is refused by PostgreSQL for the guard's reason" grep -q 'role "afldb_import" is not permitted to log in' <<< "$(as $IMP -c 'SELECT 1')"
t "  ... the other four roles still log in" [ "$(as $OWN -c 'SELECT 1')$(as AFLDB_BACKUP_DATABASE_URL -c 'SELECT 1')$(as AFLDB_AUTH_DATABASE_URL -c 'SELECT 1')$(as DATABASE_URL -c 'SELECT 1')" = 1111 ]
t "  ... public read-only access: afldb_app still reads matches" [ "$(as DATABASE_URL -c 'SELECT count(*) >= 0 FROM matches')" = t ]
t "  ... of all roles' attributes and passwords exactly one value changed: LOGIN of afldb_import" [ "$(diff <(tr '|' '\n' <<< "$R0") <(tr '|' '\n' <<< "$(su_ -c "$ROLES")") | grep '^[<>]' | tr -d '\n')" = '< t> f' ]
t "  ... no table privilege changed" [ "$ACL0" = "$(su_ -c "$ACLS")" ]
g state; t "state: SUSPENDED, may go on, clear aborted permitted" is 0 "WG STATE SUSPENDED" "may go on: yes" "permitted: clear aborted $K"
X0=$(comment); hook 'eval "$(declare -f wg_psql | sed "1s/wg_psql/wg_psql0/")"; wg_psql() { PGOPTIONS="-c default_transaction_read_only=on" wg_psql0 "$@"; }' state; t "state works in a session that cannot write, and changes nothing" bash -c '[ "$1" = 0 ] && [ "$2" = "$3" ]' _ "$RC" "$X0" "$(comment)"
g set 118 $HOLD; t "set again: the same guard, same token, nothing written" is 0 "already set" "token=$K"
t "the guard acts on every database of the cluster: a second database refuses the role too" grep -q 'not permitted to log in' <<< "$(as $IMP -d "$TPL" -c 'SELECT 1')"
g clear aborted 00000000000000000000000000000000; t "clear with another token: refused" is 1 "token is not the one given"; t "  ... guard kept" role "$ON"
g clear accepted "$K" "$NEW" $INVN "wgev2:$NEW:$INVN:$K:$(date +%s):$(date +%s):$(printf 0%.0s {1..64})"; t "clear accepted at 118: refused" is 1 "'accepted' needs ledger 119"; t "  ... guard kept" role "$ON"
g clear aborted "$K"; t "clear aborted: RESULT CLEARED" is 0 "WG RESULT CLEARED (aborted) ledger=118"; t "  ... role open, no marker" role "$OFF"
t "  ... attributes and passwords of all roles are as before the guard" [ "$R0" = "$(su_ -c "$ROLES")" ]
OUT=$(as $IMP -c "BEGIN" -c "UPDATE players SET notes = notes WHERE false" -c "SELECT 'wrote'" -c "ROLLBACK"); t "  ... the import role logs in and may write again" [ "$OUT" = wrote ]
g clear aborted "$K"; t "clear again: refused, nothing to clear" is 1 "nothing to clear"
g set 118 $HOLD; K2=$(tok); t "a later set makes a new token" [ "$K" != "$K2" ]; g clear aborted "$K"; t "  ... the old token does not clear it" is 1 "token is not the one given"
echo "-- 2. refusals of set"
clean; hold_off; g set 118 $HOLD; t "no active hold: refused" is 1 "no active access hold"; t "  ... unchanged" role "$OFF"; hold_on
hook 'WG_SYSID=1' set 118 $HOLD; t "wrong cluster: refused" is 1 "not the expected database in the expected cluster"; t "  ... unchanged" role "$OFF"
hook 'WG_OID=1' set 118 $HOLD; t "wrong database identity: refused" is 1 "not the expected database"
hook 'WG_DB=afldb_v2_wgtpl_test' set 118 $HOLD; t "another database of the same cluster: refused" is 1 "not the expected database"; t "  ... unchanged" role "$OFF"
hook 'WG_PORT=1' set 118 $HOLD; t "database not reachable: refused" is 1 "could not be read"
g set 119; t "set 119 at 118: refused" is 1 "the ledger is not the 119 state"
FM=$(su_ -c "SELECT min(name) FROM afldb_meta.schema_migrations"); su_w -c "UPDATE afldb_meta.schema_migrations SET name = '$FM.x' WHERE name = '$FM'" > /dev/null
g set 118 $HOLD; t "a renamed migration (count and head as expected): refused" is 1 "NEITHER the 118 nor the 119 state"; t "  ... unchanged" role "$OFF"; clean
link "$NEW"; g set 118 $HOLD; t "current names CAND at ledger 118: refused" is 1 "not shown to be the serving release"
link aaaaaaaaaaaa-Foreign; g set 118 $HOLD; t "an unknown release: refused" is 1 "not shown to be the serving release"
link "$OLD"; unit "$NEW" $INVN; g set 118 $HOLD; t "the process runs another release than the link: refused" is 1 "not shown to be the serving release"; serve_old
echo 1 > "$F/unit/NRestarts"; g set 118 $HOLD; t "an automatic restart: refused" is 1 "not shown to be the serving release"; serve_old; t "  ... unchanged through all of these" role "$OFF"
su_w -c "ALTER ROLE afldb_import NOLOGIN"; g set 118 $HOLD; t "the role was disabled before: refused, not adopted" is 1 "carries no marker"; g state; t "  ... state INCONSISTENT" is 4 "WG STATE INCONSISTENT"
g clear aborted "$K"; t "  ... clear does not enable a role this procedure did not disable" is 1 "does not enable the role"; t "  ... still disabled" role 'f|'; unguard
su_w -c "COMMENT ON ROLE afldb_import IS 'somebody else''s note'"; g set 118 $HOLD; t "a foreign comment: refused" is 1 "not this procedure's"; t "  ... comment kept" [ "$(comment)" = "somebody else's note" ]; unguard
su_w -c "CREATE ROLE wg_alias LOGIN IN ROLE afldb_import"; g set 118 $HOLD; t "a login role that is a member of afldb_import (an alternate identity): refused" is 1 "wg_alias" "would not cover every writer"; t "  ... unchanged" role "$OFF"; su_w -c "DROP ROLE wg_alias"
su_w -c "CREATE ROLE wg_other LOGIN" -c "GRANT INSERT ON matches TO wg_other"; g set 118 $HOLD; t "another login role that can write matches: refused" is 1 "wg_other" "would not cover every writer"; su_w -c "REVOKE INSERT ON matches FROM wg_other" -c "DROP ROLE wg_other"
echo "-- 3. existing sessions, pools, long transactions, concurrency"
sess $IMP 120; g set 118 $HOLD; t "an open session before set (a pool's idle connection): refused, nothing changed" is 1 "1 session(s) of afldb_import are open" "application=$SNAME"; t "  ... unchanged" role "$OFF"; t "  ... the session was not ended" alive
hook 'eval "$(declare -f wg_db | sed "1s/wg_db/wg_db0/")"; n=0; wg_db() { wg_db0 || return 1; n=$((n+1)); [ $n -gt 1 ] || W_SESS=0; }; WG_POLLS=3' set 118 $HOLD
t "a session that slips in between the look and the commit: HELD, exit 3" is 3 "WG HELD the role is suspended, but 1 session(s)"; t "  ... suspended" role "$ON"; t "  ... NOLOGIN does not end it: it is still there" alive
g state; t "  ... state HELD, exit 3, may not go on" is 3 "WG STATE HELD" "may go on: no"
hook 'WG_POLLS=2' set 118 $HOLD; t "  ... set again while it lives: still HELD" is 3 "WG HELD"
endsess; g set 118 $HOLD; t "  ... after it ended: the same set completes" is 0 "WG RESULT SET"; g clear aborted "$(tok)"
sess $IMP 120 "BEGIN" "LOCK TABLE matches IN ROW EXCLUSIVE MODE"; g set 118 $HOLD; t "a long write transaction: refused, nothing changed" is 1 "session(s) of afldb_import are open"; t "  ... unchanged" role "$OFF"; t "  ... the transaction was not ended" alive; endsess
g set 118 $HOLD; P=(); for i in $(seq 20); do as $IMP -c 'SELECT 1' > "$RUN/c.$i" & P+=($!); done; for p in "${P[@]}"; do wait "$p"; done
t "20 concurrent connection attempts while set: all refused" [ "$(cat "$RUN"/c.* | grep -c 'not permitted to log in')" = 20 ]; for i in $(seq 20); do safe_rm "$RUN/c.$i"; done
K=$(tok); exec 5>> "$F/guard/lock"; flock 5; g clear aborted "$K"; t "a second set or clear at the same time: refused" is 1 "another set or clear is running"; exec 5>&-
exec 5< "$F/access/use.lock"; flock -s 5; g clear aborted "$K"; t "clear while a release row holds the use lease: refused" is 1 "a release row or an access change is running"; exec 5<&-; t "  ... guard kept" role "$ON"
sess $OWN 120; g clear aborted "$K"; t "clear while afldb_owner (the migration runner's role) is connected: refused" is 1 "afldb_owner has a session"; endsess
echo "-- 4. interruptions"
clean; K9='eval "$(declare -f wg_write | sed "1s/wg_write/wg_write0/")"; wg_write() { wg_write0 "$@"; kill -9 $$; }'   # $$ is the guard script itself, started by this test
for at in before during after; do
  case $at in before) H='wg_write() { kill -9 $$; }';; after) H=$K9;;
    during) H='eval "$(declare -f wg_write | sed "s/^COMMIT;/SELECT pg_sleep(5); COMMIT;/")"; . "$WS/rehearsal/writer-guard/wg-safe.sh"
wg_psql() { local p s; case "$*" in *marker=afldb*) cat > "$RUN/tx.sql"
  PGAPPNAME=$TAG-during PGPASSFILE=$WS/pgpass psql -X -q -At -v ON_ERROR_STOP=1 -h 127.0.0.1 -p "$WG_PORT" -U afldb_v2_super -d "$WG_DB" "$@" < "$RUN/tx.sql" & p=$!; sleep 2; PORT=$WG_PORT DB=$WG_DB su_ -c "SELECT wait_event || '"'|'"' || (xact_start IS NOT NULL) FROM pg_stat_activity WHERE application_name = '"'$TAG-during'"'" > "$RUN/tx.seen"; s=$(pstart "$p"); end_pid "$p" "$s" psql "$BASHPID"; kill -9 $$;;
  *) PGPASSFILE=$WS/pgpass psql -X -q -At -v ON_ERROR_STOP=1 -h 127.0.0.1 -p "$WG_PORT" -U afldb_v2_super -d "$WG_DB" "$@";; esac; }';; esac
  unguard; TAG=$TAG hook "export TAG=$TAG; $H" set 118 $HOLD
  t "set killed $at the write: the last line said to run state, and there is no RESULT" bash -c 'grep -q "^WG SETTING token=.*run state" <<< "$1" && ! grep -q "^WG RESULT" <<< "$1" && [ "$2" = 137 ]' _ "$OUT" "$RC"
  if [ $at = during ]; then t "  ... the kill met an open transaction behind the change (the server showed it waiting before COMMIT)" [ "$(cat "$RUN/tx.seen")" = 'PgSleep|true' ]; quiet || die "the server did not drop the killed client"; fi
  g state; if [ $at = after ]; then t "  ... state shows the whole change: SUSPENDED, marker present" is 0 "WG STATE SUSPENDED"; g set 118 $HOLD; t "  ... set again completes with the same token" is 0 "already set" "WG RESULT SET"
  else t "  ... state shows none of it: OPEN" is 0 "WG STATE OPEN"; t "  ... role unchanged" role "$OFF"; g set 118 $HOLD; t "  ... set again succeeds" is 0 "WG RESULT SET"; fi
done
K=$(tok); hook 'wg_write() { kill -9 $$; }' clear aborted "$K"; g state; t "clear killed before the write: still SUSPENDED" is 0 "WG STATE SUSPENDED"
hook "$K9" clear aborted "$K"; g state; t "clear killed after the write: OPEN, whole, no marker left" is 0 "WG STATE OPEN"; g clear aborted "$K"; t "  ... clear again says there is nothing to clear" is 1 "nothing to clear"
P0='eval "$(declare -f wg_psql | sed "1s/wg_psql/wg_psql0/")";'
hook "$P0"' wg_psql() { case "$*" in *marker=afldb*) wg_psql0 "$@" > /dev/null; echo "server closed the connection unexpectedly" >&2; return 2;; *) wg_psql0 "$@";; esac; }' set 118 $HOLD
t "the connection is lost after the commit (the answer never arrives): set reads the role back and completes" is 0 "WG RESULT SET"
unguard; hook "$P0"' wg_psql() { case "$*" in *marker=afldb*) cat > /dev/null; echo "server closed the connection unexpectedly" >&2; return 2;; *) wg_psql0 "$@";; esac; }' set 118 $HOLD
t "the connection is lost before the commit: UNKNOWN, because a commit could still arrive; exit 4" is 4 "WG UNKNOWN the connection ended without an answer"; t "  ... unchanged" role "$OFF"
hook "$P0"' wg_psql() { [ ! -e "$RUN/gone" ] || return 2; case "$*" in *marker=afldb*) wg_psql0 "$@" > /dev/null; : > "$RUN/gone"; return 2;; *) wg_psql0 "$@";; esac; }' set 118 $HOLD
t "the database is lost after the change was sent: WG UNKNOWN, exit 4" is 4 "WG UNKNOWN"; safe_rm "$RUN/gone"
g state; t "  ... once it answers: SUSPENDED" is 0 "WG STATE SUSPENDED"; K=$(tok)
ipg stop > /dev/null 2>&1; NODB=1 g state; t "PostgreSQL stopped: state UNKNOWN, treat the role as suspended and the release as stopped" is 4 "WG UNKNOWN" "treat the role as suspended"; pgstart > /dev/null 2>&1; g state; t "PostgreSQL started again: still SUSPENDED, same token" is 0 "WG STATE SUSPENDED" "token=$K"
hold_off; safe_rm "$F/access/use.lock"; unit "$OLD" cccccccccccccccccccccccccccccccc; g state; t "a host restart (no hold, no lease file, a new invocation): still SUSPENDED" is 0 "WG STATE SUSPENDED"; g clear aborted "$K"; t "  ... and it can be cleared when nothing was migrated" is 0 "WG RESULT CLEARED"; hold_on
echo "-- 5. the release rows refuse without the guard"
mg() { OUT=$( (export R1_LIB_ONLY=1; . "$S/$1"; M_DB=$DB; M_HOST=127.0.0.1; M_PORT=$PORT; m119_guard "$ENVF" test) 2>&1); RC=$?; }
for f in r1-m119-migrate.sh r1-p4-gate-promote.sh; do clean; mg $f; t "$f, no guard: STOP" is 1 "the writer guard is not in force"
  su_w -c "ALTER ROLE afldb_import NOLOGIN"; mg $f; t "$f, disabled without the marker: STOP" is 1 "not in force"; unguard
  g set 118 $HOLD; mg $f; t "$f, guard set: PASS, read as afldb_backup" is 0 "PASS (test) the writer guard is in force"
  su_w -c "ALTER ROLE afldb_import LOGIN"; mg $f; t "$f, lifted by hand with the marker left: STOP" is 1 "not in force"; g state; t "  ... state INCONSISTENT" is 4 "lifted it by hand"; g clear aborted "$(tok)"; t "  ... clear refuses it" is 1 "INCONSISTENT"
  su_w -c "COMMENT ON ROLE afldb_import IS '$(sed 's/3439bb3f3c5e/aaaaaaaaaaaa/' <<< "$(comment)")'" -c "ALTER ROLE afldb_import NOLOGIN"; mg $f; t "$f, another release's marker: STOP" is 1 "not in force"; unguard; done
clean; g set 118 $HOLD; su_w -c "ALTER ROLE afldb_import LOGIN" ; sess $IMP 120; su_w -c "ALTER ROLE afldb_import NOLOGIN"
for f in r1-m119-migrate.sh r1-p4-gate-promote.sh; do mg $f; t "$f, guard set but a session is open: STOP" is 1 "false|true|1|0|0|afldb_owner"; done; endsess; mg r1-p4-gate-promote.sh; t "  ... after it ended: PASS" is 0 "in force"
su_w -c "CREATE ROLE wg_other LOGIN" -c "GRANT INSERT ON matches TO wg_other"; mg r1-p4-gate-promote.sh; t "  ... another login role that can write appeared: STOP" is 1 "afldb_owner,wg_other"; su_w -c "REVOKE INSERT ON matches FROM wg_other" -c "DROP ROLE wg_other"; unguard
wr() { OUT=$( (export R1_LIB_ONLY=1; . "$S/r1-m119-migrate.sh"; M_DB=$DB; M_HOST=127.0.0.1; M_PORT=$PORT; m119_writer "$ENVF" "$1") 2>&1); RC=$?; }
wr open; t "writer open: the login of .env works" is 0 "M119 RESULT WRITER OPEN"; wr refused; t "writer refused without a guard: STOP" is 1 "NOT refused"; g set 118 $HOLD; wr refused; t "writer refused with the guard: RESULT" is 0 "M119 RESULT WRITER REFUSED"; wr open; t "writer open with the guard: STOP" is 1 "cannot log in"
mainof() { sed -n '/^main() {/,$p' "$S/$1"; }
t "row 5a asks for the guard in backup and in apply, before the bracket, and again in the last look before the write" bash -c '[ "$(grep -c "m119_need_guard \"\$ENVF\" || exit 1" <<< "$1")" = 2 ] && grep -qF "\"m119_last_look \$HOLD_ID \$ENVF\"" <<< "$1"' _ "$(mainof r1-m119-migrate.sh)"
t "P4 asks for it before the host gate and the promote" bash -c 'a=$(grep -n "m119_guard" <<< "$1" | head -1 | cut -d: -f1); b=$(grep -n "host-gate --not-after" <<< "$1" | head -1 | cut -d: -f1); [ -n "$a" ] && [ "$a" -lt "$b" ]' _ "$(mainof r1-p4-gate-promote.sh)"
echo "-- 6. a failed migration, a successful one, activation, acceptance, rollback"
M=$WS/co/src/db/migrations/119_draftguru_gate_app_read.sql; cp "$M" "$RUN/119.ok"; echo "SELECT 1/0;" >> "$M"; OUT=$(mig); RC=$?; cp "$RUN/119.ok" "$M"
t "the migration fails under the guard: the runner exits non-zero and the ledger is still 118" [ "$([ $RC != 0 ] && echo bad)/$(ledger)" = bad/118 ]
g state; t "  ... state: SUSPENDED at 118, clear aborted permitted" is 0 "WG STATE SUSPENDED ledger=118" "permitted: clear aborted"
OUT=$(mig); RC=$?; t "the migration succeeds under the guard: afldb_owner does not need the suspended role" [ "$RC/$(ledger)" = 0/119 ]; K=$(tok); aged 180
( export R1_LIB_ONLY=1; . "$S/r1-m119-migrate.sh"; M_DB=$DB; M_HOST=127.0.0.1; M_PORT=$PORT; m119_dsn "$ENVF" AFLDB_BACKUP_DATABASE_URL afldb_backup && pg_dump -Fc -f "$RUN/b.dump" ) > "$RUN/dump.txt" 2>&1
t "  ... a full backup as afldb_backup works under the guard and does not carry it" bash -c '[ -s "$1/b.dump" ] && pg_restore -f "$1/b.sql" "$1/b.dump" && [ -s "$1/b.sql" ] && ! grep -q writer_guard "$1/b.sql"' _ "$RUN"; safe_rm "$RUN/b.dump" "$RUN/b.sql"
g state; t "committed, not promoted (activation failed): clear NOT PERMITTED" is 0 "WG clear: NOT PERMITTED: the database is at 119"
ev() { local x=${3:-$(date +%s)}; echo "wgev2:${1:-$NEW}:${2:-$INVN}:${4:-$(tok)}:${5:-$((x - 5))}:$x:$(printf a%.0s {1..64})"; }
g clear aborted "$K"; t "  ... clear aborted refused" is 1 "'aborted' needs ledger 118" "RECOVERY-DR5.md"
g clear accepted "$K" "$NEW" $INVN "$(ev)"; t "  ... clear accepted refused" is 1 "'accepted' needs ledger 119 with CAND running"; t "  ... guard kept" role "$ON"
link "$NEW"; g state; t "promoted, not restarted: clear NOT PERMITTED" is 0 "NOT PERMITTED: the ledger, the release link and the running service do not agree"; g clear accepted "$K" "$NEW" $INVN "$(ev)"; t "  ... refused" is 1 "running no"
serve_new; J=$F/releases/releases/$NEW/release.json; sed -i 's/119_draftguru/118_other/' "$J"; g clear accepted "$K" "$NEW" $INVN "$(ev)"; t "release.json names another head: refused" is 1 "does not record migration head 119"; sed -i 's/118_other/119_draftguru/' "$J"
g clear accepted "$K" "$NEW" $INVN "$(ev)"; t "serving CAND, but the host never recorded a status pass (acceptance failed): refused" is 1 "does not end with a status pass"
status_pass "$NEW" $INVN; g clear accepted "$K" "$NEW" $INVN; t "no evidence: refused" is 1 "evidence is missing or malformed"
unit "$NEW" $INVN "2 hours ago"; g clear accepted "$K" "$NEW" $INVN "$(ev "" "" $(( $(date +%s) - 3700 )))"; t "evidence older than an hour: refused" is 1 "stale"
unit "$NEW" $INVN "now"; g clear accepted "$K" "$NEW" $INVN "$(ev "" "" $(( $(date +%s) - 30 )))"; t "evidence from before the restart: refused" is 1 "stale"
unit "$NEW" $INVN "20 minutes ago"; g clear accepted "$K" "$NEW" $INVN "$(ev)"; t "the service has run for 20 minutes, so row 12 cannot have passed: refused" is 1 "cannot have passed for this start"; unit "$NEW" $INVN
g clear accepted "$K" "$NEW" $INVN "$(ev "" "" $(( $(date +%s) + 600 )))"; t "evidence from the future: refused" is 1 "stale"
g clear accepted "$K" "$NEW" $INVN "$(ev 3439bb3f3c5e-Another)"; t "evidence for another build: refused" is 1 "another release or restart"
g clear accepted "$K" "$NEW" $INVO "$(ev)"; t "another invocation given: refused" is 1 "not the running one"
status_pass "$NEW" $INVO; g clear accepted "$K" "$NEW" $INVN "$(ev)"; t "the host's last status pass is another invocation's: refused" is 1 "does not end with a status pass"; status_pass "$NEW" $INVN
su_w -c "ALTER ROLE afldb_import CONNECTION LIMIT 3"; g clear accepted "$K" "$NEW" $INVN "$(ev)"; t "the role's other attributes were changed meanwhile: refused" is 1 "INCONSISTENT"; su_w -c "ALTER ROLE afldb_import CONNECTION LIMIT -1"
su_w -c "UPDATE afldb_meta.schema_migrations SET name = '$FM.x' WHERE name = '$FM'" > /dev/null; g clear accepted "$K" "$NEW" $INVN "$(ev)"; t "a renamed migration at 119: refused" is 1 "'accepted' needs ledger 119"; su_w -c "UPDATE afldb_meta.schema_migrations SET name = '$FM' WHERE name = '$FM.x'" > /dev/null
A="clear accepted $K $NEW $INVN"
echo '{"PRIORITY":"3"}' > "$F/unit/journal.err"; g $A "$(ev)"; t "an error in the journal since the start, although the transcripts pass: refused" is 1 "NOT SHOWN row 15: 1 journal entries" "a check that passed earlier has failed since"; host_ok
: > "$F/unit/journal.denied"; g $A "$(ev)"; t "the journal cannot be read: refused, never taken as empty" is 1 "NOT SHOWN row 15: the journal of the service cannot be read"; host_ok
: > "$F/unit/journal.ctl"; g $A "$(ev)"; t "the control read of the journal is empty: refused" is 1 "cannot be read"; host_ok
printf '{"status":"degraded","database":"down"}\n503' > "$F/unit/health"; g $A "$(ev)"; t "health fails now, after an earlier pass: refused" is 1 "NOT SHOWN row 12"; host_ok
echo SomeOtherBuild > "$F/unit/build"; g $A "$(ev)"; t "the service answers with another build: refused" is 1 "NOT SHOWN row 13"; host_ok
cp "$F/releases/events.log" "$RUN/ev.keep"; echo '{"op":"rollback-start","id":"x"}' >> "$F/releases/events.log"; g $A "$(ev)"; t "a rollback was started after the last status pass: refused" is 1 "NOT SHOWN row 10"
seq 9000 | sed 's/.*/{"op":"build-start","id":"filler-entry-that-makes-the-log-long","n":&}/' >> "$F/releases/events.log"; g $A "$(ev)"; t "  ... also when half a megabyte of log follows it" is 1 "NOT SHOWN row 10"; cp "$RUN/ev.keep" "$F/releases/events.log"
cp "$F/unit/ActiveEnterTimestamp" "$RUN/ts.keep"; : > "$F/unit/ActiveEnterTimestamp"; g $A "$(ev)"; t "the start time of the service is empty: refused, not taken as midnight" is 1 "the start time of the service is unreadable"; cp "$RUN/ts.keep" "$F/unit/ActiveEnterTimestamp"
echo "/nonexistent/env (ignore_errors=no)" > "$F/unit/EnvironmentFiles"; g $A "$(ev)"; t "the service's environment file cannot be read: refused" is 1 "the port of the service cannot be read"; host_ok
echo 1 > "$F/unit/NRestarts"; g $A "$(ev)"; t "an automatic restart since the acceptance: refused" is 1 "running no"; echo 0 > "$F/unit/NRestarts"
t "  ... the guard stayed through all of these" role "$ON"
hook 'eval "$(declare -f wg_write | sed "1s/wg_write/wg_write0/")"; wg_write() { wg_psql <<< "UPDATE afldb_meta.schema_migrations SET name = '"'$FM.x' WHERE name = '$FM'"'"; wg_write0 "$@"; }' clear accepted "$K" "$NEW" $INVN "$(ev)"
t "the ledger changes between the look and the clear: the transaction refuses" is 1 "wg: the ledger changed" "still set"; t "  ... guard kept" role "$ON"; su_w -c "UPDATE afldb_meta.schema_migrations SET name = '$FM' WHERE name = '$FM.x'" > /dev/null
g set 119; t "set 119 on a guard that is there: complete, same token" is 0 "WG RESULT SET ledger=119 token=$K"
DD=dddddddddddddddddddddddddddddddd; link "$OLD"; unit "$OLD" $DD; status_pass "$OLD" $DD
g state; t "rolled back to 7d92042f at 119: clear NOT PERMITTED" is 0 "NOT PERMITTED: the database is at 119"
g clear accepted "$K" "$NEW" $INVN "$(ev)"; t "  ... clear accepted refused after the rollback" is 1 "The guard stays (RECOVERY-DR5.md)"; g clear aborted "$K"; t "  ... clear aborted refused after the rollback" is 1 "The guard stays (RECOVERY-DR5.md)"
g clear accepted "$K" "$OLD" $DD "$(ev "$OLD" $DD)"; t "  ... not even with evidence for 7d92042f" is 1 "The guard stays"; t "  ... guard kept" role "$ON"
serve_new; status_pass "$NEW" $INVN; g clear accepted "$K" "$NEW" $INVN "$(ev)"; t "rolled forward and accepted: RESULT CLEARED" is 0 "WG RESULT CLEARED (accepted) ledger=119" "host: row 13" "owner's statement, which the host cannot check: row 11"; t "  ... role open, no marker" role "$OFF"
wr open; t "  ... the writer works again" is 0 "WRITER OPEN"
g set 119; t "set 119 with CAND serving (before a rollback after a clear): complete" is 0 "WG RESULT SET ledger=119"; unguard
link "$OLD"; echo failed > "$F/unit/ActiveState"; g state; t "119, 7d92042f, guard absent: DANGER, exit 4" is 4 "WG DANGER"; g set 119; t "  ... set 119 works while the service is down" is 0 "RECORD the service is not shown" "WG RESULT SET ledger=119"
serve_old; unguard; sess $IMP 120; g set 119; t "119, 7d92042f, a session open: the login is suspended at once and the run ends HELD" is 3 "RECORD 1 session(s) are open" "WG HELD"; t "  ... suspended" role "$ON"; t "  ... the session was not ended" alive; endsess; g set 119; t "  ... complete after it ended" is 0 "WG RESULT SET"
echo "-- 6b. the script's own main"; export WGT_MAIN=1
g state; t "main state" is 0 "== R1 WRITER GUARD state" "WG STATE SUSPENDED"; g set 118; t "main set 118 without a hold id: usage, exit 2" is 2 "WG STOP usage"; g set 119 x; t "main set 119 with an argument: usage" is 2 "WG STOP usage"; g lift; t "main lift without a token and a decision: usage" is 2 "WG STOP usage"; g takeover x; t "main takeover without its four words: usage" is 2 "WG STOP usage"; g clear; t "main clear without arguments: usage" is 1 "WG STOP usage"
unset WGT_MAIN; clean; export WGT_MAIN=1; g set 118 $HOLD; t "main set 118" is 0 "WG RESULT SET"; g clear aborted "$(tok)"; t "main clear aborted" is 0 "WG RESULT CLEARED"; unset WGT_MAIN; OUT=$(mig); g set 119; t "back at 119 with the guard" role "$ON"
echo "-- 7. the evidence step"
SIT=$RUN/sit; mkdir -p "$SIT/s9-promote"; B=${NEW#*-}
mkev() { local z; z=$(date -u -d '32 minutes ago' +%FT%TZ); printf '== R1 P5 %s\nx %s\ninvocation = %s\nP5 RESULT ACCEPT PASS (1-5)\n' "$z" "$NEW" $INVN > "$SIT/acc-p5.txt"
  printf '== R1 rawhead check %s unaccepted=none\nRAWHEAD SERVING-BEFORE release=%s invocation=%s\nRAWHEAD RESULT check PASS\nRAWHEAD SERVING-AFTER release=%s invocation=%s\n' "$z" "$NEW" $INVN "$NEW" $INVN > "$SIT/acc-rawhead.txt"
  { echo "== R1 P6 $z release $NEW invocation $INVN since x"; for i in 0 1 2 3; do echo "tick $i $(date -u -d "$((31 - 10 * i)) minutes ago" +%FT%TZ) ActiveState=active NRestarts=0 InvocationID=$INVN MemoryCurrent=1 cwd=x"; done; echo 'P6 RESULT OBSERVATION PASS (4 ticks)'; } > "$SIT/acc-p6.txt"
  printf '== R1 S9 %s base x (live) serving %s evidence y\nS9 RESULT PASS\n' "$z" "$B" > "$SIT/s9-promote/s9.txt"; printf 'BROWSER CONFIG origin=https://beta.afldb.com mode=live out=x\nVERDICT PASS 12/12 (screenshots in x)\n' > "$SIT/acc-browser.txt"; echo 'JOURNAL PASS rc=0 entries=0' > "$SIT/acc-journal.txt"; }
aged 400; KT=$(tok); SI=$(since); mkev; g evidence "$SIT" "$NEW" $INVN $KT $SI; E=$(sed -n 's/^WG EVIDENCE //p' <<< "$OUT"); t "six passing transcripts: evidence printed" is 0 "WG EVIDENCE wgev2:$NEW:$INVN:$KT:"
serve_new; status_pass "$NEW" $INVN; g clear accepted "$(tok)" "$NEW" $INVN "$E"; t "  ... and clear accepts exactly that evidence" is 0 "WG RESULT CLEARED (accepted)"
for f in acc-p5 acc-rawhead acc-p6 s9-promote/s9 acc-browser acc-journal; do mkev; safe_rm "${SIT:?}/${f:?}.txt"; g evidence "$SIT" "$NEW" $INVN $KT $SI; t "evidence without $f.txt: refused" is 1 "is missing"; done
mkev; echo "P5 RESULT FAIL: ROLLBACK TRIGGER" >> "$SIT/acc-p5.txt"; g evidence "$SIT" "$NEW" $INVN $KT $SI; t "a failure after the pass line: refused" is 1 "not a pass"
mkev; sed -i '1i P6 RESULT 2 tick(s) not OK' "$SIT/acc-p6.txt"; g evidence "$SIT" "$NEW" $INVN $KT $SI; t "a failure BEFORE the pass line, in one file: refused, contradictory" is 1 "contradicts itself"
for x in 's/^tick 3/tick 0/|tick 0 twice and no tick 3' 's/^tick 1 \(.*\)NRestarts=0/tick 1 \1NRestarts=1/|a tick after a restart' 's/^\(tick 3 \)[^ ]*/\1'"$(date -u -d '25 minutes ago' +%FT%TZ)"'/|ticks that do not span half an hour' 's/^tick 2 \(.*\)ActiveState=active/tick 2 \1ActiveState=failed/|a tick that was not active'; do
  mkev; sed -i "${x%%|*}" "$SIT/acc-p6.txt"; g evidence "$SIT" "$NEW" $INVN $KT $SI; t "${x#*|}: refused" is 1 "four good ticks"; done
mkev; sed -i '/^tick 3/d' "$SIT/acc-p6.txt"; g evidence "$SIT" "$NEW" $INVN $KT $SI; t "only three ticks, although the result line passes (incomplete): refused" is 1 "four good ticks"
mkev; sed -i "s/^tick 2 \(.*\)$INVN/tick 2 \1$INVO/" "$SIT/acc-p6.txt"; g evidence "$SIT" "$NEW" $INVN $KT $SI; t "one tick from another start of the service: refused" is 1 "four good ticks"
mkev; sed -i "s/SERVING-AFTER release=$NEW/SERVING-AFTER release=3439bb3f3c5e-Another/" "$SIT/acc-rawhead.txt"; g evidence "$SIT" "$NEW" $INVN $KT $SI; t "the raw-head check ended on another build: refused" is 1 "does not name RAWHEAD SERVING-AFTER"
mkev; sed -i "s/SERVING-BEFORE release=$NEW invocation=$INVN/SERVING-BEFORE release=$NEW invocation=$INVO/" "$SIT/acc-rawhead.txt"; g evidence "$SIT" "$NEW" $INVN $KT $SI; t "the raw-head check began before a restart: refused" is 1 "does not name RAWHEAD SERVING-BEFORE"
mkev; sed -i "s/serving $B /serving Another /" "$SIT/s9-promote/s9.txt"; g evidence "$SIT" "$NEW" $INVN $KT $SI; t "the public checks of another build: refused" is 1 "does not name serving"
mkev; sed -i "s/^== R1 P6 [^ ]*/== R1 P6 $(date -u -d '5 hours ago' +%FT%TZ)/" "$SIT/acc-p6.txt"; g evidence "$SIT" "$NEW" $INVN $KT $SI; t "an old run in a file copied just now: refused by the time the run printed" is 1 "started more than 4 hours ago"
mkev; sed -i "s/^== R1 S9 [^ ]*/== R1 S9 $(date -u -d '40 minutes ago' +%FT%TZ)/" "$SIT/s9-promote/s9.txt"; g evidence "$SIT" "$NEW" $INVN $KT $SI; t "public checks from before the last acceptance run, copied just now: refused" is 1 "started before the last acceptance run"
mkev; sed -i '/^== R1 P5/d' "$SIT/acc-p5.txt"; g evidence "$SIT" "$NEW" $INVN $KT $SI; t "a transcript without its own start line: refused" is 1 "does not show one start time"
mkev; sed -i 's#12/12#11/12#' "$SIT/acc-browser.txt"; g evidence "$SIT" "$NEW" $INVN $KT $SI; t "browser 11 of 12: refused" is 1 "not a pass"
mkev; echo "JOURNAL FAIL rc=0 entries=3" > "$SIT/acc-journal.txt"; g evidence "$SIT" "$NEW" $INVN $KT $SI; t "journal with entries: refused" is 1 "not a pass"
mkev; touch -d '10 minutes ago' "$SIT/acc-browser.txt"; g evidence "$SIT" "$NEW" $INVN $KT $SI; t "a transcript saved before the last run of row 10 (perhaps before a restart): refused" is 1 "older than acc-p5.txt"
mkev; g evidence "$SIT" "$NEW" $INVO $KT $SI; t "transcripts of another restart: refused" is 1 "does not name"
mkev; touch -d '5 hours ago' "$SIT/acc-p6.txt"; g evidence "$SIT" "$NEW" $INVN $KT $SI; t "a transcript older than 4 hours: refused" is 1 "more than 4 hours old"
mkev; sed -i "s/^tick 3 [^ ]*/tick 3 $(date -u -d "$(sed -n 's/^tick 0 \([^ ]*\).*/\1/p' "$SIT/acc-p6.txt") + 1799 seconds" +%FT%TZ)/" "$SIT/acc-p6.txt"; g evidence "$SIT" "$NEW" $INVN $KT $SI; t "R8-03: ticks one second short of the half hour: refused" is 1 "four good ticks"
mkev; g evidence "$SIT" "$NEW" $INVN $KT "$(date -u -d '20 minutes ago' +%FT%TZ)"; t "R8-03: transcripts from before this suspension: refused" is 1 "started before this suspension"
echo "-- 8. R8-03: the acceptance belongs to this suspension, and is looked at twice"
at119() { clean; g set 118 $HOLD; OUT=$(mig); aged "${1:-60}"; serve_new; status_pass "$NEW" $INVN; K=$(tok); }   # 119, CAND serving since 40 minutes, accepted, suspended
A9() { g clear accepted "$K" "$NEW" $INVN "$(ev "$@")"; }
at119; A9; t "control: accepted since this suspension: CLEARED, after a second look" is 0 "the last look agrees with the first" "WG RESULT CLEARED (accepted)"
g set 119; K2=$(tok); t "suspended again after the clear: a new token" [ "$K" != "$K2" ]; K=$K2; A9; t "  ... the acceptance of before does not lift it (its status pass is older)" is 1 "STOP"; t "  ... guard kept" role "$ON"
aged 35; status_pass "$NEW" $INVN "$(date -u -d '38 minutes ago' +%FT%T.000Z)"; A9; t "a status pass from before this suspension: refused" is 1 "NOT SHOWN row 10" "not from after this suspension"
status_pass "$NEW" $INVN; A9 "" "" "" "$(printf 0%.0s {1..32})"; t "evidence made for another suspension: refused" is 1 "another suspension"
A9 "" "" "" "" "$(date -d '37 minutes ago' +%s)"; t "an acceptance begun before this suspension: refused" is 1 "began before this suspension"
aged 20; A9; t "a suspension younger than the observation: refused" is 1 "his suspension is 20 minutes old"
aged 60; safe_rm "$F/releases/.r1-serving.lock"; A9; t "no serving lock on the host: refused" is 1 "serving lock"; ln -s "$F/releases/x" "$F/releases/.r1-serving.lock"; A9; t "a link in its place: refused" is 1 "serving lock"; mkdir -p "$F/n"; : > "$F/n/l"; mv -T "$F/n/l" "$F/releases/.r1-serving.lock"
exec 4< "$F/releases/.r1-serving.lock"; flock 4; A9; t "while a promotion or rollback holds the lock: refused" is 1 "a promotion, a rollback, a clear or a lift is running"; exec 4<&-; t "  ... guard kept through all of these" role "$ON"
REST='printf "%032d" 7 > "$F/unit/InvocationID"'; BK='ln -sfn releases/7d92042fd110-XWruOm_9nLCSMY8nGPqYU "$F/releases/current"'
L2='eval "$(declare -f wg_host_accept | sed "1s/wg_host_accept/wha0/")"; wg_host_accept() { wha0 "$@" || return 1; '   # the first look passes, then something happens before the second
hook "$L2 $REST; }" clear accepted "$K" "$NEW" $INVN "$(ev)"; t "the service is restarted between the two looks: refused" is 1 "the last look differs from the first"; t "  ... guard kept" role "$ON"; serve_new
hook "$L2 $BK; }" clear accepted "$K" "$NEW" $INVN "$(ev)"; t "the link goes back between the two looks: refused" is 1 "the last look differs from the first"; serve_new
hook "$L2"' echo 1 > "$F/unit/journal.err"; }' clear accepted "$K" "$NEW" $INVN "$(ev)"; t "an error reaches the journal between the two looks: refused" is 1 "the last look no longer shows an accepted release"; t "  ... guard kept" role "$ON"; host_ok
W0='eval "$(declare -f wg_write | sed "1s/wg_write/wg_write0/")"; n=0; wg_write() { n=$((n+1)); wg_write0 "$@" || return 1; [ $n != 1 ] || { '
# C8 r10 (R9-03): the journal after the last request, directly before the write and directly after it; the release's own record (its migration head) in both comparisons
RJ=$F/releases/releases/$NEW/release.json; cp "$RJ" "$RUN/rj.ok"; HD='sed -i s/119_draftguru/118_draftguru/ "$F/releases/releases/3439bb3f3c5e-WGfixtureBuild00000001/release.json"'; EJ='echo 1 > "$F/unit/journal.err"'; again9() { host_ok; cp "$RUN/rj.ok" "$RJ"; serve_new; K=$(tok); aged; status_pass "$NEW" $INVN; }
safe_rm "$RUN/hc"; hook 'eval "$(declare -f wg_http | sed "1s/wg_http/wh0/")"; wg_http() { echo x >> "$RUN/hc"; [ "$(wc -l < "$RUN/hc")" != 12 ] || '"$EJ"'; wh0 "$@"; }' clear accepted "$K" "$NEW" $INVN "$(ev)"; t "R9-03: an error during the very last request, same start: refused" eval 'is 1 "(seen only after the requests)" "the last look no longer shows an accepted release" && [ "$(wc -l < "$RUN/hc")" = 12 ]'; t "  ... guard kept" role "$ON"; again9
hook 'eval "$(declare -f wg_serving | sed "1s/wg_serving/ws0/")"; n=0; wg_serving() { n=$((n+1)); [ $n != 2 ] || '"$EJ"'; ws0; }' clear accepted "$K" "$NEW" $INVN "$(ev)"; t "R9-03: an error after the last request and before the write: refused" is 1 "the last look no longer shows an accepted release: 1 journal entries"; t "  ... guard kept" role "$ON"; again9
hook "$L2 $HD; }" clear accepted "$K" "$NEW" $INVN "$(ev)"; t "R9-03: the release's own record names another migration head at the last look: refused" is 1 "the last look differs from the first"; t "  ... guard kept" role "$ON"; again9
for x in "$EJ|an error in the journal|shows an error directly after the change" ': > "$F/unit/journal.denied"|an unreadable journal|the journal of the service cannot be read' "$HD|another migration head|migration head ?"; do IFS='|' read -r x1 x2 x3 <<< "$x"
  hook "$W0 $x1; }; }" clear accepted "$K" "$NEW" $INVN "$(ev)"; t "R9-03: $x2 in the moment of the commit: the same run suspends the role again" is 3 "WG RE-SUSPENDING" "$x3" "WG HELD RE-SUSPENDED"; t "  ... suspended" role "$ON"; again9; done
for x in "$REST|restarted" "$BK|rolled back" 'echo failed > "$F/unit/ActiveState"|failed'; do
  hook "$W0 ${x%|*}; }; }" clear accepted "$K" "$NEW" $INVN "$(ev)"; t "the service is ${x##*|} in the moment of the commit: the same run suspends the role again" is 3 "WG RE-SUSPENDING" "WG HELD RE-SUSPENDED"; t "  ... suspended, with a new token" eval 'role "$ON" && [ "$(tok)" != "$K" ]'
  serve_new; K=$(tok); A9; t "  ... and the old acceptance does not clear it" is 1 "STOP"; aged; status_pass "$NEW" $INVN; done
sess_open='as_=1; PGPASSWORD=$WGT_PW PGAPPNAME='$TAG'-slip psql -X -q -h 127.0.0.1 -p "$WG_PORT" -U afldb_import -d "$WG_DB" -c "SELECT pg_sleep(8)" > /dev/null 2>&1 & sleep 1;'
export WGT_PW; WGT_PW=$( ( export R1_LIB_ONLY=1; . "$S/r1-m119-migrate.sh"; M_DB=$DB; M_HOST=127.0.0.1; M_PORT=$PORT; m119_dsn "$ENVF" $IMP afldb_import; printf %s "$PGPASSWORD" ) )
hook "WG_POLLS=2; $W0 $REST; $sess_open }; }" clear accepted "$K" "$NEW" $INVN "$(ev)"; unset WGT_PW; t "  ... a job logged in during those moments: HELD, and it is named as still able to write" is 3 "WG HELD RE-SUSPENDED" "can still write"; t "  ... suspended" role "$ON"
sleep 9; quiet; serve_new; aged; status_pass "$NEW" $INVN; K=$(tok)
hook "$W0 $REST; kill -9 \$\$; }; }" clear accepted "$K" "$NEW" $INVN "$(ev)"; t "killed directly after the commit, with the service restarted: no last line" bash -c '! grep -qE "^WG (RESULT|HELD|STOP)" <<< "$1"' _ "$OUT"; t "  ... the role is open (this cannot be closed from outside the database)" role "$OFF"
g state; t "  ... state says so: DANGER, exit 4" is 4 "WG DANGER the last clear or lift was cut"; g set 119; t "  ... set 119: suspended again" is 0 "WG RESULT SET ledger=119"; g state; t "  ... state is quiet again" is 0 "WG STATE SUSPENDED"
serve_new; aged; status_pass "$NEW" $INVN; K=$(tok); hook 'trap "" PIPE; eval "$(declare -f wg_write | sed "1s/wg_write/wg_write0/")"; wg_write() { kill -HUP $$; kill -TERM $$; wg_write0 "$@"; }' clear accepted "$K" "$NEW" $INVN "$(ev)"; t "the terminal closes (HUP, TERM) at the write: the run finishes and confirms" is 0 "WG RESULT CLEARED (accepted)"
g state; t "  ... no danger is reported" is 0 "WG STATE OPEN"
g set 119; link aaaaaaaaaaaa-Foreign; g state; t "a serving release that nobody knows, guard set: may not go on" is 0 "may go on: no"; serve_new
echo "-- 8b. at 119 another way to write does not stop the suspension; it ends HELD and the rollback waits (independent review, MED-2)"
at119; g clear accepted "$K" "$NEW" $INVN "$(ev)"; su_w -c "CREATE ROLE wg_alias LOGIN IN ROLE afldb_import"; g set 119; t "a member of the role: suspended all the same, HELD" eval 'is 3 "wg_alias" "WG HELD the role is suspended, but the state is not clean" && role "$ON"'; mg r1-rollback.sh; t "  ... the rollback's check refuses" is 1 "not in force"
su_w -c "REVOKE afldb_import FROM wg_alias" -c "DROP ROLE wg_alias" > /dev/null; g set 119; t "  ... after the written step: SET" is 0 "WG RESULT SET ledger=119"; K=$(tok); aged; status_pass "$NEW" $INVN; g clear accepted "$K" "$NEW" $INVN "$(ev)"
su_w -c "CREATE ROLE wg_other LOGIN" -c "GRANT INSERT ON matches TO wg_other"; g set 119; t "another login that can write: suspended all the same, HELD" eval 'is 3 "wg_other" "not clean" && role "$ON"'; su_w -c "REVOKE INSERT ON matches FROM wg_other" -c "DROP ROLE wg_other" > /dev/null; g set 119; t "  ... then SET" is 0 "WG RESULT SET ledger=119"
aged; status_pass "$NEW" $INVN; K=$(tok); hook 'eval "$(declare -f wg_host_accept | sed "1s/wg_host_accept/wha0/")"; n=0; wg_host_accept() { local r=0; wha0 "$@" || r=1; if [ -e "$RUN/looked" ]; then printf "%032d" 7 > "$F/unit/InvocationID"; else : > "$RUN/looked"; fi; return $r; }' clear accepted "$K" "$NEW" $INVN "$(ev)"
t "restarted DURING the second look's requests: seen before the change, refused (MED-3)" is 1 "the last look differs from the first"; t "  ... never enabled" role "$ON"; serve_new
mkdir -p "$F/n"; mv -T "$F/releases/.r1-serving.lock" "$F/n/kept"; printf 'x\n' > "$F/guard/lift-LIFT-0.txt"; g lift "$K" LIFT-0; t "lift on a host without a serving lock: it makes one and holds it" eval 'is 1 "does not name exactly" && [ -f "$F/releases/.r1-serving.lock" ] && [ "$(stat -c "%h %a" "$F/releases/.r1-serving.lock")" = "1 600" ] && ! ls "$F/releases/.r1-serving.lock."* 2> /dev/null'; safe_rm "$F/guard/lift-LIFT-0.txt"
echo "-- 9. a later candidate takes the suspension over"
SU9=aaaabbbbcccc; SB=$SU9-SuccessorBuild000001; mkdir -p "$F/releases/releases/$SB"; sed "s/$NEW/$SB/" "$F/releases/releases/$NEW/release.json" > "$F/releases/releases/$SB/release.json"; INS=cccccccccccccccccccccccccccccccc
SX="WG_REL=$SU9; WG_PRED=3439bb3f3c5e;"; s9() { hook "$SX ${H9:-}" "$@"; }; T9() { s9 takeover "${1:-$K}" "${2:-3439bb3f3c5e}" "${3:-$SU9}" "${4:-TK-0001}"; }
clean; g set 118 $HOLD; OUT=$(mig); K=$(tok); aged 600; S0=$(since); C0=$(comment)
g takeover "$K" 3439bb3f3c5e $SU9 TK-0001; t "this packet's own script names no predecessor: refused" is 1 "names no predecessor"
s9 state; t "the later script sees the predecessor's suspension: may not go on" is 3 "WG STATE PREDECESSOR" "may go on: no" "takeover $K"
s9 set 119; t "  ... set does not replace it" is 1 "use takeover"; s9 clear accepted "$K" "$SB" $INS "$(ev "$SB" $INS)"; t "  ... clear does not lift it" is 1 "WG STOP"; t "  ... marker untouched" [ "$C0" = "$(comment)" ]
T9 "" aaaaaaaaaaaa; t "another predecessor typed: refused" is 1 "is reviewed for"; T9 "" "" dddddddddddd; t "another successor typed: refused" is 1 "is reviewed for"; T9 "$(printf 0%.0s {1..32})"; t "another token: refused" is 1 "token is not the one given"
H9='WG_PRED=dddddddddddd;' T9 "" dddddddddddd; t "a packet for another predecessor: refused" is 1 "no intact suspension"
su_w -c "COMMENT ON ROLE afldb_import IS '${C0}x'" > /dev/null; T9; t "a damaged marker: refused" is 1 "no intact suspension"; su_w -c "COMMENT ON ROLE afldb_import IS '$C0'" > /dev/null
su_w -c "ALTER ROLE afldb_import CONNECTION LIMIT 3" > /dev/null; T9; t "role drift: refused" is 1 "no intact suspension"; su_w -c "ALTER ROLE afldb_import CONNECTION LIMIT -1" > /dev/null
su_w -c "ALTER ROLE afldb_import LOGIN" > /dev/null; T9; t "lifted by hand: refused" is 1 "no intact suspension"; su_w -c "ALTER ROLE afldb_import NOLOGIN" > /dev/null
H9='WG_SYSID=1;' T9; t "another cluster: refused" is 1 "not the expected database"; su_w -c "UPDATE afldb_meta.schema_migrations SET name = '$FM.x' WHERE name = '$FM'" > /dev/null; T9; t "another ledger: refused" is 1 "ledger is not the 119 state"; su_w -c "UPDATE afldb_meta.schema_migrations SET name = '$FM' WHERE name = '$FM.x'" > /dev/null
link aaaaaaaaaaaa-Foreign; T9; t "an unknown release serves: refused" is 1 "neither 7d92042f nor a build of the predecessor"; serve_old; sess $OWN 60; T9; t "a migration may be running: refused" is 1 "afldb_owner has a session"; endsess
exec 4< "$F/releases/.r1-serving.lock"; flock 4; T9; t "while a promotion or rollback runs: refused" is 1 "serving lock"; exec 4<&-; NODB=1; ipg stop > /dev/null 2>&1; printf '%s\n' "$SX" > "$RUN/hook.sh"; OUT=$(WGT_HOOK=$RUN/hook.sh bash "$RUN/g.sh" takeover "$K" 3439bb3f3c5e $SU9 TK-0001 < /dev/null 2>&1); RC=$?; unset NODB; pgstart > /dev/null 2>&1; t "the database does not answer: refused" is 1 "the suspension stays as it is"
t "  ... through all of these the marker and the login are as before" eval '[ "$C0" = "$(comment)" ] && role "$ON"'
# C8 r10 (R9-04, R9-05): the link alone is not the serving release
down4() { # CASE: the service of the linked release does not run from it, in one of the ways an outage shows
  case $1 in stopped) echo inactive > "$F/unit/ActiveState"; echo 0 > "$F/unit/MainPID";; "runs from another directory") ln -sfn "$F/releases/releases/$NEW" "$F/proc/4242/cwd";; "failed to start") echo failed > "$F/unit/ActiveState"; echo 0 > "$F/unit/MainPID";; "was restarted by systemd") echo 1 > "$F/unit/NRestarts";; esac; }
for x in stopped "runs from another directory" "failed to start" "was restarted by systemd"; do down4 "$x"; T9; t "R9-04: takeover while the service $x: refused" is 1 "a takeover needs the release that really serves" "running from it: no"; serve_old; done; t "  ... marker and login as before" eval '[ "$C0" = "$(comment)" ] && role "$ON"'
H9='wg_write() { kill -9 $$; };' T9; t "killed before the write: the predecessor's marker, suspended" eval '[ "$C0" = "$(comment)" ] && role "$ON"'
H9="$P0"' wg_psql() { case "$*" in *marker=afldb*) cat > "$RUN/take.sql"; wg_psql0 "$@" < "$RUN/take.sql";; *) wg_psql0 "$@";; esac; }; '"$K9;" T9; t "killed after the write: the new marker, suspended" eval '[[ "$(comment)" == *"release=$SU9 token=$K set=$S0 "*" from=3439bb3f3c5e taken="*" decision=TK-0001" ]] && role "$ON"'
t "  ... the statement that ran holds no LOGIN" bash -c 'grep -q "COMMENT ON ROLE" "$1" && ! grep -qE "ALTER ROLE| LOGIN" "$1"' _ "$RUN/take.sql"
T9; t "  ... repeated: ALREADY, the same token" is 0 "WG RESULT TAKEOVER ALREADY token=$K"; C1=$(comment); T9 "" "" "" TK-0009; t "  ... repeated under another decision: refused" is 1 "under another decision (TK-0001)"; T9; t "  ... repeated again: nothing written" eval 'is 0 ALREADY "WG SERVING the service runs from" && [ "$C1" = "$(comment)" ]'
# C8 r11 (review R9-04): an adopted suspension is not a healthy release
for x in stopped "runs from another directory" "failed to start" "was restarted by systemd"; do down4 "$x"; T9; t "R9-04: repeated while the service $x: HELD, not a result" eval 'is 3 "WG HELD TAKEOVER ALREADY token=$K" "still suspended" "NOT shown to run" && ! grep -q "^WG RESULT" <<< "$OUT" && [ "$C1" = "$(comment)" ] && role "$ON"'; serve_old; done; T9; t "  ... and with the service back: ALREADY" is 0 "WG RESULT TAKEOVER ALREADY"
g state; t "the predecessor's script no longer knows it, and does not open it" is 4 "WG STATE INCONSISTENT"; g clear accepted "$K" "$NEW" $INVN "$(ev)"; t "  ... its clear refuses" is 1 "WG STOP"
pgstop9() { ipg stop > /dev/null 2>&1; pgstart > /dev/null 2>&1; }; pgstop9; s9 state; t "after a restart of the database: SUSPENDED, the successor's" is 0 "WG STATE SUSPENDED ledger=119" "from=3439bb3f3c5e"
link "$SB"; unit "$SB" $INS; echo failed > "$F/unit/ActiveState"; s9 state; t "the successor does not start: clear NOT PERMITTED" is 0 "running=no" "NOT PERMITTED"; serve_old; s9 state; t "  ... rolled back to 7d92042f: still suspended" is 0 "WG STATE SUSPENDED" "NOT PERMITTED"
link "$SB"; unit "$SB" $INS; echo "${SB#*-}" > "$F/unit/build"; status_pass "$SB" $INS "$(date -u -d '1 minute ago' +%FT%T.000Z)"; s9 clear accepted "$K" "$SB" $INS "$(ev "$SB" $INS)"; t "the successor serves, accepted before the takeover: refused" is 1 "WG STOP"; t "  ... suspended" role "$ON"
su_w -c "COMMENT ON ROLE afldb_import IS '$(comment | sed "s/ taken=[^ ]*/ taken=$(date -u -d '50 minutes ago' +%FT%TZ)/")'" > /dev/null; status_pass "$SB" $INS
s9 clear aborted "$K"; t "  ... clear aborted: refused" is 1 "WG STOP"; s9 clear accepted "$K" "$SB" $INS "$(ev "$SB" $INS)"; t "accepted since the takeover, with the owner's command and the first token: CLEARED" is 0 "WG RESULT CLEARED (accepted) ledger=119 release=$SB"; t "  ... role open, no marker" role "$OFF"
clean; g set 118 $HOLD; OUT=$(mig); K=$(tok); H9="$W0 $REST; }; };" T9; t "R9-04: the service changes in the moment of the takeover: suspended, HELD, and named" eval 'is 3 "WG HELD taken over and still suspended, but the running service changed" && role "$ON"'
clean; g set 118 $HOLD; OUT=$(mig); K=$(tok); link "$NEW"; unit "$NEW" $INVN; T9; t "taken over while the predecessor's build serves" is 0 "TAKEOVER DONE"; su_w -c "INSERT INTO afldb_meta.schema_migrations (name, checksum, duration_ms) SELECT '120_successor_fixture.sql', checksum, 0 FROM afldb_meta.schema_migrations WHERE name = '119_draftguru_gate_app_read.sql'" > "$RUN/ins.txt" 2>&1
NX=$(su_ -c "SELECT encode(sha256(convert_to(string_agg(name, E'\n' ORDER BY name COLLATE \"C\") || E'\n', 'UTF8')), 'hex') FROM afldb_meta.schema_migrations"); H20="WG_HEAD=120; WG_LX=120_successor_fixture.sql; WG_NX=$NX; WG_SX=$(su_ -c "SELECT checksum FROM afldb_meta.schema_migrations WHERE name = '120_successor_fixture.sql'");"
H9=$H20 s9 state; t "a successor with its own migration: its ledger is recognised, the predecessor's build is behind it" is 0 "WG STATE SUSPENDED ledger=120 release-head=119"; H9=$H20 s9 clear accepted "$K" "$NEW" $INVN "$(ev)"; t "  ... no clear for the predecessor's build" is 1 "'accepted' needs ledger 120"; H9="$H20 WG_SX=x;" s9 state; t "  ... another checksum of that migration: an unknown ledger" is 0 "ledger=other" "may go on: no"
echo "-- 10. the emergency lift: only with the owner's file, for exactly this suspension, once"
clean; g set 118 $HOLD; OUT=$(mig); K=$(tok); D=$F/guard/lift-LIFT-1.txt; UN=$(date -u -d '+5 hours' +%FT%TZ)
say() { safe_rm "$D"; printf 'I LIFT release=%s token=%s ledger=%s serving=%s decision=%s until=%s\n' "${1:-3439bb3f3c5e}" "${2:-$K}" "${3:-119}" "${4:-$OLD}" "${5:-LIFT-1}" "${6:-$UN}" > "$D"; }
G10() { g lift "${1:-$K}" "${2:-LIFT-1}"; }
G10; t "no decision file: nothing is lifted" is 1 "without the owner's written decision nothing is lifted"
say; G10 "$(printf 0%.0s {1..32})"; t "another token: refused" is 1 "nothing is lifted"
for x in "aaaaaaaaaaaa|another release" "|00000000000000000000000000000000|another suspension" "||118|another ledger" "|||$NEW|another serving release" "||||LIFT-2|another decision"; do IFS='|' read -r -a a <<< "${x%|*}"; say "${a[@]}"; G10; t "the file names ${x##*|}: refused" is 1 "does not name exactly"; done
say; echo x >> "$D"; G10; t "a second line in the file: refused" is 1 "does not name exactly"; say "" "" "" "" "" "$(date -u -d '-1 hour' +%FT%TZ)"; G10; t "an end in the past: refused" is 1 "not within the next 7 days"; say "" "" "" "" "" "$(date -u -d '+8 days' +%FT%TZ)"; G10; t "an end after more than 7 days: refused" is 1 "not within the next 7 days"
say; touch -d '61 minutes ago' "$D"; G10; t "a decision older than an hour: refused" is 1 "older than an hour"; say; safe_rm "$F/guard/x"; mv "$D" "$F/guard/x"; ln -s "$F/guard/x" "$D"; G10; t "a link in place of the file: refused" is 1 "no decision file"; mv -T "$F/guard/x" "$D"; safe_rm "$D"
for x in stopped "runs from another directory" "failed to start" "was restarted by systemd"; do say; down4 "$x"; G10; t "R9-05: lift while the service $x: refused, the file unused" eval 'is 1 "There is no lift for an outage" && [ -f "$D" ]'; serve_old; done
say; touch -d '+10 minutes' "$D"; G10; t "R9-05: a decision file dated in the future: refused, unused" eval 'is 1 "dated in the future" && [ -f "$D" ]'; touch -d '+3 days' "$D"; G10; t "  ... also days ahead" is 1 "dated in the future"
say "" "" "" "" "" "$(date -u -d '+4 seconds' +%FT%TZ)"; hook 'eval "$(declare -f wg_hist | sed "1s/wg_hist/wh1/")"; wg_hist() { wh1 "$@" || return 1; case $1 in LIFTING*) sleep 5;; esac; }' lift "$K" LIFT-1; t "R9-05: the decision expires between the check and the write: the transaction itself refuses" eval 'is 1 "the decision has expired" "still suspended" && role "$ON"'
say "" "" "" "" "" "$(date -u -d '+5 seconds' +%FT%TZ)"; hook "$W0 sleep 6; }; }" lift "$K" LIFT-1; t "R9-05: it expires after the commit: suspended again" eval 'is 3 "the decision expired while" "WG HELD RE-SUSPENDED" && role "$ON"'; K=$(tok)
# C8 r11 (review R10-03): the end is looked at again directly before the commit, so a run that is killed afterwards leaves no role open past its decision
say "" "" "" "" "" "$(date -u -d '+5 seconds' +%FT%TZ)"; hook 'eval "$(declare -f wg_write | sed "1s/wg_write/wg_write0/")"; wg_write() { local b="$1 SELECT pg_sleep(7);"; shift; wg_write0 "$b" "$@"; kill -9 $$; }' lift "$K" LIFT-1; t "R10-03: the decision expires between the change and the commit, and the run is killed: the role was never opened" role "$ON"
# C8 r12 (review R11-02): an answer that was lost is not a refusal, and the end can still pass between the last look and the commit
say; hook "$P0"' wg_psql() { case "$*" in *marker=afldb*) cat > /dev/null; echo "server closed the connection unexpectedly" >&2; return 2;; *) wg_psql0 "$@";; esac; }' lift "$K" LIFT-1; t "R11-02: the connection ends without an answer, the role reads suspended: UNKNOWN, exit 4, with the steps, and no WG STOP" eval 'is 4 "WG UNKNOWN the connection ended without an answer" "RECONCILE" "POSSIBLY OPEN" "the decision file is used up" && ! grep -q "^WG STOP" <<< "$OUT" && grep -q "^WG UNKNOWN" <<< "$(tail -n 1 <<< "$OUT")"'; t "  ... nothing arrived: suspended, the same token, the file used up" eval 'role "$ON" && [ "$(tok)" = "$K" ] && [ ! -e "$D" ]'
say; hook "$P0"' wg_psql() { case "$*" in *marker=afldb*) cat > "$RUN/late.sql"; ( sleep 4; wg_psql0 "$@" < "$RUN/late.sql" ) > "$RUN/late.out" 2>&1 & echo "server closed the connection unexpectedly" >&2; return 2;; *) wg_psql0 "$@";; esac; }' lift "$K" LIFT-1; RC1=$RC; sleep 6; g state; t "R11-02: that answer was lost and the change arrives four seconds later: the run had said UNKNOWN, state shows the lift" eval '[ "$RC1" = 4 ] && is 4 "WG STATE EXCEPTION" "WG EXCEPTION decision=LIFT-1" && [ "$(login)" = t ]'; g set 119; t "  ... set 119 ends it, as the steps say" is 0 "WG RESULT SET ledger=119"; K=$(tok)
say; hook "$P0"' wg_psql() { case "$*" in *marker=afldb*) wg_psql0 "$@" > /dev/null; echo "server closed the connection unexpectedly" >&2; return 2;; *) wg_psql0 "$@";; esac; }' lift "$K" LIFT-1; t "R11-02: the answer is lost after the commit: read back, LIFTED" is 0 "WG RESULT LIFTED decision=LIFT-1"; g set 119; K=$(tok)
say; hook "$P0"' wg_psql() { [ ! -e "$RUN/gone" ] || return 2; case "$*" in *marker=afldb*) wg_psql0 "$@" > /dev/null; : > "$RUN/gone"; return 2;; *) wg_psql0 "$@";; esac; }' lift "$K" LIFT-1; safe_rm "$RUN/gone"; t "R11-02: the database is gone after the change was sent: UNKNOWN, exit 4, with the steps" is 4 "WG UNKNOWN the change was sent" "RECONCILE"; g set 119; K=$(tok)
# found while preparing r12: four comparisons with an unquoted ? matched one-character names of the directory the script was started in
G0=$PWD; for x in "q" "q r"; do mkdir "$RUN/one${#x}"; (cd "$RUN/one${#x}" && touch $x); cd "$RUN/one${#x}"; g set 119; t "started in a directory that holds '$x': set 119 works" is 0 "WG RESULT SET ledger=119"; K=$(tok)
  mv -n -- "$F/releases/releases/$OLD/release.json" "$RUN/rj"; printf '{\n  "id": "%s",\n  "migrationHead": "117_x.sql",\n  "x": 1\n}\n' "$OLD" > "$F/releases/releases/$OLD/release.json"; g set 119; t "  ... and a release that is not a known one is refused" is 1 "the serving release is not a known one"; mv -f -- "$RUN/rj" "$F/releases/releases/$OLD/release.json"; cd "$G0"; done
SL='eval "$(declare -f wg_write | sed "1s/wg_write/wg_write0/; s/^COMMIT;/SELECT pg_sleep(7); COMMIT;/")"; wg_write() { wg_write0 "$@"; '
say "" "" "" "" "" "$(date -u -d '+5 seconds' +%FT%TZ)"; hook "$SL }" lift "$K" LIFT-1; t "R11-02: the residual interval: the end passes between the last look and the commit: the change IS made, and the same run suspends again" is 3 "the decision expired while" "WG HELD RE-SUSPENDED"; K=$(tok)
say "" "" "" "" "" "$(date -u -d '+5 seconds' +%FT%TZ)"; hook "$SL kill -9 \$\$; }" lift "$K" LIFT-1; g state; t "R11-02: ... and if that run is killed there, the role is open past the decision, as the document now says" eval 'is 4 "OVERDUE" && [ "$(login)" = t ]'; g set 119; t "  ... until set 119" is 0 "WG RESULT SET ledger=119"; K=$(tok)
exec 4< "$F/releases/.r1-serving.lock"; flock 4; say; G10; t "while a rollback or promotion runs: refused" is 1 "serving lock"; exec 4<&-; sess $OWN 60; G10; t "a migration may be running: refused" is 1 "afldb_owner has a session"; endsess
su_w -c "ALTER ROLE afldb_import CONNECTION LIMIT 3" > /dev/null; G10; t "role drift: refused" is 1 "nothing is lifted"; su_w -c "ALTER ROLE afldb_import CONNECTION LIMIT -1" > /dev/null; t "  ... suspended through all of these, the file unused" eval 'role "$ON" && [ -f "$D" ]'
hook 'eval "$(declare -f wg_write | sed "1s/wg_write/wg_write0/")"; wg_write() { wg_psql <<< "UPDATE afldb_meta.schema_migrations SET name = '"'$FM.x' WHERE name = '$FM'"'"; wg_write0 "$@"; }' lift "$K" LIFT-1; t "the ledger changes at the last moment: the transaction refuses, the decision is used up" is 1 "still suspended"; t "  ... suspended, no file left to use" eval 'role "$ON" && [ ! -e "$D" ]'; su_w -c "UPDATE afldb_meta.schema_migrations SET name = '$FM' WHERE name = '$FM.x'" > /dev/null
say; hook "$W0 $REST; }; }" lift "$K" LIFT-1; t "the service is restarted in the moment of the lift: suspended again" is 3 "WG HELD RE-SUSPENDED"; t "  ... suspended" role "$ON"; serve_old; K=$(tok)
say; G10; t "the owner's file, everything as it says: LIFTED" is 0 "WG RESULT LIFTED decision=LIFT-1 until=$UN"; t "  ... the comment keeps decision, end and token" eval '[[ "$(comment)" == "afldb.writer_guard_exception.v1 release=3439bb3f3c5e decision=LIFT-1 at="*" until=$UN token=$K" ]] && [ "$(login)" = t ]'
g state; t "  ... state: EXCEPTION and DANGER, exit 4" is 4 "WG STATE EXCEPTION" "WG EXCEPTION decision=LIFT-1" "WG DANGER"; for f in r1-m119-migrate.sh r1-p4-gate-promote.sh r1-rollback.sh; do mg $f; t "  ... $f refuses" is 1 "not in force"; done
G10; t "the same command again: nothing (the decision was used)" is 1 "nothing is lifted"; sess $IMP 60; hook 'WG_POLLS=2' set 119; t "suspended again while a job still writes: HELD" is 3 "WG HELD"; endsess; g set 119; t "  ... after it ended: SET" is 0 "WG RESULT SET ledger=119"
t "  ... a new token, and the marker names the lift" eval '[ "$(tok)" != "$K" ] && [[ "$(comment)" == *" after=LIFT-1" ]]'; for f in r1-m119-migrate.sh r1-p4-gate-promote.sh r1-rollback.sh; do mg $f; t "  ... $f accepts that marker" is 0 "in force"; done
g set 119; K=$(tok); say "" "" "" "" "" "$(date -u -d '+10 seconds' +%FT%TZ)"; G10; t "a lift for ten seconds, and it says that nothing ends it by itself" is 0 "WG RESULT LIFTED" "nothing does it by itself"; sleep 11; t "R10-03: after the end of its decision the role is still open: the guarantee is the owner's own set" [ "$(login)" = t ]; g state; t "after its end nothing is set by itself, and state says OVERDUE" is 4 "OVERDUE"; g set 119; t "  ... set 119 ends it" role "$ON"
b=$(awk '/BLOCK guard-lift/{f=1} /^```$/{f=0} f' "$WS/RECOVERY-DR5.md"); t "the printed block runs only the staged script: no SQL of its own" bash -c '[ -n "$1" ] && grep -q "G lift" <<< "$1" && ! grep -qiE "psql|ALTER ROLE" <<< "$1"' _ "$b"
su_w -c "ALTER ROLE afldb_import LOGIN" > /dev/null; g state; t "the role enabled by hand alone: INCONSISTENT, exit 4" is 4 "WG STATE INCONSISTENT" "lifted it by hand"; K0=$(tok); g set 119; t "  ... set 119 replaces it in one transaction: suspended, with a new token" eval 'is 0 "somebody lifted the guard by hand (its token was $K0)" "WG RESULT SET ledger=119" && [ "$(tok)" != "$K0" ]'
su_w -c "ALTER ROLE afldb_import LOGIN" > /dev/null; K0=$(tok); hook 'wg_write() { kill -9 $$; }' set 119; g state; t "  ... that set killed before its change: still reported, never a plain open role" eval 'is 4 "WG STATE INCONSISTENT" && [ "$(tok)" = "$K0" ]'
su_w -c "ALTER ROLE afldb_import CONNECTION LIMIT 3" > /dev/null; g set 119; t "  ... lifted by hand AND changed: left alone" is 1 "WG STOP the role is not in a state"; su_w -c "ALTER ROLE afldb_import CONNECTION LIMIT -1" > /dev/null; g set 119; t "  ... undone: a new suspension" is 0 "WG RESULT SET ledger=119"
su_w -c "ALTER ROLE afldb_import SET work_mem = '5MB'" > /dev/null; g state; t "a setting added: INCONSISTENT, and the setting is printed" is 4 "work_mem=5MB"; su_w -c "ALTER ROLE afldb_import RESET work_mem" > /dev/null
su_w -c "ALTER ROLE afldb_import CONNECTION LIMIT 3" > /dev/null; g state; t "another attribute changed: INCONSISTENT, and the present values are printed" is 4 "connlimit=3" "other attributes changed"; su_w -c "ALTER ROLE afldb_import CONNECTION LIMIT -1" > /dev/null; g state; t "  ... that change undone: SUSPENDED again" is 0 "WG STATE SUSPENDED" "connlimit=-1"
OUT=$(bash "$S/r1-writer-guard.sh" state 2>&1); RC=$?; t "the shipped script as it is, on another host and not as root: refused" is 2 "refused; nothing was read or changed"
OUT=$(WG_DB=x WG_ROLE=x bash "$S/r1-writer-guard.sh" set 118 $HOLD 2>&1); RC=$?; t "  ... the same with its constants set in the environment" is 2 "refused; nothing was read or changed"
finish wg-guard
