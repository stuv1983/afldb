#!/usr/bin/env bash
# r1-writer-guard.sh (C8 r7, C8 r8: clear reads the host itself; 30 Dec 2026; the owner approved BUILDING AND REHEARSING it on 30 December 2026, review finding A11; its use on production is NOT approved; NOT RUN there)
# The writer guard (D-R5): while the database and the serving release may be at different migrations, the database role afldb_import cannot log in. Every GAP-029
# production stage writes with that role, from whatever checkout, revision or shell it is started. So do the nightly imports, the promotion of e-mail submissions and
# most admin edits: they are refused too while the guard is set. Public pages, sign-in, telemetry and backups use other roles.
#
#   set 118 <HOLD_ID>   root; RUNBOOK row 5g, before row 5a: suspend, at ledger 118 with 7d92042f serving, inside the active access hold
#   set 119             root; suspend (again) at ledger 119: before a rollback after a clear, or in a later sitting that starts at 119
#   state               root; READ-ONLY; what the role, the ledger and the serving release are, whether the release may go on, whether a clear is permitted
#   clear aborted <TOKEN>                              root; nothing was migrated: ledger 118 and 7d92042f serving
#   clear accepted <TOKEN> <NEW_ID> <INV> <EVIDENCE>   root; ledger 119, CAND serving and accepted (rows 10 to 15). The host reads for itself: the start of the service,
#                      its status pass and that nothing was activated after it, its journal since that start, its health and which build it serves. It cannot know the
#                      raw-head check, the ticks, the public checks and the browser: those are the owner's statement, through <EVIDENCE>
#   evidence <SIT> <NEW_ID> <INV>                      workstation; reads the saved transcripts of rows 10 to 15 and prints <EVIDENCE>
#
# What it writes: one transaction that sets the role NOLOGIN and stores a marker as the role's comment (release, token, time, digest of the role's other attributes);
# clear is one transaction that sets LOGIN and removes that marker. So an interrupted run leaves either the whole change or none of it, and `state` tells which. Both
# survive a lost session and a reboot. Nothing here ends a database session, changes another role, or lifts the guard after a time.
# It does NOT stop: a superuser, or somebody who starts a tool with the connection of afldb_owner. (Eight of the nine GAP-029 tools refuse any role but afldb_import;
# apply-gap029-match-events-production.ts of this candidate does not check it, so nobody runs it while the guard is set: RECOVERY-DR5.md, "The label tool".)
# There is no mode that lifts the guard while the release and the ledger differ: see RECOVERY-DR5.md, "Emergency lift".
# Last line: WG RESULT ... (exit 0) | WG STOP ... (1: this run changed nothing) | WG HELD ... (3: suspended, but the release may not go on)
#            | WG UNKNOWN ... (4: also `state` when the role is inconsistent, lifted by hand, or open while the releases differ; run state; until it answers, treat the role as suspended and the release as stopped)
# Test seam: R1_LIB_ONLY=1 when sourced; every constant below is assigned here, so nothing in the environment changes a real run.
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

WG_DB=afldb_prod; WG_SYSID=7674454702926115004; WG_OID=66668; WG_PORT=5432; WG_CLUSTER=16/main   # as CAND's own profile.production.env names production
WG_ROLE=afldb_import; WG_REL=3439bb3f3c5e; WG_OLD=7d92042fd110-XWruOm_9nLCSMY8nGPqYU
WG_L118=118_fixtures_unconfirmed_participants.sql; WG_N118=e3ffb49ed6c57416d7d8773be318c0087edd4a0777a9efccf865e700363d8a0b
WG_L119=119_draftguru_gate_app_read.sql; WG_N119=e8692e64e5224fef1d191fd6a4551b303f0387cbf05627f53fd1cd72816003cf
WG_S119=506dc73e61362ec575c3deff3c77d8c23438295a89bdec8d52fa9cb5820c939a
WG_ROOT=/home/arm/afldb-releases; WG_UNIT=afldb; WG_PROC=/proc; WG_DIR=/root/afldb-r1-guard; WG_EVMAX=3600; WG_ACTMIN=1800; WG_TICKMIN=1740
WG_MRE="^afldb\.writer_guard\.v1 release=$WG_REL token=([0-9a-f]{32}) set=(20[0-9]{2}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}Z) was=login attrs=([0-9a-f]{64})\$"
WG_XRE="^afldb\.writer_guard_exception\.v1 release=$WG_REL decision=([A-Za-z0-9_-]{1,64}) at=20[0-9]{2}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}Z\$"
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
  W_TOKEN=; W_SET=; W_MATTRS=; W_KIND=none
  if [[ $W_COMMENT =~ $WG_MRE ]]; then W_KIND=guard; W_TOKEN=${BASH_REMATCH[1]}; W_SET=${BASH_REMATCH[2]}; W_MATTRS=${BASH_REMATCH[3]}
  elif [[ $W_COMMENT =~ $WG_XRE ]]; then W_KIND=exception
  elif [ -n "$W_COMMENT" ]; then W_KIND=foreign; fi
  W_BAD=
  [ -z "$W_MEMBERS" ] || W_BAD="$W_BAD role(s) that are members of $WG_ROLE, so can act as it: $W_MEMBERS;"
  [ "$W_PREP" = 0 ] || W_BAD="$W_BAD $W_PREP prepared transaction(s) of $WG_ROLE;"
  [ "$W_OTHER" = afldb_owner ] || W_BAD="$W_BAD login roles that can write public.matches besides $WG_ROLE: '${W_OTHER:-none}', expected afldb_owner alone;"
  case $W_LOGIN/$W_KIND in
    true/none) W_ROLE=OPEN;; true/exception) W_ROLE=EXCEPTION;;
    false/guard) if [ "$W_ATTRS" = "$W_MATTRS" ]; then [ "$W_SESS" = 0 ] && W_ROLE=SUSPENDED || W_ROLE=HELD; else W_ROLE=INCONSISTENT; W_BAD="$W_BAD the role's other attributes changed since the guard was set;"; fi;;
    true/guard) W_ROLE=INCONSISTENT; W_BAD="$W_BAD the marker says suspended, but the role can log in: somebody lifted it by hand;";;
    false/none) W_ROLE=INCONSISTENT; W_BAD="$W_BAD the role cannot log in and carries no marker: this procedure did not disable it;";;
    *) W_ROLE=INCONSISTENT; W_BAD="$W_BAD the role carries a comment that is not this procedure's;";; esac
  return 0
}
wg_serving() { # reads the serving release; sets S_ID, S_HEAD (118, 119 or ?), S_RUN (yes|no), S_INV, S_WHY
  local l d m c a n h
  S_ID=?; S_HEAD=?; S_RUN=no; S_INV=; S_WHY=
  l=$(readlink "$WG_ROOT/current" 2> /dev/null) || { S_WHY="the link current is unreadable"; return 0; }
  [[ $l =~ ^releases/([A-Za-z0-9_-]{1,96})$ ]] || { S_WHY="the link current has an unexpected form"; return 0; }
  S_ID=${BASH_REMATCH[1]}; d=$WG_ROOT/releases/$S_ID
  [ -d "$d" ] || { S_WHY="the release directory of $S_ID is missing"; return 0; }
  h=$(grep -E '^  "migrationHead": ' "$d/release.json" 2> /dev/null | sed -E 's/^  "migrationHead": "?([^",]*)"?,?$/\1/') || h=
  if [ "$S_ID" = "$WG_OLD" ]; then case $h in ''|null|"$WG_L118") S_HEAD=118;; *) S_WHY="release.json of $S_ID names another migration head";; esac   # 7d92042f was built before the field existed
  elif [[ $S_ID =~ ^$WG_REL-[A-Za-z0-9_-]{1,64}$ ]]; then if [ "$h" = "$WG_L119" ]; then S_HEAD=119; else S_WHY="release.json of $S_ID does not record migration head 119"; fi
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
  echo "  role $WG_ROLE: login $W_LOGIN, marker $W_KIND${W_TOKEN:+ token=$W_TOKEN set=$W_SET}, sessions $W_SESS"
  echo "  its other attributes now: $(wg_v attrlist) (digest $(cut -c1-12 <<< "$W_ATTRS"))"
  grep '^session|' <<< "$W_ALL" | sed 's/^session|/    session /' || true
  echo "  databases of this cluster the role may connect to (the guard acts on all of them): $(wg_v databases)"
  [ -z "$W_BAD" ] || echo "  PROBLEM:$W_BAD"
}
wg_lock() { # one set or clear at a time
  [ ! -L "$WG_DIR" ] && [ -d "$WG_DIR" ] || { echo "WG STOP $WG_DIR is missing: do the block guard-stage first; this run changed nothing"; return 1; }
  { exec 6>> "$WG_DIR/lock"; } 2> /dev/null && flock -n 6 || { echo "WG STOP another set or clear is running (or $WG_DIR/lock cannot be opened); this run changed nothing"; return 1; }
}
wg_write() { # SQL-BODY MARKER WANT_LOGIN WANT_COMMENT LEDGER_DIGEST: one transaction: re-check everything under a lock on the ledger, then the change
  { cat << SQL
SET TIME ZONE 'UTC'; SET statement_timeout = '15s'; SET lock_timeout = '5s';
BEGIN;
LOCK TABLE afldb_meta.schema_migrations IN SHARE MODE;
SELECT set_config('wg.comment', :'want_comment', true), set_config('wg.attrs', :'want_attrs', true), set_config('wg.names', :'want_names', true), set_config('wg.login', :'want_login', true) \g /dev/null
DO \$wg\$ BEGIN
  IF (SELECT system_identifier::text FROM pg_control_system()) <> '$WG_SYSID' OR current_database() <> '$WG_DB' OR (SELECT oid::text FROM pg_database WHERE datname = current_database()) <> '$WG_OID' THEN RAISE EXCEPTION 'wg: not the expected database'; END IF;
  IF $WG_NAMES <> current_setting('wg.names') THEN RAISE EXCEPTION 'wg: the ledger changed'; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles r WHERE r.rolname = '$WG_ROLE' AND r.rolcanlogin::text = current_setting('wg.login') AND $WG_ATTRS = current_setting('wg.attrs')
    AND coalesce(shobj_description(r.oid, 'pg_authid'), '') = current_setting('wg.comment')) THEN RAISE EXCEPTION 'wg: the role changed since it was read'; END IF;
END \$wg\$;
$1
COMMIT;
SELECT 'committed|ok';
SQL
  } | wg_psql -v "marker=$2" -v "want_login=$3" -v "want_comment=$4" -v "want_attrs=$W_ATTRS" -v "want_names=$5" 2>&1
}
wg_refused() { grep -qE '^ERROR: ' <<< "$1"; }   # the server itself said no (in the read SQL error form); without that, a commit may still be on its way (review F-007)
wg_names() { [ "$1" = 118 ] && echo "$WG_N118" || echo "$WG_N119"; }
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
wg_set() { # LEDGER(118|119) [HOLD_ID]
  local want=$1 out tok mark
  wg_lock || return 1
  if [ "$want" = 118 ]; then afldb_lease "${2:-}" || { echo "WG STOP no active access hold (above); this run changed nothing"; return 1; }; fi
  wg_db || { echo "WG STOP nothing was changed by this run"; return 1; }
  wg_serving; wg_facts
  [ "$W_LEDGER" = "$want" ] || { echo "WG STOP the ledger is not the $want state; this run changed nothing"; return 1; }
  if [ "$want" = 118 ]; then [ "$S_HEAD/$S_RUN" = 118/yes ] || { echo "WG STOP 7d92042f is not shown to be the serving release; this run changed nothing"; return 1; }
  else # in an outage at 119 the guard must still be possible: the release is only required to be a known one
    [ "$S_HEAD" != ? ] || { echo "WG STOP the serving release is not a known one; this run changed nothing"; return 1; }
    [ "$S_RUN" = yes ] || echo "  RECORD the service is not shown to run from that release; the guard is set all the same"; fi
  case $W_ROLE in
    SUSPENDED|HELD) echo "  the guard is already set: nothing is written"; wg_finish_set "$want"; return;;
    INCONSISTENT) echo "WG STOP the role is not in a state this procedure made, or was changed since; it is left as it is; owner; this run changed nothing"; return 1;; esac
  [ -z "$W_BAD" ] || { echo "WG STOP the guard would not cover every writer (PROBLEM above); this run changed nothing"; return 1; }
  if [ "$W_SESS" != 0 ] && [ "$want" = 119 ]; then echo "  RECORD $W_SESS session(s) are open: at 119 the login is suspended all the same, so that no new one starts; the run then ends HELD while they last"   # review F-011
  else [ "$W_SESS" = 0 ] || { echo "WG STOP $W_SESS session(s) of $WG_ROLE are open (above): let them finish, then run set again. None was ended; this run changed nothing"; return 1; }; fi
  tok=$(tr -d - < /proc/sys/kernel/random/uuid) && [[ $tok =~ ^[0-9a-f]{32}$ ]] || { echo "WG STOP no token could be made; this run changed nothing"; return 1; }
  mark="afldb.writer_guard.v1 release=$WG_REL token=$tok set=$(date -u +%FT%TZ) was=login attrs=$W_ATTRS"; [[ $mark =~ $WG_MRE ]] || { echo "WG STOP the marker is malformed; this run changed nothing"; return 1; }
  echo "WG SETTING token=$tok: if this output ends before a WG RESULT, WG STOP, WG HELD or WG UNKNOWN line, the role MAY be suspended: run state"
  out=$(wg_write "ALTER ROLE $WG_ROLE NOLOGIN; COMMENT ON ROLE $WG_ROLE IS :'marker';" "$mark" true "$W_COMMENT" "$(wg_names "$want")") || true
  if ! grep -qx 'committed|ok' <<< "$out"; then
    printf '%s\n' "$out" | grep -iE 'error|fatal' | head -n 3 | sed 's/^/  /'
    wg_db > /dev/null || { echo "WG UNKNOWN the change was sent, its result is not known and the state cannot be read: run state; do not go on"; return 4; }
    [ "$W_TOKEN" = "$tok" ] || { wg_refused "$out" && { echo "WG STOP the database refused the change (above); the role is $W_ROLE, as before"; return 1; }
      echo "WG UNKNOWN the connection ended without an answer. The role does not carry the change now, but it may still arrive: run state in half a minute; do not go on"; return 4; }
  fi
  wg_finish_set "$want"
}
wg_state() { # read-only
  local go=no why= clr="NOT PERMITTED"
  wg_db || { echo "WG UNKNOWN the state cannot be read (above). Until it can, treat the role as suspended and the release as stopped"; return 4; }
  wg_serving; wg_facts
  if [ "$W_ROLE" = SUSPENDED ] && [ -z "$W_BAD" ]; then
    case $W_LEDGER/$S_HEAD/$S_RUN in 118/118/yes|119/118/yes|119/119/yes) go=yes;; *) why="the ledger and the running release are not a pair this release passes through";; esac
  else why="the guard is not complete"; fi
  if [ "$W_ROLE" = SUSPENDED ] || [ "$W_ROLE" = HELD ]; then
    case $W_LEDGER/$S_HEAD/$S_RUN in
      118/118/yes) clr="permitted: clear aborted $W_TOKEN";;
      119/119/yes) clr="permitted ONLY after acceptance (rows 10 to 15): clear accepted $W_TOKEN $S_ID $S_INV <EVIDENCE>";;
      119/118/*) clr="NOT PERMITTED: the database is at 119 and 7d92042f is the release: the guard stays (RECOVERY-DR5.md)";;
      *) clr="NOT PERMITTED: the ledger, the release link and the running service do not agree";; esac
    [ -z "$W_BAD" ] || clr="NOT PERMITTED: PROBLEM above"
  elif [ "$W_ROLE" = OPEN ]; then clr="nothing to clear"; fi
  echo "WG release rows 5a to 8 may go on: $go${why:+ ($why)}"; echo "WG clear: $clr"
  if [ "$W_LOGIN" = true ] && [ "$W_LEDGER/$S_HEAD" = 119/118 ]; then echo "WG DANGER the database is at 119, 7d92042f is the release and $WG_ROLE can log in (state $W_ROLE): D-R5 has no mechanical guard; run set 119"; fi
  echo "WG STATE $W_ROLE ledger=$W_LEDGER release-head=$S_HEAD running=$S_RUN${W_TOKEN:+ token=$W_TOKEN}"
  case $W_ROLE in HELD) return 3;; INCONSISTENT|EXCEPTION) return 4;; esac
  [ "$W_LOGIN/$W_LEDGER/$S_HEAD" != true/119/118 ] || return 4
  [ -z "$W_BAD" ] || return 4
}
wg_host_accept() { # ACTIVE-SINCE BUILD_ID: what the host can see of rows 10, 12, 13 and 15 by itself, now; prints one line for each; 1 = at least one is not shown
  local since=$1 bid=$2 bad=0 j l p r i
  l=; p=; r=$(cat "$WG_ROOT/events.log") && l=$(grep -n '"op":"status-pass"' <<< "$r" | tail -n 1 | cut -d: -f1) && [[ $l =~ ^[0-9]+$ ]] && p=$(tail -n "+$l" <<< "$r") || p=   # captured first: with pipefail a grep -q that ends early would turn a match into "nothing follows"
  if [ -z "$p" ]; then echo "  NOT SHOWN row 10: events.log cannot be read"; bad=1
  elif grep -qE '"op":"(adopt|promote|rollback|rollback-start)"' <<< "$p"; then echo "  NOT SHOWN row 10: events.log records an activation or a rollback after the last status pass"; bad=1
  else echo "  host: row 10: the last status pass is this release's in this start, and no activation or rollback follows it"; fi
  j=$(wg_jc -n 1 2> /dev/null) && [ "$(grep -c '^{' <<< "$j")" = 1 ] && j=$(wg_jc -p err --since "$since" 2> /dev/null) || j=unreadable   # the control read proves that an empty answer means "no entry"
  if [ "$j" = unreadable ]; then echo "  NOT SHOWN row 15: the journal of the service cannot be read"; bad=1
  elif [ -n "$j" ]; then echo "  NOT SHOWN row 15: $(grep -c '' <<< "$j") journal entries at priority err or worse since the start of the service"; bad=1
  else echo "  host: rows 12 and 15: no journal entry at priority err or worse since $since, no automatic restart"; fi
  l=$(wg_sc EnvironmentFiles | sed -n '1s/ (ignore_errors=.*$//p'); p=0; [ ! -r "$l" ] || { p=$(sed -n 's/^PORT=//p' "$l" | tail -n 1 | tr -d '"\r'); p=${p:-3100}; }; [[ $p =~ ^[0-9]{2,5}$ ]] || p=0
  [ "$p" != 0 ] || { echo "  NOT SHOWN rows 12 and 13: the port of the service cannot be read from its environment file"; bad=1; }
  for i in 1 2 3 4; do r=$(wg_http "$p" /api/health) || r=; [ "${r##*$'\n'}" = 200 ] && grep -q '"status":"ok"' <<< "$r" && grep -q '"database":"ok"' <<< "$r" || { echo "  NOT SHOWN row 12: health request $i of 4 on the host did not answer 200 with status and database ok"; bad=1; break; }; done
  [ $bad = 1 ] || echo "  host: row 12: health is ok now, 4 of 4 requests"
  r=$(wg_http "$p" "/_next/static/$bid/_buildManifest.js") || r=; j=$(wg_http "$p" "/_next/static/${WG_OLD#*-}/_buildManifest.js") || j=
  if [ "${r##*$'\n'}/${j##*$'\n'}" = 200/404 ]; then echo "  host: row 13: the service answers with build $bid, and not with the old build"
  else echo "  NOT SHOWN row 13: the build manifests answer ${r##*$'\n'} for $bid and ${j##*$'\n'} for the old build, not 200 and 404"; bad=1; fi
  return $bad
}
wg_clear() { # aborted TOKEN | accepted TOKEN NEW_ID INV EVIDENCE
  local form=${1:-} tok=${2:-} id=${3:-} inv=${4:-} ev=${5:-} want out ts now act set_s mark since
  [[ $form =~ ^(aborted|accepted)$ && $tok =~ ^[0-9a-f]{32}$ ]] || { echo "WG STOP usage: clear aborted <TOKEN> | clear accepted <TOKEN> <NEW_ID> <INV> <EVIDENCE>; this run changed nothing"; return 1; }
  wg_lock || return 1
  if [ -e "$AFLDB_LEASE" ] || [ -L "$AFLDB_LEASE" ]; then   # no lease file on this boot = no release row can be running
    afldb_root_file "$AFLDB_LEASE" && { exec 8< "$AFLDB_LEASE"; } 2> /dev/null && flock -n -x 8 || { echo "WG STOP a release row or an access change is running (the use lease is taken): wait for it; this run changed nothing"; return 1; }
  fi
  wg_db || { echo "WG STOP the guard stays as it is"; return 1; }
  wg_serving; wg_facts
  [ "$W_ROLE" != OPEN ] || { echo "WG STOP the role can log in and carries no marker: there is nothing to clear (already cleared, or never set); this run changed nothing"; return 1; }
  [ "$W_ROLE" = SUSPENDED ] || [ "$W_ROLE" = HELD ] || { echo "WG STOP the role is $W_ROLE: this procedure did not make this state and does not enable the role; owner; this run changed nothing"; return 1; }
  [ "$W_TOKEN" = "$tok" ] || { echo "WG STOP the marker's token is not the one given: this suspension is not the one you mean; this run changed nothing"; return 1; }
  [ -z "$W_BAD" ] || { echo "WG STOP PROBLEM above; the guard stays"; return 1; }
  [ "$(wg_v migrator)" = 0 ] || { echo "WG STOP afldb_owner has a session in the database (a migration may be running); the guard stays"; return 1; }
  if [ "$form" = aborted ]; then want=118
    [ "$W_LEDGER/$S_HEAD/$S_RUN" = 118/118/yes ] || { echo "WG STOP 'aborted' needs ledger 118 with 7d92042f running; here it is ledger $W_LEDGER, release head $S_HEAD, running $S_RUN. The guard stays$([ "$W_LEDGER/$S_HEAD" != 119/118 ] || echo ' (RECOVERY-DR5.md)')"; return 1; }
  else want=119
    [ "$W_LEDGER/$S_HEAD/$S_RUN" = 119/119/yes ] || { echo "WG STOP 'accepted' needs ledger 119 with CAND running; here it is ledger $W_LEDGER, release head $S_HEAD, running $S_RUN. The guard stays$([ "$W_LEDGER/$S_HEAD" != 119/118 ] || echo ' (RECOVERY-DR5.md)')"; return 1; }
    [ "$id" = "$S_ID" ] && [ "$inv" = "$S_INV" ] || { echo "WG STOP the release or invocation given is not the running one ($S_ID, $S_INV): the service was restarted, or the evidence is another release's; the guard stays"; return 1; }
    [[ $ev =~ ^wgev1:([A-Za-z0-9_-]+):([0-9a-f]{32}):([0-9]{10}):[0-9a-f]{64}$ ]] || { echo "WG STOP the acceptance evidence is missing or malformed (r1-writer-guard.sh evidence prints it); the guard stays"; return 1; }
    ts=${BASH_REMATCH[3]}; now=$(date +%s)
    [ "${BASH_REMATCH[1]}" = "$S_ID" ] && [ "${BASH_REMATCH[2]}" = "$S_INV" ] || { echo "WG STOP the evidence names another release or restart; the guard stays"; return 1; }
    since=$(wg_sc ActiveEnterTimestamp); [[ $since =~ ^[A-Z][a-z]{2}\ 20[0-9]{2}-[0-9]{2}-[0-9]{2}\ [0-9:]{8}\ [A-Z0-9+-]+$ ]] && act=$(date -d "$since" +%s 2> /dev/null) && set_s=$(date -d "$W_SET" +%s) || { echo "WG STOP the start time of the service is unreadable; the guard stays"; return 1; }
    [ "$ts" -le $((now + 60)) ] && [ $((now - ts)) -le "$WG_EVMAX" ] && [ "$ts" -gt "$act" ] || { echo "WG STOP the evidence is stale (older than $((WG_EVMAX / 60)) minutes, from before the restart, or from the future): collect it again; the guard stays"; return 1; }
    [ $((now - act)) -ge "$WG_ACTMIN" ] || { echo "WG STOP the service has run for $(( (now - act) / 60 )) minutes; the observation of row 12 alone takes $((WG_ACTMIN / 60)), so it cannot have passed for this start; the guard stays"; return 1; }   # review F-001
    [ -r "$WG_ROOT/events.log" ] && [ "$(grep '"op":"status-pass"' "$WG_ROOT/events.log" | tail -n 1 | grep -cF "\"op\":\"status-pass\",\"id\":\"$S_ID\",\"invocationId\":\"$S_INV\"")" = 1 ] \
      || { echo "WG STOP the host's own record (events.log) does not end with a status pass of $S_ID in this invocation: row 10 did not pass here; the guard stays"; return 1; }
    wg_host_accept "$since" "${S_ID#"$WG_REL-"}" || { echo "WG STOP the host does not show a healthy, accepted release now (NOT SHOWN above), whatever the transcripts say: a check that passed earlier has failed since, or cannot be read; the guard stays; owner"; return 1; }
    echo "  owner's statement, which the host cannot check: row 11 (raw head), the four ticks of row 12, the public answers of row 13, row 14 (browser). Evidence $((now - ts)) s old, for the running release and invocation; guard set $(( (now - set_s) / 60 )) min ago"
  fi
  mark=$W_COMMENT
  echo "WG CLEARING token=$tok: if this output ends before a WG RESULT, WG STOP or WG UNKNOWN line, run state"
  out=$(wg_write "ALTER ROLE $WG_ROLE LOGIN; COMMENT ON ROLE $WG_ROLE IS NULL;" - false "$mark" "$(wg_names "$want")") || true
  if ! grep -qx 'committed|ok' <<< "$out"; then printf '%s\n' "$out" | grep -iE 'error|fatal' | head -n 3 | sed 's/^/  /'; fi
  local attrs=$W_ATTRS sid=$S_ID sinv=$S_INV
  wg_db > /dev/null || { echo "WG UNKNOWN the change was sent and the state cannot be read: run state"; return 4; }
  wg_serving
  [ "$W_ROLE" != SUSPENDED ] && [ "$W_ROLE" != HELD ] || { wg_refused "$out" && { echo "WG STOP the database refused the change (above): the guard is still set"; return 1; }
    echo "WG UNKNOWN the connection ended without an answer. The guard is still set now, but the change may still arrive: run state in half a minute"; return 4; }
  [ "$W_ROLE" = OPEN ] && [ "$W_ATTRS" = "$attrs" ] || { echo "WG UNKNOWN the role reads back as $W_ROLE, not as it was before the guard: owner; run state"; return 4; }
  if [ "$W_LEDGER" != "$want" ] || [ "$S_ID/$S_RUN/$S_INV" != "$sid/yes/$sinv" ]; then
    wg_facts; echo "WG UNKNOWN the role was enabled, but the ledger or the running release changed meanwhile: run set 119 (or set 118) again NOW, then state; owner"; return 4; fi
  wg_facts
  echo "WG RESULT CLEARED ($form) ledger=$want release=$S_ID: $WG_ROLE can log in again, as before the guard. Next: r1-m119-migrate.sh writer open, then the reconciliation checklist (RUNBOOK section 4d)"
}
wg_ticks() { # FILE INV: ticks 0, 1, 2 and 3 once each and in order, all of this start, active, no restart, at least WG_TICKMIN seconds from the first to the last
  local a t i=0 first=0 last=0 n w; a=$(tr -d '\r' < "$1" | grep -E '^tick ') || return 1; ! grep -q 'NOT OK' "$1" || return 1
  while read -r t n w _; do
    [ "$t/$n" = "tick/$i" ] || return 1; [ -n "$w" ] && last=$(date -u -d "$w" +%s 2> /dev/null) || return 1
    [ "$i" != 0 ] || first=$last; i=$((i + 1)); done <<< "$a"
  [ "$i" = 4 ] && [ $((last - first)) -ge "$WG_TICKMIN" ] && [ "$(grep -F ' ActiveState=active ' <<< "$a" | grep -F ' NRestarts=0 ' | grep -cF " InvocationID=$2 ")" = 4 ]
}
wg_evidence() { # SIT NEW_ID INV: workstation, Git Bash; reads the transcripts the rows saved; contacts nothing
  local sit=${1:-} id=${2:-} inv=${3:-} f now bid list= n t5=0
  [[ $id =~ ^$WG_REL-([A-Za-z0-9_-]{1,64})$ && $inv =~ ^[0-9a-f]{32}$ ]] && [ -d "$sit" ] || { echo "WG STOP usage: evidence <SIT directory> <NEW_ID> <INV>"; return 1; }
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
  echo "WG EVIDENCE wgev1:$id:$inv:$now:$n"
  echo "WG RESULT EVIDENCE: the six transcripts pass; use it within $((WG_EVMAX / 60)) minutes. It says what the owner's transcripts say; it is no proof against somebody who writes them"
}
main() {
set -uo pipefail; export LC_ALL=C; umask 077
local mode=${1:-}; [ $# = 0 ] || shift
echo "== R1 WRITER GUARD ${mode:-?} $(date -u +%FT%TZ)"
if [ "$mode" = evidence ]; then wg_evidence "$@"; exit $?; fi
[ "$(hostname)" = afldb-prod ] && [ "$(id -u)" = 0 ] || { echo "WG STOP not afldb-prod as root: refused; nothing was read or changed"; exit 2; }
case $mode in
  set) { [ $# = 2 ] && [ "$1" = 118 ]; } || { [ $# = 1 ] && [ "$1" = 119 ]; } || { echo "WG STOP usage: set 118 <HOLD_ID> | set 119"; exit 2; }; wg_set "$@";;
  state) wg_state;;
  clear) wg_clear "$@";;
  *) echo "WG STOP usage: set 118 <HOLD_ID> | set 119 | state | clear aborted <TOKEN> | clear accepted <TOKEN> <NEW_ID> <INV> <EVIDENCE> | evidence <SIT> <NEW_ID> <INV>"; exit 2;;
esac
exit $?
}
if [ "${R1_LIB_ONLY:-0}" = 1 ]; then return 0 2>/dev/null || exit 0; fi
main "$@" < /dev/null
