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
g clear accepted "$K" "$NEW" $INVN "wgev1:$NEW:$INVN:$(date +%s):$(printf 0%.0s {1..64})"; t "clear accepted at 118: refused" is 1 "'accepted' needs ledger 119"; t "  ... guard kept" role "$ON"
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
OUT=$(mig); RC=$?; t "the migration succeeds under the guard: afldb_owner does not need the suspended role" [ "$RC/$(ledger)" = 0/119 ]; K=$(tok)
( export R1_LIB_ONLY=1; . "$S/r1-m119-migrate.sh"; M_DB=$DB; M_HOST=127.0.0.1; M_PORT=$PORT; m119_dsn "$ENVF" AFLDB_BACKUP_DATABASE_URL afldb_backup && pg_dump -Fc -f "$RUN/b.dump" ) > "$RUN/dump.txt" 2>&1
t "  ... a full backup as afldb_backup works under the guard and does not carry it" bash -c '[ -s "$1/b.dump" ] && pg_restore -f "$1/b.sql" "$1/b.dump" && [ -s "$1/b.sql" ] && ! grep -q writer_guard "$1/b.sql"' _ "$RUN"; safe_rm "$RUN/b.dump" "$RUN/b.sql"
g state; t "committed, not promoted (activation failed): clear NOT PERMITTED" is 0 "WG clear: NOT PERMITTED: the database is at 119"
ev() { echo "wgev1:${1:-$NEW}:${2:-$INVN}:${3:-$(date +%s)}:$(printf a%.0s {1..64})"; }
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
g state; t "main state" is 0 "== R1 WRITER GUARD state" "WG STATE SUSPENDED"; g set 118; t "main set 118 without a hold id: usage, exit 2" is 2 "WG STOP usage"; g set 119 x; t "main set 119 with an argument: usage" is 2 "WG STOP usage"; g lift; t "main lift: there is no such mode" is 2 "WG STOP usage"; g clear; t "main clear without arguments: usage" is 1 "WG STOP usage"
unset WGT_MAIN; clean; export WGT_MAIN=1; g set 118 $HOLD; t "main set 118" is 0 "WG RESULT SET"; g clear aborted "$(tok)"; t "main clear aborted" is 0 "WG RESULT CLEARED"; unset WGT_MAIN; OUT=$(mig); g set 119; t "back at 119 with the guard" role "$ON"
echo "-- 7. the evidence step"
SIT=$RUN/sit; mkdir -p "$SIT/s9-promote"; B=${NEW#*-}
mkev() { local z; z=$(date -u -d '32 minutes ago' +%FT%TZ); printf '== R1 P5 %s\nx %s\ninvocation = %s\nP5 RESULT ACCEPT PASS (1-5)\n' "$z" "$NEW" $INVN > "$SIT/acc-p5.txt"
  printf '== R1 rawhead check %s unaccepted=none\nRAWHEAD SERVING-BEFORE release=%s invocation=%s\nRAWHEAD RESULT check PASS\nRAWHEAD SERVING-AFTER release=%s invocation=%s\n' "$z" "$NEW" $INVN "$NEW" $INVN > "$SIT/acc-rawhead.txt"
  { echo "== R1 P6 $z release $NEW invocation $INVN since x"; for i in 0 1 2 3; do echo "tick $i $(date -u -d "$((31 - 10 * i)) minutes ago" +%FT%TZ) ActiveState=active NRestarts=0 InvocationID=$INVN MemoryCurrent=1 cwd=x"; done; echo 'P6 RESULT OBSERVATION PASS (4 ticks)'; } > "$SIT/acc-p6.txt"
  printf '== R1 S9 %s base x (live) serving %s evidence y\nS9 RESULT PASS\n' "$z" "$B" > "$SIT/s9-promote/s9.txt"; printf 'BROWSER CONFIG origin=https://beta.afldb.com mode=live out=x\nVERDICT PASS 12/12 (screenshots in x)\n' > "$SIT/acc-browser.txt"; echo 'JOURNAL PASS rc=0 entries=0' > "$SIT/acc-journal.txt"; }
mkev; g evidence "$SIT" "$NEW" $INVN; E=$(sed -n 's/^WG EVIDENCE //p' <<< "$OUT"); t "six passing transcripts: evidence printed" is 0 "WG EVIDENCE wgev1:$NEW:$INVN:"
serve_new; status_pass "$NEW" $INVN; g clear accepted "$(tok)" "$NEW" $INVN "$E"; t "  ... and clear accepts exactly that evidence" is 0 "WG RESULT CLEARED (accepted)"
for f in acc-p5 acc-rawhead acc-p6 s9-promote/s9 acc-browser acc-journal; do mkev; safe_rm "${SIT:?}/${f:?}.txt"; g evidence "$SIT" "$NEW" $INVN; t "evidence without $f.txt: refused" is 1 "is missing"; done
mkev; echo "P5 RESULT FAIL: ROLLBACK TRIGGER" >> "$SIT/acc-p5.txt"; g evidence "$SIT" "$NEW" $INVN; t "a failure after the pass line: refused" is 1 "not a pass"
mkev; sed -i '1i P6 RESULT 2 tick(s) not OK' "$SIT/acc-p6.txt"; g evidence "$SIT" "$NEW" $INVN; t "a failure BEFORE the pass line, in one file: refused, contradictory" is 1 "contradicts itself"
for x in 's/^tick 3/tick 0/|tick 0 twice and no tick 3' 's/^tick 1 \(.*\)NRestarts=0/tick 1 \1NRestarts=1/|a tick after a restart' 's/^\(tick 3 \)[^ ]*/\1'"$(date -u -d '25 minutes ago' +%FT%TZ)"'/|ticks that do not span half an hour' 's/^tick 2 \(.*\)ActiveState=active/tick 2 \1ActiveState=failed/|a tick that was not active'; do
  mkev; sed -i "${x%%|*}" "$SIT/acc-p6.txt"; g evidence "$SIT" "$NEW" $INVN; t "${x#*|}: refused" is 1 "four good ticks"; done
mkev; sed -i '/^tick 3/d' "$SIT/acc-p6.txt"; g evidence "$SIT" "$NEW" $INVN; t "only three ticks, although the result line passes (incomplete): refused" is 1 "four good ticks"
mkev; sed -i "s/^tick 2 \(.*\)$INVN/tick 2 \1$INVO/" "$SIT/acc-p6.txt"; g evidence "$SIT" "$NEW" $INVN; t "one tick from another start of the service: refused" is 1 "four good ticks"
mkev; sed -i "s/SERVING-AFTER release=$NEW/SERVING-AFTER release=3439bb3f3c5e-Another/" "$SIT/acc-rawhead.txt"; g evidence "$SIT" "$NEW" $INVN; t "the raw-head check ended on another build: refused" is 1 "does not name RAWHEAD SERVING-AFTER"
mkev; sed -i "s/SERVING-BEFORE release=$NEW invocation=$INVN/SERVING-BEFORE release=$NEW invocation=$INVO/" "$SIT/acc-rawhead.txt"; g evidence "$SIT" "$NEW" $INVN; t "the raw-head check began before a restart: refused" is 1 "does not name RAWHEAD SERVING-BEFORE"
mkev; sed -i "s/serving $B /serving Another /" "$SIT/s9-promote/s9.txt"; g evidence "$SIT" "$NEW" $INVN; t "the public checks of another build: refused" is 1 "does not name serving"
mkev; sed -i "s/^== R1 P6 [^ ]*/== R1 P6 $(date -u -d '5 hours ago' +%FT%TZ)/" "$SIT/acc-p6.txt"; g evidence "$SIT" "$NEW" $INVN; t "an old run in a file copied just now: refused by the time the run printed" is 1 "started more than 4 hours ago"
mkev; sed -i "s/^== R1 S9 [^ ]*/== R1 S9 $(date -u -d '40 minutes ago' +%FT%TZ)/" "$SIT/s9-promote/s9.txt"; g evidence "$SIT" "$NEW" $INVN; t "public checks from before the last acceptance run, copied just now: refused" is 1 "started before the last acceptance run"
mkev; sed -i '/^== R1 P5/d' "$SIT/acc-p5.txt"; g evidence "$SIT" "$NEW" $INVN; t "a transcript without its own start line: refused" is 1 "does not show one start time"
mkev; sed -i 's#12/12#11/12#' "$SIT/acc-browser.txt"; g evidence "$SIT" "$NEW" $INVN; t "browser 11 of 12: refused" is 1 "not a pass"
mkev; echo "JOURNAL FAIL rc=0 entries=3" > "$SIT/acc-journal.txt"; g evidence "$SIT" "$NEW" $INVN; t "journal with entries: refused" is 1 "not a pass"
mkev; touch -d '10 minutes ago' "$SIT/acc-browser.txt"; g evidence "$SIT" "$NEW" $INVN; t "a transcript saved before the last run of row 10 (perhaps before a restart): refused" is 1 "older than acc-p5.txt"
mkev; g evidence "$SIT" "$NEW" $INVO; t "transcripts of another restart: refused" is 1 "does not name"
mkev; touch -d '5 hours ago' "$SIT/acc-p6.txt"; g evidence "$SIT" "$NEW" $INVN; t "a transcript older than 4 hours: refused" is 1 "more than 4 hours old"
echo "-- 8. the emergency exception is visible, never made by the script"
# the block guard-lift exactly as RECOVERY-DR5.md prints it; only runuser is replaced (it goes to this cluster) and the cluster identifier is this cluster's
lift() { # DECISION-ID [keep-production-identifier]
  local b; b=$(awk '/BLOCK guard-lift/{f=1} /^```$/{f=0} f' "$WS/RECOVERY-DR5.md" | sed "s/^ID='<ID>';/ID='$1';/"); [ -n "${2:-}" ] || b=${b//7674454702926115004/$(cat "$WS/sysid")}
  OUT=$(runuser() { su_w; }; date() { command date "$@"; }; eval "$b" 2>&1); RC=$?; }
clean; lift TEST-1; t "the emergency block on a role that is not suspended: refused" is 0 "nothing is lifted" "LIFT STOP"; t "  ... role as before" role "$OFF"
OUT=$(mig); g set 119; lift TEST-1 keep; t "  ... in another cluster: refused" is 0 "nothing is lifted" "LIFT STOP"; t "  ... guard kept" role "$ON"
lift '<ID>'; t "  ... with the decision id not filled in: nothing sent" is 0 "LIFT STOP"; t "  ... guard kept" role "$ON"
su_w -c "ALTER ROLE afldb_import LOGIN"; g state; t "the role enabled by hand alone: INCONSISTENT, exit 4" is 4 "WG STATE INCONSISTENT" "lifted it by hand"; su_w -c "ALTER ROLE afldb_import NOLOGIN"; g state; t "  ... the written way back: SUSPENDED again" is 0 "WG STATE SUSPENDED"
su_w -c "ALTER ROLE afldb_import SET work_mem = '5MB'"; g state; t "a setting added: INCONSISTENT, and the setting is printed" is 4 "work_mem=5MB"; su_w -c "ALTER ROLE afldb_import RESET work_mem"
su_w -c "ALTER ROLE afldb_import CONNECTION LIMIT 3"; g state; t "another attribute changed: INCONSISTENT, and the present values are printed" is 4 "connlimit=3" "other attributes changed"; su_w -c "ALTER ROLE afldb_import CONNECTION LIMIT -1"; g state; t "  ... that change undone: SUSPENDED again" is 0 "WG STATE SUSPENDED" "connlimit=-1"
lift TEST-1; t "the emergency block on the suspended role" is 0; t "  ... no stop" bash -c '! grep -q "LIFT STOP" <<< "$1"' _ "$OUT"
g state; t "a hand-made exception: state EXCEPTION and DANGER, exit 4" is 4 "WG STATE EXCEPTION" "WG DANGER"; mg r1-p4-gate-promote.sh; t "  ... the promote still refuses" is 1 "not in force"
g set 119; t "  ... a later set replaces it" is 0 "WG RESULT SET ledger=119"; t "  ... guard" role "$ON"
OUT=$(bash "$S/r1-writer-guard.sh" state 2>&1); RC=$?; t "the shipped script as it is, on another host and not as root: refused" is 2 "refused; nothing was read or changed"
OUT=$(WG_DB=x WG_ROLE=x bash "$S/r1-writer-guard.sh" set 118 $HOLD 2>&1); RC=$?; t "  ... the same with its constants set in the environment" is 2 "refused; nothing was read or changed"
finish wg-guard
