#!/usr/bin/env bash
# cr-run.sh WS PREP_BUNDLE PREP (ISSUE-351, C8 r8, 30 Dec 2026): the migration row and the writer guard together, on one disposable cluster (wg-setup.sh made it in WS).
# Real here: the shipped r1-writer-guard.sh and r1-m119-migrate.sh; the repository's own backup and migration runner; migration 119; PostgreSQL 16; the guard's database
# connection over a Unix socket with peer authentication, as on production; a service under systemd (this user's manager) with its own invocations, restarts and journal.
# Different from production, on purpose: another cluster, database name, port and user (peer maps this user to the superuser; production is root -> runuser -> postgres);
# a synthetic database; cr-app.mjs in place of the two releases; the link and events.log written by this script instead of release.mjs; a fake access hold; the least
# observation time is seconds instead of 30 minutes. Nothing here reads production, the shared DEV databases or the DEV service.
WS=${1:?WS}; BUNDLE=${2:?PREP_BUNDLE}; PREP=${3:?PREP}; H=$(cd "$(dirname "$0")" && pwd); . "$H/../writer-guard/wg-safe.sh"; ws_marked
export PATH="/usr/lib/postgresql/16/bin:$HOME/.nvm/versions/node/v22.23.2/bin:$PATH" XDG_RUNTIME_DIR=/run/user/$(id -u)
PORT=$(cat "$WS/port"); DB=afldb_v2_wg_test; TPL=afldb_v2_wgtpl_test; S=$WS/scripts; new_run; F=$RUN/f; CO=$WS/co; ENVF=$CO/.env; SOCK=$WS/sock; UNIT=afldb-cr-${RUN##*-}; APORT=$((PORT + 40)); ! ss -ltnH "sport = :$APORT" | grep -q . || die "port $APORT is taken"
CAND=3439bb3f3c5ebb369deb05b47315a0f8be7c8310; OLD=7d92042fd110-XWruOm_9nLCSMY8nGPqYU; NEW=3439bb3f3c5e-CombinedBuild0000001; NEW2=3439bb3f3c5e-CombinedBuild0000002; LATER=aaaabbbbcccc-LaterCandidate00001; HOLD=00112233445566aa
NP=0; NF=0; OUT=; RC=0; RAW=$RUN/raw.txt
t() { local d=$1; shift; if "$@"; then NP=$((NP+1)); echo "CRR PASS $d"; else NF=$((NF+1)); echo "CRR FAIL $d"; printf '%s\n' "$OUT" | tail -n 14 | sed 's/^/      | /'; fi; }
is() { local w=$1 x; shift; [ "$RC" = "$w" ] || return 1; for x in "$@"; do grep -qF -- "$x" <<< "$OUT" || return 1; done; }
not() { ! "$@"; }
ipg() { db_ok_or_start "$1"; (cd "$CO" && AFLDB_V2_PG_ROOT=$WS/pg AFLDB_V2_PG_BIN=/usr/lib/postgresql/16/bin AFLDB_V2_PG_PORT=$PORT node --import tsx tools/v2/isolated-pg.ts "$@"); }
db_ok_or_start() { [ "$1" = start ] || db_ok; }
echo "== cr-run $(date -u +%FT%TZ) guard $(sha256sum < "$S/r1-writer-guard.sh" | cut -c1-16) m119 $(sha256sum < "$S/r1-m119-migrate.sh" | cut -c1-16) CAND $CAND PREP $PREP"
# ---- the Unix socket with peer authentication
db_ok; mkdir -p -m 700 "$SOCK"; D=$WS/pg/data
if ! grep -q '^# cr-run' "$D/postgresql.conf"; then
  ipg stop > /dev/null 2>&1; printf "# cr-run\nunix_socket_directories = '%s'\nunix_socket_permissions = 0700\n" "$SOCK" >> "$D/postgresql.conf"
  printf 'cr %s %s\n' "$(id -un)" "$SU" >> "$D/pg_ident.conf"; { echo 'local all all peer map=cr'; cat "$D/pg_hba.conf"; } > "$RUN/hba" && cp "$RUN/hba" "$D/pg_hba.conf"; ipg start > /dev/null 2>&1 || die "start with the socket"; fi
db_ok
# ---- the checkout in the shape of the sitting after P2: HEAD = CAND, origin/main = PREP, no other ref
[ -d "$CO/.git" ] && [ ! -L "$CO" ] && [ "$(git -C "$CO" rev-parse --show-toplevel)" = "$(cd "$CO" && pwd -P)" ] || die "co is not a clone of its own"
git -C "$CO" symbolic-ref -d refs/remotes/origin/HEAD 2> /dev/null; git -C "$CO" for-each-ref --format='delete %(refname)' refs/remotes refs/tags | git -C "$CO" update-ref --stdin
git -C "$CO" fetch -q --no-tags "$BUNDLE" "+refs/heads/*:refs/cr/*" && git -C "$CO" cat-file -e "$PREP^{commit}" && git -C "$CO" update-ref refs/remotes/origin/main "$PREP" || die "PREP"
git -C "$CO" for-each-ref --format='delete %(refname)' refs/cr | git -C "$CO" update-ref --stdin; [ "$(git -C "$CO" rev-parse HEAD)" = "$CAND" ] && [ -z "$(git -C "$CO" status --porcelain)" ] || die "the clone is not CAND"
# ---- releases, unit, hold
mkdir -p "$F/access" "$F/guard" "$F/releases/releases" "$F/backups"
for r in "$OLD" "$NEW" "$NEW2" "$LATER"; do mkdir -p "$F/releases/releases/$r"; cp "$H/cr-app.mjs" "$F/releases/releases/$r/"; h='  "migrationHead": "119_draftguru_gate_app_read.sql",'; [ "$r" != "$OLD" ] || h=; printf '{\n  "id": "%s",\n%s\n  "x": 1\n}\n' "$r" "$h" > "$F/releases/releases/$r/release.json"; done
: > "$F/releases/events.log"
sc() { systemctl --user "$@"; }
event() { printf '{"ts":"%s","op":"%s","id":"%s","invocationId":"%s"}\n' "$(date -u +%FT%T.000Z)" "$1" "$2" "$(inv)" >> "$F/releases/events.log"; }
inv() { sc show "$UNIT" -p InvocationID --value; }
activate() { # RELEASE OP [FAIL]: the link, the event, then a restart of the unit; the caller judges what came up
  ln -sfn "releases/$1" "$F/releases/current"; sc stop "$UNIT" 2> /dev/null; sc reset-failed "$UNIT" 2> /dev/null; [ "$2" = - ] || event "$2" "$1"
  local n=118; [ "$1" = "$OLD" ] || n=119; ( umask 077; { grep '^DATABASE_URL=' "$ENVF"; echo "PORT=$APORT"; echo "CR_BUILD=${1#*-}"; echo "CR_NEEDS=$n"; echo "CR_FAIL=${3:-}"; echo "CR_MODULES=$CO/node_modules"; } > "$F/unit.env" )
  systemd-run --user --quiet --unit="$UNIT" --property="WorkingDirectory=$F/releases/releases/$1" --property="EnvironmentFile=$F/unit.env" --property=RemainAfterExit=no --property=Type=exec "$(command -v node)" cr-app.mjs 2> /dev/null
  local i; for i in $(seq 50); do [ "$(sc is-active "$UNIT" 2> /dev/null)" = active ] || { sleep 0.1; [ "$i" -lt 15 ] || break; continue; }; [ "$(http /api/health)" != 000 ] && break; sleep 0.1; done; }
http() { curl -q -s --noproxy '*' -m 5 -o /dev/null -w '%{http_code}' "http://127.0.0.1:$APORT$1"; }
HP=; hold_on() { : > "$F/access/use.lock"; echo 0123456789abcdef0123456789abcdef > "$F/access/epoch"; sleep 7200 & HP=$!; sleep 0.1; HS=$(pstart "$HP")
  echo "hold-id=$HOLD epoch=0123456789abcdef0123456789abcdef boot=$(tr -d - < /proc/sys/kernel/random/boot_id) pid=$HP pstart=$HS state=active" > "$F/access/hold"; }
trap 'sc stop "$UNIT" 2> /dev/null; sc reset-failed "$UNIT" 2> /dev/null; [ -z "$HP" ] || end_pid "$HP" "$HS" sleep $$' EXIT
cat > "$RUN/g.sh" <<'G'
F=$RUN/f; set -uo pipefail; export LC_ALL=C R1_LIB_ONLY=1; . "$WS/scripts/r1-writer-guard.sh"
WG_DB=afldb_v2_wg_test; WG_PORT=$(cat "$WS/port"); WG_CLUSTER=afldb_v2_isolated; WG_SYSID=$(cat "$WS/sysid"); WG_OID=$(cat "$F/oid"); WG_UNIT=$UNIT; WG_ACTMIN=2; WG_TICKMIN=0
WG_ROOT=$F/releases; WG_DIR=$F/guard; AFLDB_LEASE=$F/access/use.lock; AFLDB_HOLD=$F/access/hold; AFLDB_EPOCH=$F/access/epoch
systemctl() { command systemctl --user "$@"; }; journalctl() { command journalctl --user "$@"; }   # this user's manager; /proc, the working directory and curl are the real ones
wg_psql() { ( cd / && env -i PATH=/usr/bin:/bin LC_ALL=C PGCONNECT_TIMEOUT=10 psql -X -q -At -v ON_ERROR_STOP=1 -h "$WS/sock" -p "$WG_PORT" -U afldb_v2_super -d "$WG_DB" "$@" ); }   # the shipped form, without runuser; no password exists for it
afldb_root_file() { [ ! -L "$1" ] && [ -f "$1" ] && [ "$(stat -c %u "$1")" = "$(id -u)" ]; }
[ -z "${HOOK:-}" ] || eval "$HOOK"
m=$1; shift; case $m in set) wg_set "$@";; state) wg_state;; clear) wg_clear "$@";; evidence) wg_evidence "$@";; esac
G
export WS RUN UNIT
log() { { echo "== $1 exit=$RC"; printf '%s\n' "$OUT"; } | sed -E 's#postgres(ql)?://[^ ]*#<dsn>#g' >> "$RAW"; }
g() { [ -n "${NODB:-}" ] || db_ok; OUT=$(env -u HOOK HOOK="${HK:-}" bash "$RUN/g.sh" "$@" < /dev/null 2>&1); RC=$?; log "guard $1 ${2:-}"; }   # every call is a new process with nothing remembered: a reconnected operator
m119() { # FUNCTION ARGS...: the shipped functions of row 5a in a new process, with the seams main sets
  db_ok; OUT=$(timeout 300 bash "$RUN/m.sh" "$@" 2>&1 < /dev/null); RC=$?; log "m119 $1"; }
cat > "$RUN/m.sh" <<'G'
F=$RUN/f; set -uo pipefail; export LC_ALL=C R1_LIB_ONLY=1; umask 077; . "$WS/scripts/r1-m119-migrate.sh"; M_DB=$DB; M_HOST=127.0.0.1; M_PORT=$PORT; M_BK=$F/backups; M_CAND=$CAND; M_PREP=$PREP
AFLDB_LEASE=$F/access/use.lock; AFLDB_HOLD=$F/access/hold; AFLDB_EPOCH=$F/access/epoch; afldb_root_file() { [ ! -L "$1" ] && [ -f "$1" ] && [ "$(stat -c %u "$1")" = "$(id -u)" ]; }
row5a_backup() { afldb_lease "$HOLD" && m119_lock "$CO" && r1_at_cand "$CO" "$CAND" && m119_bytes "$CO" "$CAND" && m119_need_guard "$ENVF" && m119_row_backup "$CO" "$ENVF" "$F/backups"; }   # the order of the shipped main
row5a_apply() { afldb_lease "$HOLD" && m119_lock "$CO" && r1_at_cand "$CO" "$CAND" && m119_bytes "$CO" "$CAND" && m119_need_guard "$ENVF" && m119_row_apply "$CO" "$ENVF" "$1" "m119_last_look $HOLD $ENVF"; }
row8_checks() { m119_state "$ENVF" 119 && m119_guard "$ENVF" before-promote; }   # what r1-p4-gate-promote.sh asks of the database before it promotes
killed_open() { m119_bracket_open "$CO" && kill -9 $$; }
"$@"
G
export DB PORT CAND PREP HOLD CO ENVF
bdir() { sed -n 's/^M119 BACKUP DONE \([^ ]*\) .*/\1/p' <<< "$OUT"; }
ledger() { su_ -c "SELECT count(*) FROM afldb_meta.schema_migrations"; }
role() { [ "$(su_ -c "SELECT rolcanlogin || '|' || left(coalesce(shobj_description(oid, 'pg_authid'), ''), 21) FROM pg_roles WHERE rolname = 'afldb_import'")" = "$1" ]; }; ON='false|afldb.writer_guard.v1'; OFF='true|'
tok() { su_ -c "SELECT shobj_description(oid, 'pg_authid') FROM pg_roles WHERE rolname = 'afldb_import'" | sed -n 's/.* token=\([0-9a-f]*\) .*/\1/p'; }
writer() { # one real write with the import connection of .env, rolled back
  ( export R1_LIB_ONLY=1; . "$S/r1-m119-migrate.sh"; M_DB=$DB; M_HOST=127.0.0.1; M_PORT=$PORT; m119_dsn "$ENVF" AFLDB_IMPORT_DATABASE_URL afldb_import || exit 9; psql -X -q -At -v ON_ERROR_STOP=1 -c BEGIN -c "UPDATE players SET notes = notes WHERE false" -c "SELECT 'wrote'" -c ROLLBACK ) 2>&1; }
refused() { grep -q 'not permitted to log in' <<< "$(writer)"; }; writes() { [ "$(writer)" = wrote ]; }
refsok() { [ "$(git -C "$CO" rev-parse refs/remotes/origin/main)" = "$PREP" ] && [ -z "$(git -C "$CO" for-each-ref refs/remotes/r1-hold/)" ]; }
fresh() { # ledger 118, 7d92042f serving, no guard
  local i; echo "-- $1"; sc stop "$UNIT" 2> /dev/null; su_w -c "ALTER ROLE afldb_import LOGIN" -c "COMMENT ON ROLE afldb_import IS NULL" > /dev/null
  for i in $(seq 100); do [ "$(DBX=postgres su_ -c "SELECT count(*) FROM pg_stat_activity WHERE datname = '$DB'")" = 0 ] && break; sleep 0.1; done
  DBX=postgres su_w -c "DROP DATABASE $DB" -c "CREATE DATABASE $DB TEMPLATE $TPL OWNER afldb_owner" > /dev/null || die reset
  DBX=postgres su_ -c "SELECT oid FROM pg_database WHERE datname = '$DB'" > "$F/oid"; : > "$F/releases/events.log"; activate "$OLD" -; }
accept() { # RELEASE: rows 10 to 15 as this rehearsal can stand in for them: the host's status pass, then six transcripts of this run; makes EV
  local b=${1#*-} i z k; k=$(inv); event status-pass "$1"; sleep 1; z=$(date -u +%FT%TZ); SIT=$F/sit; mkdir -p "$SIT/s9-promote"
  printf '== R1 P5 %s\nrelease %s\ninvocation %s\nP5 RESULT ACCEPT PASS (1-5)\n' "$z" "$1" "$k" > "$SIT/acc-p5.txt"
  printf '== R1 rawhead check %s unaccepted=none\nRAWHEAD SERVING-BEFORE release=%s invocation=%s\nRAWHEAD RESULT check PASS\nRAWHEAD SERVING-AFTER release=%s invocation=%s\n' "$z" "$1" "$k" "$1" "$k" > "$SIT/acc-rawhead.txt"
  { echo "== R1 P6 $z release $1 invocation $k since x"; for i in 0 1 2 3; do echo "tick $i $z ActiveState=active NRestarts=0 InvocationID=$k MemoryCurrent=1"; done; echo 'P6 RESULT OBSERVATION PASS (4 ticks)'; } > "$SIT/acc-p6.txt"
  printf '== R1 S9 %s base x (live) serving %s evidence y\nS9 RESULT PASS\n' "$z" "$b" > "$SIT/s9-promote/s9.txt"; printf 'BROWSER CONFIG origin=https://beta.afldb.com mode=live out=x\nVERDICT PASS 12/12 (x)\n' > "$SIT/acc-browser.txt"; echo 'JOURNAL PASS rc=0 entries=0' > "$SIT/acc-journal.txt"
  sleep 1; g evidence "$SIT" "$1" "$k"; EV=$(sed -n 's/^WG EVIDENCE //p' <<< "$OUT"); }
to119() { g set 118 $HOLD; K=$(tok); m119 row5a_backup; BD=$(bdir); m119 row5a_apply "$BD"; }   # used after case 1 has shown each step
hold_on

fresh "1. the whole sequence"
t "the guard's connection is a Unix socket with peer authentication" [ "$(psql -X -At -h "$SOCK" -p "$PORT" -U $SU -d "$DB" -c "SELECT (inet_server_addr() IS NULL) || '|' || system_user")" = "true|peer:$(id -un)" ]
t "7d92042f's stand-in serves at ledger 118" [ "$(http /api/health)/$(ledger)" = 200/118 ]
g state; t "state: OPEN, the release may not go on" is 0 "WG STATE OPEN ledger=118 release-head=118 running=yes" "may go on: no"
R0=$(su_ -c "SELECT rolname, rolsuper, rolcanlogin, rolconnlimit, md5(rolpassword) FROM pg_authid WHERE rolname LIKE 'afldb%' ORDER BY 1")
g set 118 $HOLD; K=$(tok); t "guard SET" is 0 "WG RESULT SET ledger=118 token=$K"
g state; t "independent STATE in a new process: SUSPENDED, may go on, same token" is 0 "WG STATE SUSPENDED ledger=118" "may go on: yes" "token=$K"; t "the import connection is refused" refused; m119 m119_writer "$ENVF" refused; t "row 5g's own writer check" is 0 "WRITER REFUSED"
m119 row5a_backup; BD=$(bdir); t "migration preparation: backup under the guard, refs restored" is 0 "PASS (before-row) the writer guard is in force" "M119 BACKUP DONE" "M119 RESULT BACKUP PASS"; t "  ... refs" refsok
m119 row5a_apply "$BD"; t "migration 119 applied: ledger 118 -> 119" is 0 "PASS (before-migrate) the writer guard is in force" "M119 RESULT PASS ledger 118 -> 119"; t "  ... refs, ledger" eval 'refsok && [ "$(ledger)" = 119 ]'
g state; t "the guard is still set after the migration" is 0 "WG STATE SUSPENDED ledger=119 release-head=118 running=yes" "NOT PERMITTED"; t "  ... the import connection is still refused" refused; t "  ... 7d92042f's stand-in still serves at 119" [ "$(http /api/health)$(http /players)" = 200200 ]
m119 row8_checks; t "row 8's questions to the database: 119 and guarded" is 0 "PASS the 119 state" "PASS (before-promote)"
activate "$NEW" promote; sleep 3; t "activation: the new release serves and can read what 119 opened" [ "$(http /api/health)" = 200 ]
g clear accepted "$K" "$NEW" "$(inv)" "wgev1:$NEW:$(inv):$(date +%s):$(printf a%.0s {1..64})"; t "clear before acceptance: refused, no status pass of this start" is 1 "row 10 did not pass here"
accept "$NEW"; t "acceptance: six transcripts of this start give the evidence" is 0 "WG EVIDENCE wgev1:$NEW:$(inv):"
g clear accepted "$K" "$NEW" "$(inv)" "$EV"; t "guard CLEAR: the host confirms journal, health and build itself" is 0 "host: row 10" "host: rows 12 and 15" "host: row 12: health is ok" "host: row 13" "WG RESULT CLEARED (accepted) ledger=119"
m119 m119_writer "$ENVF" open; t "writer access restored" is 0 "WRITER OPEN"; t "  ... a real write statement runs" writes; t "  ... every role as before the guard" [ "$R0" = "$(su_ -c "SELECT rolname, rolsuper, rolcanlogin, rolconnlimit, md5(rolpassword) FROM pg_authid WHERE rolname LIKE 'afldb%' ORDER BY 1")" ]

fresh "2. migration refused"
LB=$(ls -A "$F/backups"); m119 row5a_backup; t "no guard: row 5a refuses before anything" is 1 "the writer guard is not in force"; t "  ... no backup, ledger 118" eval '[ "$LB" = "$(ls -A "$F/backups")" ] && [ "$(ledger)" = 118 ]'
g set 118 $HOLD; K=$(tok); m119 row5a_apply "$F/backups/afldb-r1-m119-pre-20200101T000000Z"; t "no backup of this row: refused" is 1 "is not a backup directory made by row 5a"; t "  ... ledger 118, refs, guard kept" eval '[ "$(ledger)" = 118 ] && refsok && role "$ON"'
M=$CO/src/db/migrations/119_draftguru_gate_app_read.sql; cp "$M" "$RUN/119.ok"; echo "-- x" >> "$M"; m119 row5a_apply x; t "other migration bytes: refused" is 1 "STOP"; cp "$RUN/119.ok" "$M"; t "  ... ledger 118, guard kept" eval '[ "$(ledger)" = 118 ] && role "$ON"'
g clear aborted "$K"; t "nothing was migrated: clear aborted, the writer works" is 0 "WG RESULT CLEARED (aborted)"; t "  ... a write runs" writes

fresh "3. the migration's transaction fails in the database"
g set 118 $HOLD; K=$(tok); m119 row5a_backup; BD=$(bdir); su_w -c "ALTER TABLE player_link_resolutions OWNER TO $SU" > /dev/null
m119 row5a_apply "$BD"; t "the runner fails: STOP, no RESULT" is 1 "STOP the runner exited"; t "  ... rolled back: ledger 118, registry 55, refs restored, guard kept" eval '[ "$(ledger)" = 118 ] && [ "$(su_ -c "SELECT count(*) FROM afldb_meta.app_readable_tables")" = 55 ] && refsok && role "$ON"'
g state; t "  ... state: 118, clear aborted permitted" is 0 "WG STATE SUSPENDED ledger=118" "permitted: clear aborted $K"
su_w -c "ALTER TABLE player_link_resolutions OWNER TO afldb_owner" > /dev/null; m119 row5a_apply "$BD"; t "cause removed, same guard and backup: applied" is 0 "M119 RESULT PASS ledger 118 -> 119"

echo "-- 4. migrated, activation fails (continues case 3)"
activate "$NEW" promote start; t "the new release does not come up" not [ "$(sc is-active "$UNIT")" = active ]
g state; t "state: 119, promoted, not running: may not go on, clear not permitted" is 0 "running=no" "may go on: no" "NOT PERMITTED"
for x in "aborted $K" "accepted $K $NEW $(printf b%.0s {1..32}) wgev1:x"; do g clear $x; t "clear ${x%% *}: refused" is 1 "WG STOP"; done; t "  ... guard kept, writer refused" eval 'role "$ON" && refused'
activate "$OLD" rollback; t "back to 7d92042f at 119: it serves" [ "$(http /api/health)$(http /players)" = 200200 ]; g state; t "  ... clear NOT PERMITTED, guard kept" is 0 "WG STATE SUSPENDED ledger=119 release-head=118 running=yes" "NOT PERMITTED: the database is at 119"

echo "-- 5. activated, acceptance fails, rollback at 119 (continues case 4)"
activate "$NEW" promote journal; t "the new release serves, but wrote an error to its journal" [ "$(http /api/health)" = 200 ]
accept "$NEW"; sleep 1; g clear accepted "$K" "$NEW" "$(inv)" "$EV"; t "transcripts that claim a pass do not help: the host reads the journal itself and refuses" is 1 "NOT SHOWN row 15" "the guard stays"
activate "$NEW" promote; I1=$(inv); accept "$NEW"; E1=$EV; activate "$NEW" -; g clear accepted "$K" "$NEW" "$(inv)" "$E1"; t "a restart after acceptance: the old evidence is refused" is 1 "another release or restart"
accept "$NEW"; su_w -c "REVOKE SELECT ON player_link_resolutions FROM afldb_app" > /dev/null; sleep 1; g clear accepted "$K" "$NEW" "$(inv)" "$EV"; t "health fails after an earlier pass: refused" is 1 "NOT SHOWN row 12"; su_w -c "GRANT SELECT ON player_link_resolutions TO afldb_app" > /dev/null
echo '{"op":"rollback-start"}' >> "$F/releases/events.log"; g clear accepted "$K" "$NEW" "$(inv)" "$EV"; t "a rollback was begun after the pass: refused" is 1 "NOT SHOWN row 10"
activate "$OLD" rollback; g clear accepted "$K" "$NEW" "$(inv)" "$EV"; t "rolled back: clear accepted refused" is 1 "RECOVERY-DR5.md"; g clear aborted "$K"; t "  ... clear aborted refused" is 1 "RECOVERY-DR5.md"
m119 m119_writer "$ENVF" refused; t "  ... at 119 with 7d92042f the import role is still refused" is 0 "WRITER REFUSED"; t "  ... the site's stand-in serves" [ "$(http /api/health)$(http /players)" = 200200 ]

echo "-- 6. database restart, reconnection (continues case 5)"
sc stop "$UNIT"; ipg stop > /dev/null 2>&1; NODB=1 g state; t "database down: UNKNOWN, treated as suspended" is 4 "WG UNKNOWN"; NODB=1 g clear aborted "$K"; t "  ... clear: nothing sent" is 1 "the guard stays"
ipg start > /dev/null 2>&1; activate "$OLD" -; g state; t "after the restart, from a new process: the same guard, the token is printed again" is 0 "WG STATE SUSPENDED ledger=119" "token=$K"; t "  ... the import connection is refused" refused

echo "-- 7. recovery through a later release (continues case 6)"
m119 row5a_backup; t "a new sitting at 119: row 5a says ALREADY APPLIED" is 0 "M119 RESULT ALREADY APPLIED"
activate "$LATER" promote; accept "$LATER"; g clear accepted "$K" "$LATER" "$(inv)" "$EV"; t "a candidate with another commit is not known to this script: refused (the limit of RECOVERY-DR5.md)" is 1 "WG STOP"; t "  ... guard kept" role "$ON"
activate "$NEW2" promote; accept "$NEW2"; g clear accepted "$K" "$NEW2" "$(inv)" "$EV"; t "a second build of CAND, accepted: CLEARED with the first sitting's token" is 0 "WG RESULT CLEARED (accepted) ledger=119 release=$NEW2"; t "  ... a write runs" writes

fresh "8. interrupted SET and CLEAR, over the socket"
KB='wg_write() { kill -9 $$; }'; KA='eval "$(declare -f wg_write | sed "1s/wg_write/wg_write0/")"; wg_write() { wg_write0 "$@"; kill -9 $$; }'   # $$ is the guard process this test started
HK=$KB g set 118 $HOLD; t "SET killed before its transaction: nothing changed" role "$OFF"; HK=$KA g set 118 $HOLD; t "SET killed after its commit: suspended, with its marker" role "$ON"
g state; t "  ... a new session finds it complete" is 0 "WG STATE SUSPENDED ledger=118"; K=$(tok); g set 118 $HOLD; t "  ... set again: the same guard" is 0 "already set" "token=$K"
HK=$KB g clear aborted "$K"; t "CLEAR killed before its transaction: still set" role "$ON"; HK=$KA g clear aborted "$K"; t "CLEAR killed after its commit: open, no marker" role "$OFF"; g state; t "  ... state says OPEN" is 0 "WG STATE OPEN"; t "  ... a write runs" writes
g set 118 $HOLD; K=$(tok); m119 row5a_backup; BD=$(bdir)
m119 killed_open; t "row 5a killed inside its bracket: the refs are left open" not refsok
m119 row5a_apply "$BD"; t "  ... the next apply repairs them and migrates, under the same guard" is 0 "REPAIR an interrupted bracket" "M119 RESULT PASS ledger 118 -> 119"; t "  ... refs, guard" eval 'refsok && role "$ON"'

sc stop "$UNIT"; su_w -c "ALTER ROLE afldb_import LOGIN" -c "COMMENT ON ROLE afldb_import IS NULL" > /dev/null
[ -z "$(git -C "$CO" status --porcelain)" ] || die "the checkout was changed"
echo "RAW $RAW"; echo "CRR RESULT cr-run: $NP passed, $NF failed"; [ $NF = 0 ]
