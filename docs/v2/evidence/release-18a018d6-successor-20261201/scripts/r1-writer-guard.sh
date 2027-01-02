#!/usr/bin/env bash
# r1-writer-guard.sh (C8 r7; r8: clear reads the host itself; r9, 31 Dec 2026: one lock with promote and rollback, evidence bound to this suspension, takeover, lift; r10, 31 Dec 2026, answers to review part 3: the journal is read again after the last request and after the change, takeover and lift need the running release; r11, 1 Jan 2027, answers to review part 4: what the end of a lift's decision does and does not do, a repeated takeover says whether the service runs; r12, 1 Jan 2027, answers to review part 5: a lift whose answer was lost ends UNKNOWN, and the interval after the last look at the end of a decision is named; r13, 2 Jan 2027, answers to review part 6: a clear or lift without a known end stays UNRESOLVED until set has shut it out; UNDATED; the owner approved BUILDING AND REHEARSING it on 30 December 2026, review finding A11; its use on production is NOT approved; NOT RUN there)
# The writer guard (D-R5): while the database and the serving release may be at different migrations, the database role afldb_import cannot log in. Every GAP-029
# production stage writes with that role, from whatever checkout, revision or shell it is started. So do the nightly imports, the promotion of e-mail submissions and
# most admin edits: they are refused too while the guard is set. Public pages, sign-in, telemetry and backups use other roles.
#
#   set 118 <HOLD_ID>   root; RUNBOOK row 5g, before row 5a: suspend, at ledger 118 with 7d92042f serving, inside the active access hold
#   set 119             root; suspend (again) at ledger 119: before a rollback after a clear, or in a later sitting that starts at 119
#                       Both: also the one way to settle a clear or a lift whose end is not known (r13, review R12-02): see wg_open
#   state               root; READ-ONLY; what the role, the ledger and the serving release are, whether the release may go on, whether a clear is permitted
#   clear aborted <TOKEN>                              root; nothing was migrated: ledger 118 and 7d92042f serving
#   clear accepted <TOKEN> <NEW_ID> <INV> <EVIDENCE>   root; ledger 119, CAND serving and accepted (rows 10 to 15) SINCE THIS SUSPENSION. The host reads for itself, twice, the
#                      second time directly before the change: the start of the service, its status pass and that nothing was activated after it, its journal since that start, its
#                      health and which build it serves. It cannot know the raw-head check, the ticks, the public checks and the browser: those are the owner's statement, through <EVIDENCE>
#   evidence <SIT> <NEW_ID> <INV> <TOKEN> <SINCE>      workstation; reads the saved transcripts of rows 10 to 15 and prints <EVIDENCE>; `state` prints <TOKEN> and <SINCE>
#   takeover <TOKEN> <PREDECESSOR> <SUCCESSOR> <DECISION>   root; the script of a LATER candidate adopts this suspension. The role stays suspended throughout. The two releases are
#                      constants of that later packet; this packet names no predecessor, so here the mode refuses. The service must run from the linked release (r10)
#   lift <TOKEN> <DECISION>   root; NOT APPROVED; the emergency lift of RECOVERY-DR5.md. Works only with the owner's own decision file for exactly this suspension, once, while
#                      the decision is in force, and only while the service runs from the linked release (r10). The end of the decision (until=) is checked before the change and, the last time, inside the
#                      transaction directly before its COMMIT. Between that look and the completion of the COMMIT the end can still pass (moments; longer if the server stalls there): then the
#                      change is made all the same, and this run suspends the role again, if it still lives (r12, review R11-02).
#                      NOTHING ends a lift that was made: afterwards the role stays open until the owner runs set again by that time (r11, review R10-03). `state` says OVERDUE after it. There is NO lift and NO takeover for an outage: neither is built, and neither is approved
#
# What it writes: one transaction that sets the role NOLOGIN and stores a marker as the role's comment (release, token, time, digest of the role's other attributes);
# clear is one transaction that sets LOGIN and removes that marker. So an interrupted run leaves either the whole change or none of it, and `state` tells which. Both
# survive a lost session and a reboot. Nothing here ends a database session, changes another role, or lifts the guard after a time.
# It does NOT stop: a superuser, or somebody who starts a tool with the connection of afldb_owner. (Eight of the nine GAP-029 tools refuse any role but afldb_import;
# apply-gap029-match-events-production.ts of this candidate does not check it, so nobody runs it while the guard is set: RECOVERY-DR5.md, "The label tool".)
# No time, checkpoint or generated text lifts the guard. After a clear or a lift the release, its start and the ledger are read once more; if they are not the ones that were
# judged, the same run suspends the role again. What no script can close: PostgreSQL and systemd share no transaction, so a restart that nobody announced can fall between the last
# look and the commit (moments). The role can then log in until this run has suspended it again; if this run is killed there too, `state` says so (exit 4), and r1-rollback.sh does not
# start the old release without the guard (its emergency form, for a server that does not answer, moves the links and forbids the restart).
# Last line: WG RESULT ... (exit 0) | WG STOP ... (1: this run changed nothing) | WG HELD ... (3: suspended, but the release may not go on)
#            | WG UNKNOWN ... (4: also `state` when the role is inconsistent, lifted by hand, or open while the releases differ; run state; until it answers, the release is stopped; after a clear or a lift treat the
#              writers as possibly open until set ends with WG RESULT SET: that the role reads as suspended settles nothing (r13); after every other command the role as suspended, and count on neither)
# <WG_DIR>/history gets one line before each change and one after its end is known, so a clear or a lift that was cut, or whose answer was lost, is recognised (wg_open) until set has settled it. Test seam: R1_LIB_ONLY=1 when sourced; every constant below is assigned here, so nothing in the environment changes a real run.
# --- R6 r12 use lease (Astra release case 3): byte-identical in r1-p2-ff.sh, r1-p3-build.sh, r1-p4-gate-promote.sh, r1-p5-accept.sh, r1-m119-migrate.sh
# afldb_lease HOLD_ID takes the access hold's use lease SHARED on fd 9 and keeps it until this script exits (node and git children
# inherit it), then checks UNDER the lease that HOLD_ID is the ACTIVE hold on the live access epoch and boot. While any process
# holds the lease, the hold cannot release the access lock (its release marks state=releasing and waits for the lease EXCLUSIVE)
# and apply, backout and invalidate refuse, so the GO's access epoch stays live for the whole of this block. afldb_lease_check
# repeats the checks (the lease still held) before a block's one write. A refusal changes nothing. Never used by rollback.
AFLDB_LEASE=/run/afldb-access/use.lock; AFLDB_HOLD=/run/afldb-access/hold; AFLDB_EPOCH=/var/lib/afldb-access/epoch
afldb_root_file() { # PATH: a regular, non-link file owned by root that group and others cannot write
  [ ! -L "$1" ] && [ -f "$1" ] && [ "$(stat -c %u "$1")" = 0 ] && [ $((0$(stat -c %a "$1") & 022)) = 0 ]
}
afldb_lease_check() { # HOLD_ID STAGE: under the lease, HOLD_ID is the ACTIVE hold on the live epoch and boot
  local id=$1 st=$2 line w rid= rep= rboot= rpid= rpst= rstate= s live boot
  afldb_root_file "$AFLDB_HOLD" || { echo "LEASE STOP ($st): no access hold record $AFLDB_HOLD (root-owned, regular): no hold is active; nothing was changed"; return 1; }
  line=$(head -n 1 -- "$AFLDB_HOLD" 2> /dev/null) || line=
  for w in $line; do case $w in hold-id=*) rid=${w#*=};; epoch=*) rep=${w#*=};; boot=*) rboot=${w#*=};; pid=*) rpid=${w#*=};;
    pstart=*) rpst=${w#*=};; state=*) rstate=${w#*=};; esac; done
  [[ $rid =~ ^[0-9a-f]{16}$ && $rep =~ ^[0-9a-f]{32}$ && $rboot =~ ^[0-9a-f]{32}$ && $rpid =~ ^[1-9][0-9]*$ && $rpst =~ ^[0-9]+$ && $rstate =~ ^(active|releasing)$ ]] \
    || { echo "LEASE STOP ($st): the hold record is malformed or older than r12 (no state=); nothing was changed"; return 1; }
  [ "$rid" = "$id" ] || { echo "LEASE STOP ($st): the hold on record is $rid, not $id; nothing was changed"; return 1; }
  [ "$rstate" = active ] || { echo "LEASE STOP ($st): hold $id is $rstate (it was ended: release, end of input or a signal), so the GO may no longer be used; nothing was changed"; return 1; }
  s=$(cat "/proc/$rpid/stat" 2> /dev/null) || s=
  s=${s##*) }; set -f; set -- $s; set +f
  [ -n "$s" ] && [ "$1" != Z ] && [ "$1" != X ] && [ "${20:-}" = "$rpst" ] || { echo "LEASE STOP ($st): hold $id's process $rpid has ended (killed, or its session was lost); nothing was changed"; return 1; }
  boot=$(tr -d '-' < /proc/sys/kernel/random/boot_id 2> /dev/null) || boot=unreadable
  [ "$boot" = "$rboot" ] || { echo "LEASE STOP ($st): the live boot is $boot, not hold $id's $rboot; nothing was changed"; return 1; }
  afldb_root_file "$AFLDB_EPOCH" || { echo "LEASE STOP ($st): the access epoch $AFLDB_EPOCH is not a root-owned regular file; nothing was changed"; return 1; }
  live=$(head -c 40 "$AFLDB_EPOCH"); [[ $live =~ ^[0-9a-f]{32}$ ]] || live=malformed
  [ "$live" = "$rep" ] || { echo "LEASE STOP ($st): the live access epoch is $live, not hold $id's $rep: the GO is VOID; nothing was changed"; return 1; }
  echo "LEASE ACTIVE ($st): hold-id=$id epoch=$rep boot=$rboot; the use lease is held by pid $$ until this block exits"
}
afldb_lease() { # HOLD_ID: take the use lease SHARED on fd 9 (non-blocking), then afldb_lease_check
  local id=$1
  [[ $id =~ ^[0-9a-f]{16}$ ]] || { echo "LEASE STOP: HOLD_ID must be the 16-hex hold-id that afldb-phase4.sh hold printed ACTIVE; nothing was changed"; return 1; }
  afldb_root_file "$AFLDB_LEASE" || { echo "LEASE STOP: no use lease $AFLDB_LEASE (root-owned, regular) on this boot: no r12 hold has made one; nothing was changed"; return 1; }
  { exec 9< "$AFLDB_LEASE"; } 2> /dev/null || { echo "LEASE STOP: cannot open $AFLDB_LEASE (arm reads it through its group); nothing was changed"; return 1; }
  flock -n -s 9 || { echo "LEASE STOP: the use lease is held EXCLUSIVELY (an access change is running, or the hold has drained it); nothing was changed"; return 1; }
  [ "$(stat -Lc %d:%i "/proc/$$/fd/9")" = "$(stat -c %d:%i "$AFLDB_LEASE")" ] || { echo "LEASE STOP: $AFLDB_LEASE was replaced after it was opened; nothing was changed"; return 1; }
  afldb_lease_check "$id" start
}
# --- end of the r12 use lease
# --- C8 r9 serving lock: byte-identical in r1-p4-gate-promote.sh, r1-rollback.sh and r1-writer-guard.sh
r1_serving_lock() { # ROOT OWNER-UID make|need SECONDS: one promotion, rollback, clear or lift at a time: an exclusive lock on fd 5 until this process and its children have ended
  local l=$1/.r1-serving.lock
  if [ "$3" = make ] && [ ! -e "$l" ] && [ ! -L "$l" ]; then (set -o noclobber; umask 022; : > "$l") 2> /dev/null || true; fi
  [ ! -L "$l" ] && [ -f "$l" ] && [ "$(stat -c %u "$l")" = "$2" ] || { echo "STOP the serving lock $l is missing or is not a plain file of the release account; nothing was changed"; return 1; }
  { exec 5< "$l"; } 2> /dev/null || { echo "STOP cannot open the serving lock $l; nothing was changed"; return 1; }
  flock -w "$4" 5 || { echo "STOP a promotion, a rollback, a clear or a lift is running (it holds $l): wait for its result; nothing was changed"; return 1; }
  [ "$(stat -Lc %d:%i "/proc/$$/fd/5")" = "$(stat -c %d:%i "$l")" ] || { echo "STOP the serving lock $l was replaced after it was opened; nothing was changed"; return 1; }
}
# --- end of the C8 r9 serving lock

WG_DB=afldb_prod; WG_SYSID=7674454702926115004; WG_OID=66668; WG_PORT=5432; WG_CLUSTER=16/main   # as CAND's own profile.production.env names production
WG_ROLE=afldb_import; WG_REL=3439bb3f3c5e; WG_OLD=7d92042fd110-XWruOm_9nLCSMY8nGPqYU
WG_L118=118_fixtures_unconfirmed_participants.sql; WG_N118=e3ffb49ed6c57416d7d8773be318c0087edd4a0777a9efccf865e700363d8a0b
WG_L119=119_draftguru_gate_app_read.sql; WG_N119=e8692e64e5224fef1d191fd6a4551b303f0387cbf05627f53fd1cd72816003cf
WG_S119=506dc73e61362ec575c3deff3c77d8c23438295a89bdec8d52fa9cb5820c939a
WG_ROOT=/home/arm/afldb-releases; WG_UNIT=afldb; WG_PROC=/proc; WG_DIR=/root/afldb-r1-guard; WG_EVMAX=3600; WG_ACTMIN=1800; WG_TICKMIN=1800
# What a later candidate's packet changes, and nothing else: WG_REL; WG_PRED (the one release whose suspension it may adopt; empty here: none); and, if it brings a migration of its
# own, WG_HEAD (its number) with WG_LX, WG_NX and WG_SX (that ledger's last name, names digest and checksum), as reviewed literals.
WG_PRED=; WG_HEAD=119; WG_LX=; WG_NX=; WG_SX=
wg_res() { # the marker's exact forms, from the constants
  local ts='20[0-9]{2}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}Z' id='[A-Za-z0-9-]{4,64}'
  local tail="token=([0-9a-f]{32}) set=($ts) was=login attrs=([0-9a-f]{64})( after=($id))?( from=([0-9a-f]{12}(,[0-9a-f]{12})*) taken=($ts) decision=($id))?"
  WG_MRE="^afldb\\.writer_guard\\.v1 release=$WG_REL $tail\$"; WG_PRE="^afldb\\.writer_guard\\.v1 release=${WG_PRED:-none} $tail\$"
  WG_XRE="^afldb\\.writer_guard_exception\\.v1 release=($WG_REL|${WG_PRED:-none}) decision=($id) at=$ts until=($ts) token=[0-9a-f]{32}\$"
}
wg_psql() { ( cd / && env -i PATH=/usr/bin:/bin LC_ALL=C PGCONNECT_TIMEOUT=10 runuser -u postgres -- psql -X -q -At -v ON_ERROR_STOP=1 -h /var/run/postgresql -p "$WG_PORT" -d "$WG_DB" "$@" ); }   # SQL on stdin
wg_sc() { systemctl show "$WG_UNIT" -p "$1" --value; }
wg_jc() { journalctl -u "$WG_UNIT" --no-pager -o json -q "$@"; }
wg_http() { ( cd / && env -i PATH=/usr/bin:/bin curl -q -s --noproxy '*' -m 15 -w '\n%{http_code}' "http://127.0.0.1:$1$2" ); }   # loopback only; body, then the code on the last line
# everything about the role except LOGIN: a change of any of it between set and clear is not this procedure's
WG_ATTRS="encode(sha256(convert_to(concat_ws('|', r.rolsuper, r.rolinherit, r.rolcreaterole, r.rolcreatedb, r.rolreplication, r.rolbypassrls, r.rolconnlimit, coalesce(r.rolvaliduntil::text, ''),
  coalesce((SELECT string_agg(s.setdatabase || ':' || array_to_string(s.setconfig, ','), ';' ORDER BY s.setdatabase) FROM pg_db_role_setting s WHERE s.setrole = r.oid), ''),
  coalesce((SELECT string_agg(g.rolname, ',' ORDER BY g.rolname) FROM pg_auth_members m JOIN pg_roles g ON g.oid = m.roleid WHERE m.member = r.oid), '')), 'UTF8')), 'hex')"
WG_NAMES="(SELECT encode(sha256(convert_to(coalesce(string_agg(name, E'\n' ORDER BY name COLLATE \"C\") || E'\n', ''), 'UTF8')), 'hex') FROM afldb_meta.schema_migrations)"

wg_read() { # one read-only transaction; prints key|value lines, 'end|ok' last
  wg_psql << SQL
SET TIME ZONE 'UTC'; SET statement_timeout = '20s'; SET default_transaction_read_only = on;
BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY;
SELECT 'ident|' || current_database() || '|' || c.system_identifier || '|' || d.oid || '|' || current_setting('port') || '|' || current_setting('cluster_name') || '|' || pg_is_in_recovery() FROM pg_control_system() c, pg_database d WHERE d.datname = current_database();
SELECT 'ledger|' || count(*) || '|' || coalesce(max(name COLLATE "C"), 'none') FROM afldb_meta.schema_migrations;
SELECT 'names|' || $WG_NAMES;
SELECT 'sum119|' || coalesce((SELECT checksum FROM afldb_meta.schema_migrations WHERE name = '$WG_L119'), 'none');
SELECT 'sumx|' || coalesce((SELECT checksum FROM afldb_meta.schema_migrations WHERE name = '${WG_LX:-none}'), 'none');
SELECT 'login|' || r.rolcanlogin FROM pg_roles r WHERE r.rolname = '$WG_ROLE';
SELECT 'attrs|' || $WG_ATTRS FROM pg_roles r WHERE r.rolname = '$WG_ROLE';
SELECT 'attrlist|' || concat_ws(' ', 'super=' || r.rolsuper, 'inherit=' || r.rolinherit, 'createrole=' || r.rolcreaterole, 'createdb=' || r.rolcreatedb, 'replication=' || r.rolreplication, 'bypassrls=' || r.rolbypassrls, 'connlimit=' || r.rolconnlimit, 'validuntil=' || coalesce(r.rolvaliduntil::text, 'none'), 'settings=[' || replace(coalesce((SELECT string_agg(s.setdatabase || ':' || array_to_string(s.setconfig, ','), ';' ORDER BY s.setdatabase) FROM pg_db_role_setting s WHERE s.setrole = r.oid), ''), E'\n', ' ') || ']', 'memberof=[' || coalesce((SELECT string_agg(g.rolname, ',' ORDER BY g.rolname) FROM pg_auth_members m JOIN pg_roles g ON g.oid = m.roleid WHERE m.member = r.oid), '') || ']') FROM pg_roles r WHERE r.rolname = '$WG_ROLE';
SELECT 'comment|' || replace(coalesce(shobj_description(r.oid, 'pg_authid'), ''), E'\n', ' ') FROM pg_roles r WHERE r.rolname = '$WG_ROLE';
SELECT 'members|' || coalesce(string_agg(g.rolname, ',' ORDER BY g.rolname), '') FROM pg_auth_members m JOIN pg_roles g ON g.oid = m.member WHERE m.roleid = '$WG_ROLE'::regrole;
SELECT 'prepared|' || count(*) FROM pg_prepared_xacts WHERE owner = '$WG_ROLE';
SELECT 'otherwriters|' || coalesce(string_agg(r.rolname, ',' ORDER BY r.rolname), '') FROM pg_roles r WHERE r.rolcanlogin AND NOT r.rolsuper AND r.rolname <> '$WG_ROLE' AND has_table_privilege(r.oid, 'public.matches', 'INSERT, UPDATE, DELETE');
SELECT 'databases|' || coalesce(string_agg(d.datname, ',' ORDER BY d.datname), '') FROM pg_database d WHERE d.datallowconn AND has_database_privilege('$WG_ROLE', d.oid, 'CONNECT');
SELECT 'migrator|' || count(*) FROM pg_stat_activity WHERE usename = 'afldb_owner' AND datname = current_database();
SELECT 'sessions|' || count(*) FROM pg_stat_activity WHERE usename = '$WG_ROLE';
SELECT 'session|pid=' || pid || ' database=' || coalesce(datname, '?') || ' state=' || coalesce(state, '?') || ' application=' || regexp_replace(application_name, '[^A-Za-z0-9._:/ -]', '?', 'g') || ' since=' || to_char(backend_start, 'HH24:MI:SS') || 'Z' FROM pg_stat_activity WHERE usename = '$WG_ROLE' ORDER BY pid LIMIT 20;
COMMIT;
SELECT 'end|ok';
SQL
}
wg_v() { sed -n "s/^$1|//p" <<< "$W_ALL" | head -n 1; }
wg_db() { # reads the database; sets W_*; returns 1 when unreadable or not exactly production's database
  W_ALL=$(wg_read 2>&1) || { printf '%s\n' "$W_ALL" | grep -iE 'error|fatal' | head -n 3 | sed 's/^/  /'; echo "WG the database could not be read"; return 1; }
  grep -qx 'end|ok' <<< "$W_ALL" || { echo "WG the database read is incomplete"; return 1; }
  [ "$(wg_v ident)" = "$WG_DB|$WG_SYSID|$WG_OID|$WG_PORT|$WG_CLUSTER|false" ] || { echo "WG this is not the expected database in the expected cluster: it reads $(wg_v ident)"; return 1; }
  W_LOGIN=$(wg_v login); W_ATTRS=$(wg_v attrs); W_COMMENT=$(wg_v comment); W_MEMBERS=$(wg_v members); W_PREP=$(wg_v prepared); W_OTHER=$(wg_v otherwriters); W_SESS=$(wg_v sessions)
  [[ $W_LOGIN =~ ^(true|false)$ && $W_ATTRS =~ ^[0-9a-f]{64}$ && $W_SESS =~ ^[0-9]+$ && $W_PREP =~ ^[0-9]+$ ]] || { echo "WG the role $WG_ROLE could not be read"; return 1; }
  case "$(wg_v ledger)|$(wg_v names)|$(wg_v sum119)" in
    "118|$WG_L118|$WG_N118|none") W_LEDGER=118;; "119|$WG_L119|$WG_N119|$WG_S119") W_LEDGER=119;; *) W_LEDGER=other;; esac
  [ -z "$WG_LX" ] || [ "$(wg_v ledger)|$(wg_v names)|$(wg_v sum119)|$(wg_v sumx)" != "$WG_HEAD|$WG_LX|$WG_NX|$WG_S119|$WG_SX" ] || W_LEDGER=$WG_HEAD
  W_TOKEN=; W_SET=; W_MATTRS=; W_AFTER=; W_FROM=; W_SINCE=; W_UNTIL=; W_XDEC=; W_KIND=none; wg_res
  if [[ $W_COMMENT =~ $WG_MRE ]]; then W_KIND=guard; elif [ -n "$WG_PRED" ] && [[ $W_COMMENT =~ $WG_PRE ]]; then W_KIND=predecessor; fi
  if [ $W_KIND != none ]; then W_TOKEN=${BASH_REMATCH[1]}; W_SET=${BASH_REMATCH[2]}; W_MATTRS=${BASH_REMATCH[3]}; W_AFTER=${BASH_REMATCH[5]}; W_FROM=${BASH_REMATCH[7]}; W_SINCE=${BASH_REMATCH[9]:-$W_SET}   # W_SINCE: acceptance counts only from here
  elif [[ $W_COMMENT =~ $WG_XRE ]]; then W_KIND=exception; W_XDEC=${BASH_REMATCH[2]}; W_UNTIL=${BASH_REMATCH[3]}
  elif [ -n "$W_COMMENT" ]; then W_KIND=foreign; fi
  W_BAD=
  [ -z "$W_MEMBERS" ] || W_BAD="$W_BAD role(s) that are members of $WG_ROLE, so can act as it: $W_MEMBERS;"
  [ "$W_PREP" = 0 ] || W_BAD="$W_BAD $W_PREP prepared transaction(s) of $WG_ROLE;"
  [ "$W_OTHER" = afldb_owner ] || W_BAD="$W_BAD login roles that can write public.matches besides $WG_ROLE: '${W_OTHER:-none}', expected afldb_owner alone;"
  case $W_LOGIN/$W_KIND in
    true/none) W_ROLE=OPEN;; true/exception) W_ROLE=EXCEPTION;;
    false/guard) if [ "$W_ATTRS" = "$W_MATTRS" ]; then [ "$W_SESS" = 0 ] && W_ROLE=SUSPENDED || W_ROLE=HELD; else W_ROLE=INCONSISTENT; W_BAD="$W_BAD the role's other attributes changed since the guard was set;"; fi;;
    false/predecessor) if [ "$W_ATTRS" = "$W_MATTRS" ]; then W_ROLE=PREDECESSOR; else W_ROLE=INCONSISTENT; W_BAD="$W_BAD the role's other attributes changed since the guard was set;"; fi;;
    true/guard|true/predecessor) W_ROLE=INCONSISTENT; W_BAD="$W_BAD the marker says suspended, but the role can log in: somebody lifted it by hand;";;
    false/none) W_ROLE=INCONSISTENT; W_BAD="$W_BAD the role cannot log in and carries no marker: this procedure did not disable it;";;
    *) W_ROLE=INCONSISTENT; W_BAD="$W_BAD the role carries a comment that is not this procedure's;";; esac
  return 0
}
wg_serving() { # reads the serving release; sets S_ID, S_KIND (old, own, pred or ?), S_HEAD (a migration head or ?), S_RUN (yes|no), S_INV, S_WHY
  local l d m c a n h
  S_ID=?; S_KIND=?; S_HEAD=?; S_RUN=no; S_INV=; S_WHY=
  l=$(readlink "$WG_ROOT/current" 2> /dev/null) || { S_WHY="the link current is unreadable"; return 0; }
  [[ $l =~ ^releases/([A-Za-z0-9_-]{1,96})$ ]] || { S_WHY="the link current has an unexpected form"; return 0; }
  S_ID=${BASH_REMATCH[1]}; d=$WG_ROOT/releases/$S_ID
  [ -d "$d" ] || { S_WHY="the release directory of $S_ID is missing"; return 0; }
  h=$(grep -E '^  "migrationHead": ' "$d/release.json" 2> /dev/null | sed -E 's/^  "migrationHead": "?([^",]*)"?,?$/\1/') || h=
  if [ "$S_ID" = "$WG_OLD" ]; then S_KIND=old; case $h in ''|null|"$WG_L118") S_HEAD=118;; *) S_WHY="release.json of $S_ID names another migration head";; esac   # 7d92042f was built before the field existed
  elif [[ $S_ID =~ ^$WG_REL-[A-Za-z0-9_-]{1,64}$ ]]; then S_KIND=own; if [ "$h" = "${WG_LX:-$WG_L119}" ]; then S_HEAD=$WG_HEAD; else S_WHY="release.json of $S_ID does not record migration head $WG_HEAD"; fi
  elif [ -n "$WG_PRED" ] && [[ $S_ID =~ ^$WG_PRED-[A-Za-z0-9_-]{1,64}$ ]]; then S_KIND=pred; if [ "$h" = "$WG_L119" ]; then S_HEAD=119; else S_WHY="release.json of $S_ID does not record migration head 119"; fi
  else S_WHY="$S_ID is neither 7d92042f nor a build of CAND"; fi
  a=$(wg_sc ActiveState 2> /dev/null) || a=; m=$(wg_sc MainPID 2> /dev/null) || m=; n=$(wg_sc NRestarts 2> /dev/null) || n=; S_INV=$(wg_sc InvocationID 2> /dev/null) || S_INV=
  c=$(readlink "$WG_PROC/${m:-0}/cwd" 2> /dev/null) || c=
  if [ "$a" = active ] && [ "$n" = 0 ] && [[ $S_INV =~ ^[0-9a-f]{32}$ ]] && [ -n "$c" ] && [ "$c" = "$(realpath "$d")" ]; then S_RUN=yes
  else S_WHY="${S_WHY:+$S_WHY; }the running service is not shown to be $S_ID (state ${a:-?}, automatic restarts ${n:-?})"; fi
}
wg_facts() {
  echo "  database $WG_DB, cluster $WG_CLUSTER: the expected ones"
  echo "  ledger $(wg_v ledger) (names digest $(wg_v names | cut -c1-12)): $([ "$W_LEDGER" = other ] && echo 'NEITHER the 118 nor the 119 state' || echo "the $W_LEDGER state")"
  echo "  serving release $S_ID, migration head $S_HEAD, running from it: $S_RUN${S_WHY:+ ($S_WHY)}"
  echo "  role $WG_ROLE: login $W_LOGIN, marker $W_KIND${W_TOKEN:+ token=$W_TOKEN set=$W_SET}${W_FROM:+ from=$W_FROM taken=$W_SINCE}${W_AFTER:+ after-lift=$W_AFTER}${W_XDEC:+ decision=$W_XDEC until=$W_UNTIL}, sessions $W_SESS"
  echo "  its other attributes now: $(wg_v attrlist) (digest $(cut -c1-12 <<< "$W_ATTRS"))"
  grep '^session|' <<< "$W_ALL" | sed 's/^session|/    session /' || true
  echo "  databases of this cluster the role may connect to (the guard acts on all of them): $(wg_v databases)"
  [ -z "$W_BAD" ] || echo "  PROBLEM:$W_BAD"
}
wg_lock() { # one set or clear at a time
  [ ! -L "$WG_DIR" ] && [ -d "$WG_DIR" ] || { echo "WG STOP $WG_DIR is missing: do the block guard-stage first; this run changed nothing"; return 1; }
  { exec 6>> "$WG_DIR/lock"; } 2> /dev/null && flock -n 6 || { echo "WG STOP another set or clear is running (or $WG_DIR/lock cannot be opened); this run changed nothing"; return 1; }
}
wg_busy() { # need|make|if-there: nothing else that activates a release runs now, and nothing of that kind can start until this process ends
  if [ -e "$AFLDB_LEASE" ] || [ -L "$AFLDB_LEASE" ]; then   # no lease file on this boot = no release row can be running
    afldb_root_file "$AFLDB_LEASE" && { exec 8< "$AFLDB_LEASE"; } 2> /dev/null && flock -n -x 8 || { echo "WG STOP a release row or an access change is running (the use lease is taken): wait for it; this run changed nothing"; return 1; }
  fi
  if [ "$1" = make ] && [ ! -e "$WG_ROOT/.r1-serving.lock" ] && [ ! -L "$WG_ROOT/.r1-serving.lock" ]; then   # no promotion has run on this host yet: made here, and given to the release account
    local n; n=$(mktemp "$WG_ROOT/.r1-serving.lock.XXXXXXXX") && chown -h "$(stat -c %u:%g "$WG_ROOT")" "$n" && ln -T "$n" "$WG_ROOT/.r1-serving.lock" 2> /dev/null; [ -z "$n" ] || rm -f -- "$n"   # complete under another name first; nothing is replaced; no chmod: it would follow a link put in its place
  fi
  if [ "$1" != if-there ] || [ -e "$WG_ROOT/.r1-serving.lock" ] || [ -L "$WG_ROOT/.r1-serving.lock" ]; then
    r1_serving_lock "$WG_ROOT" "$(stat -c %u "$WG_ROOT")" need 0 || { echo "WG STOP the serving lock is not free (above); this run changed nothing"; return 1; }; fi
}
wg_hist() { ( printf '%s %s\n' "$(date -u +%FT%TZ)" "$*" >> "$WG_DIR/history" && sync -- "$WG_DIR/history" ) 2> /dev/null; }
wg_cut() { [ -f "$WG_DIR/history" ] && [[ $(tail -n 1 "$WG_DIR/history") =~ ^[^\ ]+\ (CLEARING|LIFTING)\  ]]; }   # the last change was announced and never confirmed
wg_open() { # 0 = a clear or a lift of the present suspension (W_TOKEN) was announced, and nothing shows how it ended: it may still arrive, however often the role reads as suspended (r13, review R12-02).
  # 1 = none. Read from the history, which every clear and lift must have written before its change. A history that cannot be read, or does not know this suspension, shows nothing: 0
  local h; WG_OWHY="a clear or a lift of this suspension was sent, and its end is not known"
  h=$(grep -F " token=$W_TOKEN" -- "$WG_DIR/history" 2> /dev/null) || { WG_OWHY="$WG_DIR/history cannot be read or does not name this suspension, so whether a clear or a lift was sent is not known"; return 0; }
  [[ $(tail -n 1 <<< "$h") =~ ^[^\ ]+\ (CLEARING|LIFTING)\  ]]
}
wg_ended() { wg_hist "$1 token=$2" || echo "  RECORD $WG_DIR/history could not be written: state will call this $3 unresolved until set has run"; }   # REFUSED (the server said no, so its transaction is over) or UNSENT (this run stopped before it sent anything)
wg_mark() { # sets WG_TOK and WG_MARK for a new suspension by this release
  WG_TOK=$(tr -d - < /proc/sys/kernel/random/uuid) && [[ $WG_TOK =~ ^[0-9a-f]{32}$ ]] || return 1
  WG_MARK="afldb.writer_guard.v1 release=$WG_REL token=$WG_TOK set=$(date -u +%FT%TZ) was=login attrs=$W_ATTRS"; [ "$W_KIND" != exception ] || WG_MARK="$WG_MARK after=$W_XDEC"
  wg_res; [[ $WG_MARK =~ $WG_MRE ]]
}
WG_NOLOGIN="ALTER ROLE $WG_ROLE NOLOGIN; COMMENT ON ROLE $WG_ROLE IS :'marker';"
wg_resuspend() { # after a change that let the role log in, when what was judged is no longer there. Uses the state just read into W_*
  local out rc=0
  echo "WG RE-SUSPENDING: $1"
  if wg_mark; then out=$(wg_write "$WG_NOLOGIN" "$WG_MARK" true "$W_COMMENT" "$(wg_v names)") || true
    if wg_db > /dev/null && [ "$W_TOKEN" = "$WG_TOK" ]; then wg_hist "RESUSPENDED token=$WG_TOK"; wg_drain || rc=$?; wg_serving; wg_facts
      [ $rc != 4 ] || { echo "WG UNKNOWN the role was suspended again, but the state cannot be read: run state"; return 4; }
      echo "WG HELD RE-SUSPENDED token=$WG_TOK: $1. $WG_ROLE could log in for moments: read which jobs started (RUNBOOK section 4d, reconciliation). $([ $rc = 0 ] && echo 'It has no session now' || echo "$W_SESS session(s) opened meanwhile can still write: run set $WG_HEAD again"). The next clear needs rows 10 to 15 again"; return 3; fi; fi
  echo "WG UNKNOWN $1, and the role could NOT be suspended again: run set $WG_HEAD (or set 118) NOW, then state; owner"; return 4
}
wg_after() { # WANT-ROLE LEDGER ID INV HEAD KIND [ACTIVE-SINCE]: directly after the change: is what was judged still there? 0 yes; 1 no (W_*, S_*, WG_JWHY are read); 2 unreadable
  local i; WG_JWHY=; for i in 1 2 3 4 5 6; do wg_db > /dev/null && break; [ $i != 6 ] || return 2; sleep 1; done
  wg_serving; [ "$W_ROLE/$W_LEDGER/$S_ID/$S_INV/$S_RUN/$S_HEAD/$S_KIND" = "$1/$2/$3/$4/yes/$5/$6" ] || return 1
  [ -z "${7:-}" ] || wg_journal "$7" || return 1   # an acceptance also needs a journal that is still clean (r10, R9-03)
}
wg_journal() { # ACTIVE-SINCE: 0 = the journal of the service can be read and holds no entry at priority err or worse since then; 1 = not shown, WG_JWHY says why
  local j; WG_JWHY=
  j=$(wg_jc -n 1 2> /dev/null) && [ "$(grep -c '^{' <<< "$j")" = 1 ] && j=$(wg_jc -p err --since "$1" 2> /dev/null) || { WG_JWHY="the journal of the service cannot be read"; return 1; }   # the control read proves that an empty answer means "no entry"
  [ -z "$j" ] || { WG_JWHY="$(grep -c '' <<< "$j") journal entries at priority err or worse since the start of the service"; return 1; }
}
wg_write() { # SQL-BODY MARKER WANT_LOGIN WANT_COMMENT LEDGER_DIGEST [UNTIL]: one transaction: re-check everything under a lock on the ledger, then the change. With UNTIL, only before that time by the server's own clock
  # The lock shuts out the migrator and, since r13 (review R12-02), every other write of this function until its transaction has ended. Readers go on. Every write demands the exact
  # marker it was prepared for. So once a later write is committed, an earlier one has either ended before it, or finds another marker and is refused: it cannot arrive any more.
  { cat << SQL
SET TIME ZONE 'UTC'; SET statement_timeout = '15s'; SET lock_timeout = '5s';
BEGIN;
LOCK TABLE afldb_meta.schema_migrations IN SHARE ROW EXCLUSIVE MODE;
SELECT set_config('wg.comment', :'want_comment', true), set_config('wg.attrs', :'want_attrs', true), set_config('wg.names', :'want_names', true), set_config('wg.login', :'want_login', true), set_config('wg.until', :'until', true) \g /dev/null
DO \$wg\$ BEGIN
  IF (SELECT system_identifier::text FROM pg_control_system()) <> '$WG_SYSID' OR current_database() <> '$WG_DB' OR (SELECT oid::text FROM pg_database WHERE datname = current_database()) <> '$WG_OID' THEN RAISE EXCEPTION 'wg: not the expected database'; END IF;
  IF $WG_NAMES <> current_setting('wg.names') THEN RAISE EXCEPTION 'wg: the ledger changed'; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles r WHERE r.rolname = '$WG_ROLE' AND r.rolcanlogin::text = current_setting('wg.login') AND $WG_ATTRS = current_setting('wg.attrs')
    AND coalesce(shobj_description(r.oid, 'pg_authid'), '') = current_setting('wg.comment')) THEN RAISE EXCEPTION 'wg: the role changed since it was read'; END IF;
  IF clock_timestamp() >= nullif(current_setting('wg.until'), '')::timestamptz THEN RAISE EXCEPTION 'wg: the decision has expired'; END IF;
END \$wg\$;
$1
DO \$wg\$ BEGIN IF clock_timestamp() >= nullif(current_setting('wg.until'), '')::timestamptz THEN RAISE EXCEPTION 'wg: the decision has expired'; END IF; END \$wg\$;
COMMIT;
SELECT 'committed|ok';
SQL
  } | wg_psql -v "marker=$2" -v "want_login=$3" -v "want_comment=$4" -v "want_attrs=$W_ATTRS" -v "want_names=$5" -v "until=${6:-}" 2>&1
}
wg_refused() { grep -qE '^ERROR: ' <<< "$1"; }   # the server itself said no (in the read SQL error form); without that, a commit may still be on its way (review F-007)
wg_names() { case $1 in 118) echo "$WG_N118";; 119) echo "$WG_N119";; *) echo "${WG_NX:?}";; esac; }
wg_drain() { # after the commit no NEW session can start; one that was starting shows up within moments: five empty reads in a row, a second apart
  local i ok=0
  for i in $(seq 1 "${WG_POLLS:-15}"); do
    wg_db > /dev/null || return 4
    [ "$W_ROLE" = SUSPENDED ] || [ "$W_ROLE" = HELD ] || return 4
    if [ "$W_SESS" = 0 ]; then ok=$((ok+1)); [ $ok = 5 ] && return 0; else ok=0; fi
    sleep 1
  done
  return 3
}
wg_finish_set() { # after a commit, or for a guard that is already there: is it complete?
  local rc=0; wg_drain || rc=$?
  case $rc in
    0) wg_serving; wg_facts
       [ -z "$W_BAD" ] && [ "$W_LEDGER" = "$1" ] || { echo "WG HELD the role is suspended, but the state is not clean (above): the release may not go on; owner"; return 3; }
       echo "WG RESULT SET ledger=$1 token=$W_TOKEN set=$W_SET: $WG_ROLE cannot log in and has no session; write the token down";;
    3) wg_facts; echo "WG HELD the role is suspended, but $W_SESS session(s) from before are still open and can still write. This run ends none of them. The release may NOT go on: wait for them to finish and run the same set again, or clear"; return 3;;
    *) echo "WG UNKNOWN the state could not be read back: run state; do not go on"; return 4;; esac
}
wg_set() { # LEDGER(118|119|own head) [HOLD_ID]
  local want=$1 out tok mark was=true old=
  wg_lock || return 1
  if [ "$want" = 118 ]; then afldb_lease "${2:-}" || { echo "WG STOP no active access hold (above); this run changed nothing"; return 1; }; fi
  wg_db || { echo "WG STOP nothing was changed by this run"; return 1; }
  wg_serving; wg_facts
  [ "$W_LEDGER" = "$want" ] || { echo "WG STOP the ledger is not the $want state; this run changed nothing"; return 1; }
  if [ "$want" = 118 ]; then [ "$S_HEAD/$S_RUN" = 118/yes ] || { echo "WG STOP 7d92042f is not shown to be the serving release; this run changed nothing"; return 1; }
  else # in an outage at 119 the guard must still be possible: the release is only required to be a known one
    [ "$S_HEAD" != "?" ] || { echo "WG STOP the serving release is not a known one; this run changed nothing"; return 1; }
    [ "$S_RUN" = yes ] || echo "  RECORD the service is not shown to run from that release; the guard is set all the same"; fi
  case $W_ROLE in
    SUSPENDED|HELD) wg_open || { echo "  the guard is already set: nothing is written"; wg_finish_set "$want"; return; }
      was=false; old=$W_TOKEN; echo "  RECORD $WG_OWHY (token $old). One transaction gives the suspension a new token: it waits until an earlier one has ended, and one that comes later is refused, because it was made for the old token";;
    PREDECESSOR) echo "WG STOP the role is suspended by $WG_PRED, the predecessor this packet names: nothing is set anew; use takeover; this run changed nothing"; return 1;;
    INCONSISTENT) if [ "$W_KIND/$W_LOGIN" = guard/true ] && [ "$W_ATTRS" = "$W_MATTRS" ]; then   # lifted by hand: writers were open, so this is a new suspension, never the old one again
        echo "  RECORD somebody lifted the guard by hand (its token was $W_TOKEN): one transaction suspends the role and gives it a new token; what was accepted before does not count"
        W_BAD=${W_BAD/ the marker says suspended, but the role can log in: somebody lifted it by hand;/}
      else echo "WG STOP the role is not in a state this procedure made, or was changed since; it is left as it is; owner; this run changed nothing"; return 1; fi;; esac
  if [ -n "$W_BAD" ]; then   # before the migration nothing is lost by stopping; at 119 a half guard is better than none, and it never counts as set
    [ "$want" != 118 ] || { echo "WG STOP the guard would not cover every writer (PROBLEM above); this run changed nothing"; return 1; }
    echo "  RECORD the guard will not cover every writer (PROBLEM above): the login is suspended all the same; the run then ends HELD, and the rollback waits until that is settled"; fi
  if [ "$W_SESS" != 0 ] && [ "$want" != 118 ]; then echo "  RECORD $W_SESS session(s) are open: at $want the login is suspended all the same, so that no new one starts; the run then ends HELD while they last"   # review F-011
  else [ "$W_SESS" = 0 ] || { echo "WG STOP $W_SESS session(s) of $WG_ROLE are open (above): let them finish, then run set again. None was ended; this run changed nothing"; return 1; }; fi
  wg_mark || { echo "WG STOP no token or marker could be made; this run changed nothing"; return 1; }
  tok=$WG_TOK; mark=$WG_MARK; wg_hist "SETTING token=$tok${old:+ settles=$old}" || echo "  RECORD $WG_DIR/history could not be written; the guard is set all the same"
  echo "WG SETTING token=$tok: if this output ends before a WG RESULT, WG STOP, WG HELD or WG UNKNOWN line, the role MAY be suspended: run state"
  out=$(wg_write "$WG_NOLOGIN" "$mark" $was "$W_COMMENT" "$(wg_names "$want")") || true
  if ! grep -qx 'committed|ok' <<< "$out"; then
    printf '%s\n' "$out" | grep -iE 'error|fatal' | head -n 3 | sed 's/^/  /'
    wg_db > /dev/null || { echo "WG UNKNOWN the change was sent, its result is not known and the state cannot be read: run state; do not go on"; return 4; }
    [ "$W_TOKEN" = "$tok" ] || [ -z "$old" ] || { echo "WG UNKNOWN the earlier change is NOT settled (the role now reads $W_ROLE): it still runs, or has just arrived, or the database did not answer. Everything stays stopped; run state, then the same set again; owner"; return 4; }
    [ "$W_TOKEN" = "$tok" ] || { wg_refused "$out" && { echo "WG STOP the database refused the change (above); the role is $W_ROLE, as before"; return 1; }
      echo "WG UNKNOWN the connection ended without an answer. The role does not carry the change now, but it may still arrive and suspend it, and no later look rules that out: run the same set again, until WG RESULT SET; do not go on"; return 4; }
  fi
  [ -z "$old" ] || echo "WG SETTLED the change with the token $old has ended or is shut out: the role is suspended under a new token, and it cannot arrive any more. What was accepted before does not count"
  wg_finish_set "$want"
}
wg_state() { # read-only
  local go=no why= clr="NOT PERMITTED" dang=0 unres=
  wg_db || { echo "WG UNKNOWN the state cannot be read (above). Until it can, treat the role as suspended and the release as stopped"; return 4; }
  wg_serving; wg_facts
  if [ "$W_ROLE" = SUSPENDED ] && [ -z "$W_BAD" ]; then
    if [ "$S_RUN" = yes ] && [[ $W_LEDGER =~ ^[0-9]+$ && $S_HEAD =~ ^[0-9]+$ ]] && [ "$W_LEDGER" -ge "$S_HEAD" ]; then go=yes; else why="the ledger and the running release are not a pair this release passes through"; fi
  else why="the guard is not complete"; fi
  if [ "$W_ROLE" = SUSPENDED ] || [ "$W_ROLE" = HELD ]; then
    case $W_LEDGER/$S_HEAD/$S_RUN/$S_KIND in
      118/118/yes/old) clr="permitted: clear aborted $W_TOKEN";;
      "$WG_HEAD/$WG_HEAD/yes/own") clr="permitted ONLY after acceptance (rows 10 to 15) since $W_SINCE: evidence <SIT> $S_ID $S_INV $W_TOKEN $W_SINCE, then clear accepted $W_TOKEN $S_ID $S_INV <EVIDENCE>";;
      */118/*/old) clr="NOT PERMITTED: the database is at $W_LEDGER and 7d92042f is the release: the guard stays (RECOVERY-DR5.md)";;
      */pred) clr="NOT PERMITTED: the predecessor serves; this script clears only for its own release";;
      *) clr="NOT PERMITTED: the ledger, the release link and the running service do not agree";; esac
    [ -z "$W_BAD" ] || clr="NOT PERMITTED: PROBLEM above"
  elif [ "$W_ROLE" = PREDECESSOR ]; then clr="NOT PERMITTED: the role is suspended by the predecessor $WG_PRED: takeover $W_TOKEN $WG_PRED $WG_REL <DECISION> adopts it"
  elif [ "$W_ROLE" = OPEN ]; then clr="nothing to clear"; fi
  case $W_ROLE in SUSPENDED|HELD|PREDECESSOR) if wg_open; then unres=1; go=no; why="an earlier change is not settled"; clr="NOT PERMITTED: an earlier change is not settled"; fi;; esac
  echo "WG release rows 5a to 8 may go on: $go${why:+ ($why)}"; echo "WG clear: $clr"
  if [ "$W_LOGIN" = true ] && [ "$W_LEDGER/$S_HEAD" != 118/118 ] && [ "$S_HEAD" != "$W_LEDGER" ]; then dang=1; echo "WG DANGER the database is at $W_LEDGER, the release $S_ID (migration head $S_HEAD) and $WG_ROLE can log in (state $W_ROLE): D-R5 has no mechanical guard; run set $W_LEDGER"; fi
  if [ "$W_ROLE" = OPEN ] && [ "$W_LEDGER" != 118 ] && wg_cut; then dang=1; echo "WG DANGER the last clear or lift was cut after its change, so nobody confirmed that the accepted release was still serving: run set $W_LEDGER now, then rows 10 to 15 again"; fi
  if [ "$W_ROLE" = EXCEPTION ]; then echo "WG EXCEPTION decision=$W_XDEC: the owner lifted the guard until $W_UNTIL$([ "$(date -u +%FT%TZ)" \< "$W_UNTIL" ] || echo ': OVERDUE'). Nothing sets it again by itself: set $W_LEDGER"; fi
  [ -z "$unres" ] || echo "WG UNRESOLVED $WG_OWHY. The role reads $W_ROLE now; that proves nothing, also when it is read again. Count the writers as possibly open. Only set $([ "$W_LEDGER" = 118 ] && echo '118 <HOLD_ID>' || echo "$W_LEDGER") with WG RESULT SET settles it"
  echo "WG STATE ${unres:+UNRESOLVED role=}$W_ROLE ledger=$W_LEDGER release-head=$S_HEAD running=$S_RUN${W_TOKEN:+ token=$W_TOKEN}"
  [ -z "$unres" ] || return 4
  case $W_ROLE in HELD|PREDECESSOR) return 3;; INCONSISTENT|EXCEPTION) return 4;; esac
  [ $dang = 0 ] || return 4
  [ -z "$W_BAD" ] || return 4
}
wg_host_accept() { # ACTIVE-SINCE BUILD_ID: what the host can see of rows 10, 12, 13 and 15 by itself, now; prints one line for each; 1 = at least one is not shown
  local since=$1 bid=$2 bad=0 jb=0 j l p r i e
  l=; p=; r=$(cat "$WG_ROOT/events.log") && l=$(grep -n '"op":"status-pass"' <<< "$r" | tail -n 1 | cut -d: -f1) && [[ $l =~ ^[0-9]+$ ]] && p=$(tail -n "+$l" <<< "$r") || p=   # captured first: with pipefail a grep -q that ends early would turn a match into "nothing follows"
  if [ -z "$p" ]; then echo "  NOT SHOWN row 10: events.log cannot be read"; bad=1
  elif grep -qE '"op":"(adopt|promote|rollback|rollback-start)"' <<< "$p"; then echo "  NOT SHOWN row 10: events.log records an activation or a rollback after the last status pass"; bad=1
  else e=$(head -n 1 <<< "$p" | sed -n 's/^{"ts":"\(20[0-9T:-]*\)\(\.[0-9]*\)\{0,1\}Z".*/\1Z/p')
    if [ "$(head -n 1 <<< "$p" | grep -cF "\"op\":\"status-pass\",\"id\":\"$S_ID\",\"invocationId\":\"$S_INV\"")" != 1 ]; then echo "  NOT SHOWN row 10: the last status pass is another release's or another start's"; bad=1
    elif [ -z "$e" ] || ! [[ $e > $W_SINCE ]]; then echo "  NOT SHOWN row 10: the last status pass (${e:-no time}) is not from after this suspension ($W_SINCE)"; bad=1
    else echo "  host: row 10: the last status pass is this release's in this start and from after this suspension, and no activation or rollback follows it"; fi; fi
  wg_journal "$since" || { echo "  NOT SHOWN row 15: $WG_JWHY"; bad=1; jb=1; }
  l=$(wg_sc EnvironmentFiles | sed -n '1s/ (ignore_errors=.*$//p'); p=0; [ ! -r "$l" ] || { p=$(sed -n 's/^PORT=//p' "$l" | tail -n 1 | tr -d '"\r'); p=${p:-3100}; }; [[ $p =~ ^[0-9]{2,5}$ ]] || p=0
  [ "$p" != 0 ] || { echo "  NOT SHOWN rows 12 and 13: the port of the service cannot be read from its environment file"; bad=1; }
  for i in 1 2 3 4; do r=$(wg_http "$p" /api/health) || r=; [ "${r##*$'\n'}" = 200 ] && grep -q '"status":"ok"' <<< "$r" && grep -q '"database":"ok"' <<< "$r" || { echo "  NOT SHOWN row 12: health request $i of 4 on the host did not answer 200 with status and database ok"; bad=1; break; }; done
  [ $bad = 1 ] || echo "  host: row 12: health is ok now, 4 of 4 requests"
  r=$(wg_http "$p" "/_next/static/$bid/_buildManifest.js") || r=; j=$(wg_http "$p" "/_next/static/${WG_OLD#*-}/_buildManifest.js") || j=
  if [ "${r##*$'\n'}/${j##*$'\n'}" = 200/404 ]; then echo "  host: row 13: the service answers with build $bid, and not with the old build"
  else echo "  NOT SHOWN row 13: the build manifests answer ${r##*$'\n'} for $bid and ${j##*$'\n'} for the old build, not 200 and 404"; bad=1; fi
  # The requests above can take a minute and a half, and they are themselves work for the service: the journal is read again after the last of them (r10, R9-03).
  if [ $jb = 0 ]; then if wg_journal "$since"; then echo "  host: rows 12 and 15: no journal entry at priority err or worse since $since, read before and after these requests; no automatic restart"
    else echo "  NOT SHOWN row 15: $WG_JWHY (seen only after the requests)"; bad=1; fi; fi
  return $bad
}
wg_clear() { # aborted TOKEN | accepted TOKEN NEW_ID INV EVIDENCE
  local form=${1:-} tok=${2:-} id=${3:-} inv=${4:-} ev=${5:-} want kind out ts first now act set_s mark since= rc=0
  [[ $form =~ ^(aborted|accepted)$ && $tok =~ ^[0-9a-f]{32}$ ]] || { echo "WG STOP usage: clear aborted <TOKEN> | clear accepted <TOKEN> <NEW_ID> <INV> <EVIDENCE>; this run changed nothing"; return 1; }
  wg_lock || return 1
  wg_busy "$([ "$form" = accepted ] && echo need || echo if-there)" || return 1
  wg_db || { echo "WG STOP the guard stays as it is"; return 1; }
  wg_serving; wg_facts
  [ "$W_ROLE" != OPEN ] || { echo "WG STOP the role can log in and carries no marker: there is nothing to clear (already cleared, or never set); this run changed nothing"; return 1; }
  [ "$W_ROLE" = SUSPENDED ] || [ "$W_ROLE" = HELD ] || { echo "WG STOP the role is $W_ROLE: this procedure did not make this state and does not enable the role; owner; this run changed nothing"; return 1; }
  [ "$W_TOKEN" = "$tok" ] || { echo "WG STOP the marker's token is not the one given: this suspension is not the one you mean; this run changed nothing"; return 1; }
  ! wg_open || { echo "WG STOP $WG_OWHY: run set $([ "$W_LEDGER" = 118 ] && echo '118 <HOLD_ID>' || echo "$W_LEDGER") first, which settles it; this run changed nothing"; return 1; }
  [ -z "$W_BAD" ] || { echo "WG STOP PROBLEM above; the guard stays"; return 1; }
  [ "$(wg_v migrator)" = 0 ] || { echo "WG STOP afldb_owner has a session in the database (a migration may be running); the guard stays"; return 1; }
  if [ "$form" = aborted ]; then want=118; kind=old
    [ "$W_LEDGER/$S_HEAD/$S_RUN" = 118/118/yes ] || { echo "WG STOP 'aborted' needs ledger 118 with 7d92042f running; here it is ledger $W_LEDGER, release head $S_HEAD, running $S_RUN. The guard stays$([ "$W_LEDGER/$S_HEAD" != 119/118 ] || echo ' (RECOVERY-DR5.md)')"; return 1; }
  else want=$WG_HEAD; kind=own
    [ "$W_LEDGER/$S_HEAD/$S_RUN/$S_KIND" = "$want/$want/yes/own" ] || { echo "WG STOP 'accepted' needs ledger $want with CAND running; here it is ledger $W_LEDGER, release head $S_HEAD ($S_KIND), running $S_RUN. The guard stays$([ "$S_HEAD" != 118 ] || [ "$W_LEDGER" = 118 ] || echo ' (RECOVERY-DR5.md)')"; return 1; }
    [ "$id" = "$S_ID" ] && [ "$inv" = "$S_INV" ] || { echo "WG STOP the release or invocation given is not the running one ($S_ID, $S_INV): the service was restarted, or the evidence is another release's; the guard stays"; return 1; }
    [[ $ev =~ ^wgev2:([A-Za-z0-9_-]+):([0-9a-f]{32}):([0-9a-f]{32}):([0-9]{10}):([0-9]{10}):[0-9a-f]{64}$ ]] || { echo "WG STOP the acceptance evidence is missing or malformed (r1-writer-guard.sh evidence prints it); the guard stays"; return 1; }
    first=${BASH_REMATCH[4]}; ts=${BASH_REMATCH[5]}; now=$(date +%s)
    [ "${BASH_REMATCH[1]}" = "$S_ID" ] && [ "${BASH_REMATCH[2]}" = "$S_INV" ] || { echo "WG STOP the evidence names another release or restart; the guard stays"; return 1; }
    [ "${BASH_REMATCH[3]}" = "$W_TOKEN" ] || { echo "WG STOP the evidence was made for another suspension than the present one: rows 10 to 15 again; the guard stays"; return 1; }
    since=$(wg_sc ActiveEnterTimestamp); [[ $since =~ ^[A-Z][a-z]{2}\ 20[0-9]{2}-[0-9]{2}-[0-9]{2}\ [0-9:]{8}\ [A-Z0-9+-]+$ ]] && act=$(date -d "$since" +%s 2> /dev/null) && set_s=$(date -d "$W_SINCE" +%s) || { echo "WG STOP the start time of the service is unreadable; the guard stays"; return 1; }
    [ "$ts" -le $((now + 60)) ] && [ $((now - ts)) -le "$WG_EVMAX" ] && [ "$ts" -gt "$act" ] || { echo "WG STOP the evidence is stale (older than $((WG_EVMAX / 60)) minutes, from before the restart, or from the future): collect it again; the guard stays"; return 1; }
    [ "$first" -gt "$set_s" ] && [ "$first" -ge "$act" ] && [ "$first" -le "$ts" ] || { echo "WG STOP the acceptance began before this suspension ($W_SINCE) or before the service started: it does not count for it; rows 10 to 15 again; the guard stays"; return 1; }
    [ $((now - set_s)) -ge "$WG_ACTMIN" ] || { echo "WG STOP this suspension is $(( (now - set_s) / 60 )) minutes old; the observation of row 12 alone takes $((WG_ACTMIN / 60)); the guard stays"; return 1; }
    [ $((now - act)) -ge "$WG_ACTMIN" ] || { echo "WG STOP the service has run for $(( (now - act) / 60 )) minutes; the observation of row 12 alone takes $((WG_ACTMIN / 60)), so it cannot have passed for this start; the guard stays"; return 1; }   # review F-001
    [ -r "$WG_ROOT/events.log" ] && [ "$(grep '"op":"status-pass"' "$WG_ROOT/events.log" | tail -n 1 | grep -cF "\"op\":\"status-pass\",\"id\":\"$S_ID\",\"invocationId\":\"$S_INV\"")" = 1 ] \
      || { echo "WG STOP the host's own record (events.log) does not end with a status pass of $S_ID in this invocation: row 10 did not pass here; the guard stays"; return 1; }
    wg_host_accept "$since" "${S_ID#"$WG_REL-"}" || { echo "WG STOP the host does not show a healthy, accepted release now (NOT SHOWN above), whatever the transcripts say: a check that passed earlier has failed since, or cannot be read; the guard stays; owner"; return 1; }
    echo "  owner's statement, which the host cannot check: row 11 (raw head), the four ticks of row 12, the public answers of row 13, row 14 (browser). Evidence $((now - ts)) s old, for the running release and invocation; guard set $(( (now - set_s) / 60 )) min ago"
  fi
  mark=$W_COMMENT
  # The last look, directly before the change: everything that was judged above, read again. From here to the end a closed terminal does not stop this run.
  trap '' HUP INT TERM PIPE
  wg_hist "CLEARING token=$tok form=$form release=$S_ID invocation=$S_INV" || { echo "WG STOP $WG_DIR/history cannot be written; the guard stays"; return 1; }
  local attrs=$W_ATTRS sid=$S_ID sinv=$S_INV shead=$S_HEAD
  if [ "$form" = accepted ]; then out=$(wg_host_accept "$since" "${S_ID#"$WG_REL-"}") || { grep 'NOT SHOWN' <<< "$out"; wg_ended UNSENT "$tok" clear; echo "WG STOP the last look no longer shows an accepted release; the guard stays"; return 1; }; fi
  # The requests above can take a minute, so the release, its start, the role and the ledger are read after them: nothing but the write follows.
  wg_db > /dev/null || { wg_ended UNSENT "$tok" clear; echo "WG STOP the last look could not read the database; the guard stays"; return 1; }
  wg_serving
  [ "$W_COMMENT" = "$mark" ] && [ "$W_LOGIN" = false ] && [ -z "$W_BAD" ] && [ "$(wg_v migrator)" = 0 ] && [ "$W_LEDGER/$S_ID/$S_INV/$S_RUN/$S_KIND/$S_HEAD" = "$want/$sid/$sinv/yes/$kind/$shead" ] \
    || { wg_ended UNSENT "$tok" clear; echo "WG STOP the last look differs from the first (ledger $W_LEDGER, release $S_ID, start $S_INV, running $S_RUN, migration head $S_HEAD): the guard stays"; return 1; }
  [ "$form" = aborted ] || wg_journal "$since" || { wg_ended UNSENT "$tok" clear; echo "WG STOP the last look no longer shows an accepted release: $WG_JWHY; the guard stays"; return 1; }   # the last read before the write
  echo "  the last look agrees with the first"
  echo "WG CLEARING token=$tok: if this output ends before a WG RESULT, WG STOP, WG HELD or WG UNKNOWN line, run state"
  out=$(wg_write "ALTER ROLE $WG_ROLE LOGIN; COMMENT ON ROLE $WG_ROLE IS NULL;" - false "$mark" "$(wg_names "$want")") || true
  if ! grep -qx 'committed|ok' <<< "$out"; then printf '%s\n' "$out" | grep -iE 'error|fatal' | head -n 3 | sed 's/^/  /'; fi
  wg_after OPEN "$want" "$sid" "$sinv" "$shead" "$kind" "$since" || rc=$?   # since is empty for aborted
  [ $rc != 2 ] || { echo "WG UNKNOWN the change was sent and the state cannot be read: run state until it answers; if it says OPEN: set $want at once; if it says UNRESOLVED: only set $want settles it"; return 4; }
  [ "$W_ROLE" != SUSPENDED ] && [ "$W_ROLE" != HELD ] || { wg_refused "$out" && { wg_ended REFUSED "$tok" clear; echo "WG STOP the database refused the change (above): the guard is still set"; return 1; }
    echo "WG UNKNOWN the connection ended without an answer. The guard is still set now, but the change may still arrive, and no later look at the role rules that out: run set $want, until WG RESULT SET; nothing else settles it"; return 4; }
  [ "$W_ROLE" = OPEN ] && [ "$W_ATTRS" = "$attrs" ] || { echo "WG UNKNOWN the role reads back as $W_ROLE, not as it was before the guard: owner; run state"; return 4; }
  [ $rc = 0 ] || { wg_resuspend "$([ -n "$WG_JWHY" ] && echo "the accepted release shows an error directly after the change: $WG_JWHY" || echo "the ledger or the running release changed while the role was being enabled (now ledger $W_LEDGER, $S_ID, migration head $S_HEAD, start ${S_INV:-?}, running $S_RUN)")"; return; }
  wg_hist "CLEARED token=$tok form=$form release=$sid invocation=$sinv" || echo "  RECORD $WG_DIR/history could not be written: state will say that this clear is unconfirmed"
  wg_facts
  echo "WG RESULT CLEARED ($form) ledger=$want release=$S_ID: $WG_ROLE can log in again, as before the guard. Next: r1-m119-migrate.sh writer open, then the reconciliation checklist (RUNBOOK section 4d)"
}
wg_takeover() { # TOKEN PREDECESSOR SUCCESSOR DECISION: this packet's release adopts the predecessor's suspension: only the marker changes; the role is never enabled, not even inside the transaction
  local tok=${1:-} dec=${4:-} mark old now out how sid= sinv= shead=
  [ -n "$WG_PRED" ] || { echo "WG STOP this packet names no predecessor, so it takes nothing over (RECOVERY-DR5.md, \"A later candidate\"); this run changed nothing"; return 1; }
  [[ $tok =~ ^[0-9a-f]{32}$ && $dec =~ ^[A-Za-z0-9-]{4,64}$ ]] || { echo "WG STOP usage: takeover <TOKEN> <PREDECESSOR> <SUCCESSOR> <DECISION>; this run changed nothing"; return 1; }
  [ "${2:-}/${3:-}" = "$WG_PRED/$WG_REL" ] || { echo "WG STOP this packet is reviewed for $WG_PRED -> $WG_REL, not for ${2:-?} -> ${3:-?}; this run changed nothing"; return 1; }
  wg_lock && wg_busy make || return 1
  wg_db || { echo "WG STOP the suspension stays as it is"; return 1; }
  wg_serving; wg_facts
  [ "$W_LOGIN/$W_TOKEN" != "false/$tok" ] || ! wg_open || { echo "WG STOP $WG_OWHY: it is settled first, with the script that began it (set); nothing is taken over; this run changed nothing"; return 1; }
  if [ "$W_KIND" = guard ] && [ "$W_TOKEN" = "$tok" ] && [ "${W_FROM##*,}" = "$WG_PRED" ]; then how=ALREADY
    [[ $W_COMMENT == *" decision=$dec" ]] || { echo "WG STOP it was taken over already, under another decision (${W_COMMENT##* decision=}); this run changed nothing"; return 1; }
  else
    [ "$W_ROLE" = PREDECESSOR ] || { echo "WG STOP the role is $W_ROLE with marker '$W_KIND': there is no intact suspension by $WG_PRED to adopt; it stays as it is; owner; this run changed nothing"; return 1; }
    [ "$W_TOKEN" = "$tok" ] || { echo "WG STOP the marker's token is not the one given: this suspension is not the one you mean; this run changed nothing"; return 1; }
    [ -z "$W_BAD" ] && [ "$W_SESS" = 0 ] || { echo "WG STOP PROBLEM above, or $W_SESS open session(s): the suspension is not complete; it stays as it is"; return 1; }
    [ "$(wg_v migrator)" = 0 ] || { echo "WG STOP afldb_owner has a session in the database (a migration may be running); nothing was changed"; return 1; }
    [ "$W_LEDGER" = 119 ] || { echo "WG STOP the ledger is not the 119 state the predecessor leaves (it reads $W_LEDGER); nothing was changed"; return 1; }
    [ "$S_KIND" = old ] || [ "$S_KIND" = pred ] && [ "$S_HEAD" != "?" ] || { echo "WG STOP the release $S_ID is neither 7d92042f nor a build of the predecessor (${S_WHY:-already the successor}): nothing was changed"; return 1; }
    [ "$S_RUN" = yes ] || { echo "WG STOP the service is not shown to run from $S_ID ($S_WHY): a takeover needs the release that really serves; there is none for an outage (RECOVERY-DR5.md, \"A later candidate\"); nothing was changed, and the role stays suspended"; return 1; }   # r10, R9-04
    sid=$S_ID; sinv=$S_INV; shead=$S_HEAD
    old=$W_COMMENT; now=$(date -u +%FT%TZ); mark=${old/release=$WG_PRED /release=$WG_REL }; mark=${mark%% from=*}
    mark="$mark from=${W_FROM:+$W_FROM,}$WG_PRED taken=$now decision=$dec"; wg_res; [[ $mark =~ $WG_MRE ]] || { echo "WG STOP the marker is malformed; nothing was changed"; return 1; }
    wg_hist "TAKING token=$tok from=$WG_PRED to=$WG_REL decision=$dec" || { echo "WG STOP $WG_DIR/history cannot be written; nothing was changed"; return 1; }
    echo "WG TAKING OVER token=$tok: if this output ends before a last line, run state; the role stays suspended either way"
    out=$(wg_write "COMMENT ON ROLE $WG_ROLE IS :'marker';" "$mark" false "$old" "$WG_N119") || true
    grep -qx 'committed|ok' <<< "$out" || printf '%s\n' "$out" | grep -iE 'error|fatal' | head -n 3 | sed 's/^/  /'
    wg_db > /dev/null || { echo "WG UNKNOWN the state cannot be read: run state. The role was suspended before and nothing here enables it"; return 4; }
    [ "$W_COMMENT" = "$mark" ] || { wg_refused "$out" && { echo "WG STOP the database refused the change (above): the suspension is the predecessor's, as before"; return 1; }
      echo "WG UNKNOWN the connection ended without an answer. The role is suspended either way: run the same takeover again, until it says ALREADY or DONE"; return 4; }
    how=DONE; wg_hist "TAKEN token=$tok by=$WG_REL"; wg_serving; wg_facts
    [ "$S_ID/$S_INV/$S_HEAD/$S_RUN" = "$sid/$sinv/$shead/yes" ] || { echo "WG HELD taken over and still suspended, but the running service changed meanwhile (now $S_ID, start ${S_INV:-?}, running $S_RUN); owner: state, before anything else"; return 3; }; fi
  [ "$W_ROLE" = SUSPENDED ] && [ -z "$W_BAD" ] || { echo "WG HELD taken over, but the suspension is not complete (above); owner"; return 3; }
  if [ $how = ALREADY ] && { [ "$S_RUN" != yes ] || [ "$S_HEAD" = "?" ]; }; then   # r11 (review R9-04): the suspension is one fact, a service that runs is another
    echo "WG HELD TAKEOVER ALREADY token=$tok from=$W_FROM to=$WG_REL since=$W_SINCE: taken over by an earlier run and still suspended, but the service is NOT shown to run from $S_ID (${S_WHY:-unknown release}): this says nothing about a healthy release; owner: state, before anything else"; return 3; fi
  echo "WG SERVING the service runs from $S_ID"
  echo "WG RESULT TAKEOVER $how token=$tok from=$W_FROM to=$WG_REL since=$W_SINCE: still suspended. A clear needs this release serving, accepted after $W_SINCE, and the owner's own command"
}
wg_unsure() { # LEDGER WHY: the last lines of a lift whose result is not known (r12, review R11-02)
  echo "  RECONCILE, in this order; until it is settled the writers count as POSSIBLY OPEN, and no stage, job, promotion or rollback starts:"
  echo "  1. run state. EXCEPTION: the lift arrived, and its end binds the owner: set $1 by then, or at once if it is not wanted"
  echo "  2. UNRESOLVED: run set $1. It waits for the lift's transaction to end and gives the suspension a new token, which shuts a later one out. Only WG RESULT SET settles it."
  echo "     That the role reads as suspended settles nothing, however often and however long it is read"
  echo "  3. no answer, any other state, or set ends otherwise: not settled, everything stays stopped; owner; begin again at 1"
  echo "  4. the decision file is used up either way: another lift needs a new decision. RECOVERY-DR5.md, \"An answer that was lost\""
  echo "WG UNKNOWN $2: follow the steps above; until WG RESULT SET nothing goes on"
}
wg_lift() { # TOKEN DECISION: the emergency lift (RECOVERY-DR5.md). NOT APPROVED: it needs a file that only the owner writes, for exactly this suspension, and uses it up
  local tok=${1:-} dec=${2:-} f re until now mark old out rc=0 sid sinv shead kind led end at
  [[ $tok =~ ^[0-9a-f]{32}$ && $dec =~ ^[A-Za-z0-9-]{4,64}$ ]] || { echo "WG STOP usage: lift <TOKEN> <DECISION>; this run changed nothing"; return 1; }
  wg_lock && wg_busy make || return 1
  wg_db || { echo "WG STOP the guard stays as it is"; return 1; }
  wg_serving; wg_facts
  [ "$W_ROLE" = SUSPENDED ] && [ -z "$W_BAD" ] && [ "$W_TOKEN" = "$tok" ] || { echo "WG STOP the role is $W_ROLE, or the token is another suspension's: nothing is lifted; the guard stays"; return 1; }
  ! wg_open || { echo "WG STOP $WG_OWHY: run set $W_LEDGER first, which settles it; nothing is lifted"; return 1; }
  [ "$W_LEDGER" = 119 ] || [ "$W_LEDGER" = "$WG_HEAD" ] || { echo "WG STOP the ledger is $W_LEDGER: at 118 the normal clear applies, any other state is not known; the guard stays"; return 1; }
  [ "$S_HEAD" != "?" ] && [ "$(wg_v migrator)" = 0 ] || { echo "WG STOP the serving release is not a known one, or afldb_owner has a session; the guard stays"; return 1; }
  [ "$S_RUN" = yes ] || { echo "WG STOP the service is not shown to run from $S_ID ($S_WHY): the decision names the release that serves, so none is shown to be the one it means. There is no lift for an outage (RECOVERY-DR5.md); the guard stays"; return 1; }   # r10, R9-05
  f=$WG_DIR/lift-$dec.txt
  afldb_root_file "$f" || { echo "WG STOP there is no decision file $f of root's own: without the owner's written decision nothing is lifted; the guard stays"; return 1; }
  re="^I LIFT release=$WG_REL token=$tok ledger=$W_LEDGER serving=$S_ID decision=$dec until=(20[0-9]{2}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}Z)\$"
  [ "$(grep -c '' "$f")" = 1 ] && [[ $(cat "$f") =~ $re ]] || { echo "WG STOP $f does not name exactly this release, suspension, ledger, serving release and decision in its one line; the guard stays"; return 1; }
  until=${BASH_REMATCH[1]}; end=$(date -d "$until" +%s 2> /dev/null) || end=0; at=$(stat -c %Y "$f") || at=0; now=$(date +%s)
  [ "$at" -le "$now" ] || { echo "WG STOP the decision file is dated in the future ($(date -u -d "@$at" +%FT%TZ)): it is not a decision of the last hour; the guard stays"; return 1; }
  [ $((now - at)) -le 3600 ] && [ "$end" -gt "$now" ] && [ $((end - now)) -le 604800 ] || { echo "WG STOP the decision is older than an hour, or its end is not within the next 7 days; the guard stays"; return 1; }
  old=$W_COMMENT; sid=$S_ID; sinv=$S_INV; shead=$S_HEAD; kind=$S_KIND; led=$W_LEDGER
  trap '' HUP INT TERM PIPE
  wg_hist "LIFTING token=$tok decision=$dec until=$until" && mv -T -- "$f" "$f.used-$(date -u +%Y%m%dT%H%M%SZ)" || { wg_ended UNSENT "$tok" lift; echo "WG STOP the decision could not be recorded and used up; the guard stays"; return 1; }
  mark="afldb.writer_guard_exception.v1 release=$WG_REL decision=$dec at=$(date -u +%FT%TZ) until=$until token=$tok"
  echo "WG LIFTING token=$tok decision=$dec: if this output ends before a last line, run state"
  out=$(wg_write "ALTER ROLE $WG_ROLE LOGIN; COMMENT ON ROLE $WG_ROLE IS :'marker';" "$mark" false "$old" "$(wg_v names)" "$until") || true   # the transaction itself refuses an expired decision
  grep -qx 'committed|ok' <<< "$out" || printf '%s\n' "$out" | grep -iE 'error|fatal' | head -n 3 | sed 's/^/  /'
  wg_after EXCEPTION "$led" "$sid" "$sinv" "$shead" "$kind" || rc=$?
  [ $rc != 2 ] || { wg_unsure "$led" "the change was sent and the state cannot be read"; return 4; }
  [ "$W_ROLE" != SUSPENDED ] && [ "$W_ROLE" != HELD ] || { wg_refused "$out" && { wg_ended REFUSED "$tok" lift; echo "WG STOP the database refused the lift (above): the role is still suspended. The decision file is used up"; return 1; }   # r12 (review R11-02): a refusal is only what the server itself said
    wg_unsure "$led" "the connection ended without an answer. The role reads as suspended now, but the lift may still arrive"; return 4; }
  [ "$W_ROLE" = EXCEPTION ] || { echo "WG UNKNOWN the role reads back as $W_ROLE: owner; run state"; return 4; }
  [ $rc = 0 ] || { wg_resuspend "the ledger or the running release changed while the guard was being lifted"; return; }
  [ "$(date +%s)" -lt "$end" ] || { wg_resuspend "the decision expired while the guard was being lifted"; return; }
  wg_hist "LIFTED token=$tok decision=$dec until=$until"; wg_facts
  echo "WG RESULT LIFTED decision=$dec until=$until: $WG_ROLE can log in and NOTHING stops a GAP-029 stage; D-R5 still forbids every one. Suspend again with set $W_LEDGER by $until, and before any rollback, promotion or new sitting; nothing does it by itself"
}
wg_ticks() { # FILE INV: ticks 0, 1, 2 and 3 once each and in order, all of this start, active, no restart, at least WG_TICKMIN seconds (the whole half hour of row 12) from the first to the last
  local a t i=0 first=0 last=0 n w; a=$(tr -d '\r' < "$1" | grep -E '^tick ') || return 1; ! grep -q 'NOT OK' "$1" || return 1
  while read -r t n w _; do
    [ "$t/$n" = "tick/$i" ] || return 1; [ -n "$w" ] && last=$(date -u -d "$w" +%s 2> /dev/null) || return 1
    [ "$i" != 0 ] || first=$last; i=$((i + 1)); done <<< "$a"
  [ "$i" = 4 ] && [ $((last - first)) -ge "$WG_TICKMIN" ] && [ "$(grep -F ' ActiveState=active ' <<< "$a" | grep -F ' NRestarts=0 ' | grep -cF " InvocationID=$2 ")" = 4 ]
}
wg_evidence() { # SIT NEW_ID INV TOKEN SINCE: workstation, Git Bash; reads the transcripts the rows saved; contacts nothing
  local sit=${1:-} id=${2:-} inv=${3:-} tok=${4:-} since=${5:-} f now bid list= n t5=0 s=
  [[ $id =~ ^$WG_REL-([A-Za-z0-9_-]{1,64})$ && $inv =~ ^[0-9a-f]{32}$ && $tok =~ ^[0-9a-f]{32}$ && $since =~ ^20[0-9]{2}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}Z$ ]] && s=$(date -u -d "$since" +%s 2> /dev/null) && [ -d "$sit" ] || { echo "WG STOP usage: evidence <SIT directory> <NEW_ID> <INV> <TOKEN> <SINCE> (the last two as state prints them)"; return 1; }
  bid=${id#"$WG_REL-"}; now=$(date +%s)
  ev_need() { # FILE LAST-RESULT-PATTERN ALL-RESULTS-PATTERN [MUST-CONTAIN...]
    local name=$1 re=$2 any=$3; f=$sit/$1; shift 3
    [ -f "$f" ] && [ ! -L "$f" ] || { echo "WG STOP $f is missing: that row was not run, or its output was not saved; there is no acceptance"; return 1; }
    [ $((now - $(stat -c %Y "$f"))) -le 14400 ] || { echo "WG STOP $f is more than 4 hours old: not this sitting's"; return 1; }
    [ "$(stat -c %Y "$f")" -ge "$(stat -c %Y "$sit/acc-p5.txt")" ] || { echo "WG STOP $f is older than acc-p5.txt: it was saved before the last acceptance run, so perhaps before a restart; repeat that row"; return 1; }   # review F-002
    n=$(tr -d '\r' < "$f" | grep -cE "$any") || true
    [ "$(tr -d '\r' < "$f" | grep -E "$any" | tail -n 1 | grep -cE "$re")" = 1 ] || { echo "WG STOP the last result line in $f is not a pass"; return 1; }
    [ "$n" = 1 ] || { echo "WG STOP $f holds $n result lines, so it contradicts itself or is more than one run: repeat that row and save that one run"; return 1; }
    n=$(grep -oE '^== R1 (P5|P6|S9|rawhead check) 20[0-9]{2}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}Z' "$f" | grep -oE '20[0-9T:Z-]+$') || n=   # the time the run itself printed: a copy has a new file time
    case $name in acc-browser.txt|acc-journal.txt) ;; *)
      [ "$(grep -c . <<< "$n")" = 1 ] && n=$(date -u -d "$n" +%s 2> /dev/null) || { echo "WG STOP $f does not show one start time of its row"; return 1; }
      [ $((now - n)) -le 14400 ] && [ "$n" -le $((now + 60)) ] || { echo "WG STOP the run in $f started more than 4 hours ago or in the future: not this sitting's"; return 1; }
      [ "$n" -gt "$s" ] || { echo "WG STOP the run in $f started before this suspension ($since): repeat rows 10 to 15"; return 1; }
      [ "$name" != acc-p5.txt ] || t5=$n; [ "$n" -ge "$t5" ] || { echo "WG STOP the run in $f started before the last acceptance run (row 10): repeat that row"; return 1; };; esac
    while [ $# -gt 0 ]; do grep -qF -- "$1" "$f" || { echo "WG STOP $f does not name $1: another release's or restart's transcript"; return 1; }; shift; done
    list="$list$(sha256sum < "$f" | cut -c1-64) ${f##*/}"$'\n'; echo "  PASS ${f#"$sit/"}"; }
  ev_need acc-p5.txt '^P5 RESULT ACCEPT PASS \(1-5\)$' '^P5 RESULT |^STOP' "$id" "$inv" \
    && ev_need acc-rawhead.txt '^RAWHEAD RESULT check PASS$' '^RAWHEAD RESULT |^STOP' "RAWHEAD SERVING-BEFORE release=$id invocation=$inv" "RAWHEAD SERVING-AFTER release=$id invocation=$inv" \
    && ev_need acc-p6.txt '^P6 RESULT OBSERVATION PASS \(4 ticks\)$' '^P6 RESULT |^STOP' "$id" "$inv" \
    && { wg_ticks "$sit/acc-p6.txt" "$inv" || { echo "WG STOP $sit/acc-p6.txt does not show four good ticks of this start of the service over half an hour"; false; }; } \
    && ev_need s9-promote/s9.txt '^S9 RESULT PASS$' '^S9 RESULT |^STOP' "serving $bid " \
    && ev_need acc-browser.txt '^VERDICT PASS ([0-9]+)/\1 ' '^VERDICT |^STOP' "origin=https://beta.afldb.com mode=live" \
    && ev_need acc-journal.txt '^JOURNAL PASS rc=0 entries=0$' '^JOURNAL (PASS|FAIL)|^STOP' || return 1
  n=$(printf %s "$list" | sha256sum | cut -c1-64)
  echo "WG EVIDENCE wgev2:$id:$inv:$tok:$t5:$now:$n"
  echo "WG RESULT EVIDENCE: the six transcripts pass; use it within $((WG_EVMAX / 60)) minutes. It says what the owner's transcripts say; it is no proof against somebody who writes them"
}
main() {
set -uo pipefail; export LC_ALL=C; umask 077
local mode=${1:-}; [ $# = 0 ] || shift
echo "== R1 WRITER GUARD ${mode:-?} $(date -u +%FT%TZ)"
if [ "$mode" = evidence ]; then wg_evidence "$@"; exit $?; fi
[ "$(hostname)" = afldb-prod ] && [ "$(id -u)" = 0 ] || { echo "WG STOP not afldb-prod as root: refused; nothing was read or changed"; exit 2; }
case $mode in
  set) { [ $# = 2 ] && [ "$1" = 118 ]; } || { [ $# = 1 ] && { [ "$1" = 119 ] || [ "$1" = "$WG_HEAD" ]; }; } || { echo "WG STOP usage: set 118 <HOLD_ID> | set 119"; exit 2; }; wg_set "$@";;
  state) wg_state;;
  clear) wg_clear "$@";;
  takeover) [ $# = 4 ] || { echo "WG STOP usage: takeover <TOKEN> <PREDECESSOR> <SUCCESSOR> <DECISION>"; exit 2; }; wg_takeover "$@";;
  lift) [ $# = 2 ] || { echo "WG STOP usage: lift <TOKEN> <DECISION>"; exit 2; }; wg_lift "$@";;
  *) echo "WG STOP usage: set 118 <HOLD_ID> | set 119 | state | clear aborted <TOKEN> | clear accepted <TOKEN> <NEW_ID> <INV> <EVIDENCE> | evidence <SIT> <NEW_ID> <INV> <TOKEN> <SINCE> | takeover <TOKEN> <PREDECESSOR> <SUCCESSOR> <DECISION> | lift <TOKEN> <DECISION>"; exit 2;;
esac
exit $?
}
if [ "${R1_LIB_ONLY:-0}" = 1 ]; then return 0 2>/dev/null || exit 0; fi
main "$@" < /dev/null
