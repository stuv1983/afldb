#!/usr/bin/env bash
# C8 r9 FORM (31 Dec 2026; answers to review part 2; engineering only: nothing is approved by it; UNDATED; PREPARED, NOT RUN): predecessor this file at SREV4 7245b1bc. Changes: the guard's marker may name an earlier lift or takeover; nothing else.
# C8 r7 FORM (30 Dec 2026; answers to review part 1, finding A11; engineering only: nothing is approved by it; UNDATED; PREPARED, NOT RUN): predecessor this file at SREV4 19d62434.
# Changes: backup and apply need the writer guard of row 5g (m119_guard, read as afldb_backup), apply again directly before the write; mode `writer` tries one login of the import role.
# C8 r6 FORM (30 Dec 2026; answers to review part 1; engineering only: nothing is approved by it; UNDATED; PREPARED, NOT RUN): predecessor this file at SREV4 06fcb8f0. Changes: an interrupted bracket is repaired only from the two states a run of this sitting leaves, otherwise both refs are kept and the row stops (A03); an exclusive lock for the whole row (A04); the RESULT line is printed last, after every check (A06).
# CAND5 RE-PIN FORM (8 Dec 2026; owner decision D-R1: CAND 24a21815 replaces a21eeb05; UNDATED; PREPARED, NOT RUN, NOT APPROVED): NEW member.
# CAND-M RE-PIN FORM (22 Dec 2026; owner decision D-R1b: CAND 3439bb3f replaces 24a21815; UNDATED; PREPARED, NOT RUN, NOT APPROVED): predecessor this file at SREV4 0da4fe66. Changes: the CAND literal; the shared migration 119 state block now also reads and pins the ledger names digest (the 118 state requires e3ffb49e..., the 119 state e8692e64..., the digest expression of tools/v2/gap029-ops/prod-stage.sh); comments name CAND-M.
# C8 FIX A-PRIME FORM (24 Dec 2026; owner decision OD-R1 of 24 Dec, quoted in the C8 change record: implementation and isolated qualification only, NOT production release approval; UNDATED; PREPARED, NOT RUN, NOT APPROVED FOR RELEASE): predecessor this file at SREV4 bb6bcb24. Changes: backup and apply take the section 0a PREP (first argument after the mode) and run the inventory and the runner inside the A-prime ref bracket (the C8 blocks below; docs/v2/evidence/cycle-20261224/351/C8-CHANGE-RECORD.md); RESULT lines are printed only after the bracket closed and the final refs were asserted; the PASS text of m119_inventory names its base; the header no longer says 119 is P2's only class change (review G-012). C8 r2 (24 Dec, review RR): the EXIT trap closes the bracket even when the session's output is dead (M-1); the bracket is marked open before its transaction (L-1); one row 5a at a time (L-3). The lease, D4 checks and migration 119 state blocks, verify mode and every database check are unchanged.
# Roles: PREP/main = origin/main = afldb-gate-reviewed^{} ON THE DAY, read and verified by RUNBOOK section 0a and never a packet literal; never a release target; CAND = 3439bb3f3c5ebb369deb05b47315a0f8be7c8310 (release id prefix 3439bb3f3c5e-); SERVE = 7d92042fd11010eaa20966e2f49ae7a93e286568 (serving, rollback target, migration head 118).
# Release 3439bb3f, RUNBOOK section 4 row 5a: migration 119_draftguru_gate_app_read.sql, the ONE schema change SERVE..CAND (P2 checks
# that the migration, dependency, Next config, unit and drop-in changes are exactly its five pinned entries, this one among them, and pins its bytes). PRODUCTION, as arm, inside the
# ACTIVE r12 access hold (HOLD_ID), after P2 (the checkout is a clean CAND, so the runner and the migration are CAND's bytes) and
# before P3; P4 promotes only at the 119 state, so the release cannot be promoted without this row.
# What 119 does (src/db/migrations/119_draftguru_gate_app_read.sql): afldb_meta.grant_app_read() for player_link_resolutions and
# data_overrides, i.e. two afldb_meta.app_readable_tables rows (55 -> 57) and GRANT SELECT to afldb_app on those two tables. Additive;
# no down path; a rollback leaves it applied (r1-rollback.sh passes --accept-schema-ahead 119_draftguru_gate_app_read.sql).
# Modes (ALL THREE STOP on a PENDING or other-day SITTING_DATE before any lease, .env read or database connection; backup and apply
# also STOP on a checkout that is not a clean CAND):
#   (C8) backup and apply first open the A-prime bracket (refs/remotes/origin/main PREP -> CAND, PREP held as refs/remotes/r1-hold/prep,
#                      after the CAND..PREP migration delta is proved to be exactly the excluded 120) and close it before any RESULT line.
#   backup <PREP> <HOLD_ID>   the runner's own migration-safety inventory (read-only); one read-only state read as afldb_backup; at the 119
#                      state (an earlier sitting applied it) prints `M119 RESULT ALREADY APPLIED` and does nothing else; at EXACTLY
#                      the 118 state (ledger 118, no 119 row, app_readable_tables 55 without the two tables, afldb_app without SELECT
#                      on them) a fresh backup by the checkout's tools/maintenance/backup.sh into a NEW directory
#                      /home/arm/backups/afldb-r1-m119-pre-<UTC> (--keep 1000: nothing else pruned), pg_restore --list naming
#                      afldb_prod, SHA256SUMS and the ledger digest written beside it -> `M119 RESULT BACKUP PASS`. Any other state STOPs.
#   apply <PREP> <HOLD_ID> <BACKUP_DIR>   the inventory again; the 118 state again; the backup verified, at most 60 minutes old and taken at
#                      the current ledger digest; the owner DSN (AFLDB_OWNER_DATABASE_URL, exactly one line, identity
#                      afldb_owner@localhost:5432/afldb_prod) given ONLY to the runner's environment as AFLDB_PROD_DATABASE_URL;
#                      `migrate.ts --target prod --status` must name that target and exactly 119 pending; the lease re-checked;
#                      `migrate.ts --target prod` (one transaction); `--status` 0 pending; then the 119 state (ledger 119 with the
#                      pinned checksum, app_readable_tables 57 with both tables, afldb_app SELECT on both) -> `M119 RESULT PASS`.
#                      tools/db/privileges.ts is NOT run: 119's grant_app_read() grants directly (rehearsal: evidence README).
#   verify             read-only: the 119 state -> `M119 RESULT VERIFIED` (no lease; after a STOP, and for the record). Gated on the
#                      sitting date like the other modes (review-fixes 8 Dec, B-01): on the undated packet, or on another day, it
#                      STOPs before its one read-only connection; a state read outside a sitting is an owner step, not this script.
# Writes: the backup directory (backup mode) and the migration (apply mode); (C8) for the row's duration only, the two refs of the A-prime
# bracket in the production checkout's .git (restored before RESULT); (C8 r6) the empty lock file .git/r1-m119.lock, which stays. Nothing else: no service, link, release or .env change.
# Run: tr -d '\r' < "$SUCC4/r1-m119-migrate.sh" | C:/Windows/System32/OpenSSH/ssh.exe -o BatchMode=yes afldb bash -s -- backup "$PREP" <HOLD_ID>
#      tr -d '\r' < "$SUCC4/r1-m119-migrate.sh" | MSYS_NO_PATHCONV=1 C:/Windows/System32/OpenSSH/ssh.exe -o BatchMode=yes afldb bash -s -- apply "$PREP" <HOLD_ID> <BACKUP_DIR>
#      tr -d '\r' < "$SUCC4/r1-m119-migrate.sh" | C:/Windows/System32/OpenSSH/ssh.exe -o BatchMode=yes afldb bash -s -- verify
#      (MSYS_NO_PATHCONV=1 on ssh.exe: Git Bash would otherwise rewrite the /home/arm/... argument; Sunday defect D2)
# Test seam: R1_LIB_ONLY=1 when sourced; M_DB, M_HOST, M_PORT, M_NODE and M_BK may then be set to an isolated fixture's identity,
# and (C8) M_CAND and M_PREP to the bracket's two commits (main sets them from CAND and the PREP argument).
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

# --- D4 amended checks (2 Dec 2026): byte-identical in r1-p1-precheck.sh, r1-p2-ff.sh, r1-p3-build.sh, r1-p3b-build-check.sh,
# r1-p4-gate-promote.sh, r1-p5-accept.sh, r1-rawhead.sh, r1-rollback.sh and r1-m119-migrate.sh. Each check prints PASS only on its own success path and
# returns 1 after a STOP line otherwise; a caller uses `check ... || exit 1` (or `|| return 1`), never a bare test whose failure
# set -e can miss (inside an && list, or as a command substitution inside [ ], a failing command does not stop the script).
r1_clean() { # CHECKOUT: 0 only when `git status` itself exits 0 AND its porcelain output (untracked files included) is empty
  local out rc
  out=$(git -C "$1" status --porcelain --untracked-files=all 2> /dev/null) && rc=0 || rc=$?
  [ "$rc" = 0 ] || { echo "STOP git status failed in $1 (exit $rc), so the checkout's state is unknown; nothing was changed"; return 1; }
  [ -z "$out" ] || { echo "STOP checkout $1 is not clean (git status --porcelain --untracked-files=all); nothing was changed:"; printf '%s\n' "$out" | head -n 20 | sed 's/^/  /'; return 1; }
  return 0
}
r1_at_cand() { # CHECKOUT CAND: 0 only when HEAD is exactly CAND and r1_clean passes
  local h
  h=$(git -C "$1" rev-parse --verify --quiet HEAD) || { echo "STOP cannot read HEAD in $1; nothing was changed"; return 1; }
  [ "$h" = "$2" ] || { echo "STOP checkout HEAD $h is not CAND $2; nothing was changed"; return 1; }
  r1_clean "$1" || return 1
  echo "PASS checkout HEAD = CAND $2, git status exit 0, porcelain empty"
}
r1_start_checkout() { # CHECKOUT SERVE OLD CAND: the start state of P1 and P2: HEAD in {SERVE, OLD, CAND}, branch main, r1_clean
  local h b
  h=$(git -C "$1" rev-parse --verify --quiet HEAD) || { echo "STOP cannot read HEAD in $1; nothing was changed"; return 1; }
  [ "$h" = "$2" ] || [ "$h" = "$3" ] || [ "$h" = "$4" ] || { echo "STOP checkout HEAD $h is none of SERVE ${2:0:8}, OLD ${3:0:8}, CAND ${4:0:8}; nothing was changed"; return 1; }
  b=$(git -C "$1" rev-parse --abbrev-ref HEAD) || { echo "STOP cannot read the branch in $1; nothing was changed"; return 1; }
  [ "$b" = main ] || { echo "STOP checkout $1 is on '$b', not main; nothing was changed"; return 1; }
  r1_clean "$1" || return 1
  echo "PASS start checkout $h on main, git status exit 0, porcelain empty"
}
r1_service_state() { # UNIT: 0 only when ActiveState=active and NRestarts=0; otherwise a STOP line, never a PASS line
  local as nr
  as=$(${SC:-systemctl} show "$1" -p ActiveState --value 2> /dev/null) || as=unreadable
  nr=$(${SC:-systemctl} show "$1" -p NRestarts --value 2> /dev/null) || nr=unreadable
  if [ "$as" = active ] && [ "$nr" = 0 ]; then echo "PASS $1 ActiveState active, NRestarts 0"; return 0; fi
  echo "STOP $1 ActiveState=${as:-empty} NRestarts=${nr:-empty}: need active and 0 (a stopped or failed service, or an automatic restart nobody recorded): owner"
  return 1
}
r1_sitting_date() { # LITERAL: 0 only when the packet's SITTING_DATE literal is today's Australia/Melbourne date (real zone data)
  local lit=$1 today z re='^20[0-9]{2}-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$'
  [ "$lit" != PENDING ] || { echo "STOP sitting date PENDING: no sitting date or window is approved (owner input); nothing was read or changed"; return 1; }
  [[ $lit =~ $re ]] || { echo "STOP sitting date '$lit' is not YYYY-MM-DD; nothing was read or changed"; return 1; }
  today=$(TZ=Australia/Melbourne date +%F) && z=$(TZ=Australia/Melbourne date +%Z) || { echo "STOP cannot read the date; nothing was read or changed"; return 1; }
  [ "$z" = AEDT ] || [ "$z" = AEST ] || { echo "STOP this host has no Australia/Melbourne zone data (zone reads '$z'); nothing was read or changed"; return 1; }
  [ "$today" = "$lit" ] || { echo "STOP today is $today (Australia/Melbourne), not the approved sitting date $lit; nothing was read or changed"; return 1; }
  echo "PASS sitting date $lit = today (Australia/Melbourne, $z)"
}
# --- end of the D4 amended checks

# --- CAND5 migration 119 state (8 Dec 2026): byte-identical in r1-m119-migrate.sh, r1-p4-gate-promote.sh and (C8 r9) r1-rollback.sh
# The database state that RUNBOOK row 5a moves, read in ONE read-only transaction as afldb_backup. M_DB, M_HOST and M_PORT are the
# expected identity (production: afldb_prod on localhost:5432; a rehearsal sets its isolated fixture after sourcing with R1_LIB_ONLY=1).
# Each check prints PASS only on its own success path and returns 1 after a STOP line; a caller uses `check ... || exit 1`. No DSN or
# password is printed or put on a command line: a DSN is read from its ONE .env line (never sourced) into PG* variables of a subshell.
# CAND-M (22 Dec 2026): each state also requires the ledger NAMES digest (the exact expression of tools/v2/gap029-ops/prod-stage.sh: names joined by a newline, a trailing newline included).
M119=119_draftguru_gate_app_read.sql; M118=118_fixtures_unconfirmed_participants.sql
M119_SHA=506dc73e61362ec575c3deff3c77d8c23438295a89bdec8d52fa9cb5820c939a   # sha256 of src/db/migrations/119 at CAND (LF only, so also the canonical-LF checksum the runner stores)
M118_NAMES=e3ffb49ed6c57416d7d8773be318c0087edd4a0777a9efccf865e700363d8a0b; M119_NAMES=e8692e64e5224fef1d191fd6a4551b303f0387cbf05627f53fd1cd72816003cf   # sha256 of the ledger names, each followed by a newline, in COLLATE "C" order (prod-stage.sh's expression; the 118 and 119 name sets of CAND-M, S1)
M_DB=afldb_prod; M_HOST=localhost; M_PORT=5432; M_STATE=; M_DIGEST=; M_DSN=; M_SAFE=
m119_dsn() { # ENVFILE KEY ROLE: call in a subshell; exports PG* from the one KEY= line after checking its identity; sets M_DSN and M_SAFE
  local envf=$1 key=$2 role=$3 n line re='^(postgres|postgresql)://([^:@/]+):([^@]*)@([^/:?]+)(:([0-9]+))?/([^?/]+)$'
  [ -r "$envf" ] || { echo "STOP $envf is not readable; nothing was read or changed"; return 1; }
  n=$(grep -c "^$key=" "$envf") || n=0
  [ "$n" = 1 ] || { echo "STOP $key must appear exactly once in $envf (found $n; value not printed); nothing was read or changed"; return 1; }
  line=$(sed -n "s/^$key=//p" "$envf" | sed 's/^"\(.*\)"$/\1/')
  [[ $line =~ $re ]] || { line=; echo "STOP $key has an unexpected form (value not printed); nothing was read or changed"; return 1; }
  [ -n "${BASH_REMATCH[3]}" ] || { line=; echo "STOP $key has no password (value not printed); nothing was read or changed"; return 1; }
  PGUSER=${BASH_REMATCH[2]}; PGHOST=${BASH_REMATCH[4]}; PGPORT=${BASH_REMATCH[6]:-5432}; PGDATABASE=${BASH_REMATCH[7]}
  M_SAFE="$PGUSER@$PGHOST:${BASH_REMATCH[6]}/$PGDATABASE"
  printf -v PGPASSWORD '%b' "${BASH_REMATCH[3]//\%/\\x}"; M_DSN=$line; line=
  [ "$PGUSER" = "$role" ] && [ "$PGDATABASE" = "$M_DB" ] && [ "$PGHOST" = "$M_HOST" ] && [ "$PGPORT" = "$M_PORT" ] \
    || { M_DSN=; PGPASSWORD=; echo "STOP $key names $PGUSER@$PGHOST:$PGPORT/$PGDATABASE, not $role@$M_HOST:$M_PORT/$M_DB; nothing was read or changed"; return 1; }
  export PGUSER PGHOST PGPORT PGDATABASE PGPASSWORD PGCONNECT_TIMEOUT=10
}
m119_read() { # ENVFILE: prints the state lines (names, counts, digests and booleans only)
  ( m119_dsn "$1" AFLDB_BACKUP_DATABASE_URL afldb_backup || exit 1
    PGOPTIONS='-c default_transaction_read_only=on -c statement_timeout=20000' psql -X -q -v ON_ERROR_STOP=1 -At << 'SQL'
BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY;
SELECT 'db|'||current_database()||'|'||current_setting('transaction_read_only');
SELECT 'ledger|'||count(*)||'|'||max(name) FROM afldb_meta.schema_migrations;
SELECT 'namesdigest|'||encode(sha256(convert_to(coalesce(string_agg(name, E'\n' ORDER BY name COLLATE "C") || E'\n', ''), 'UTF8')), 'hex') FROM afldb_meta.schema_migrations;
SELECT 'ledgerdigest|'||encode(sha256(convert_to(string_agg(name||' '||checksum, E'\n' ORDER BY name COLLATE "C"), 'UTF8')), 'hex') FROM afldb_meta.schema_migrations;
SELECT 'checksum119|'||coalesce((SELECT checksum FROM afldb_meta.schema_migrations WHERE name = '119_draftguru_gate_app_read.sql'), 'none');
SELECT 'registry|'||count(*)||'|'||count(*) FILTER (WHERE name IN ('player_link_resolutions', 'data_overrides')) FROM afldb_meta.app_readable_tables;
SELECT 'appselect|'||has_table_privilege('afldb_app', 'public.player_link_resolutions', 'SELECT')||'|'||has_table_privilege('afldb_app', 'public.data_overrides', 'SELECT');
ROLLBACK;
SQL
  ); }
m119_classify() { # ENVFILE: one read; sets M_STATE to 118, 119 or other, and M_DIGEST (the ledger digest); prints the state lines
  local s
  M_STATE=; M_DIGEST=
  s=$(m119_read "$1") || { printf '%s\n' "$s" | grep '^STOP' || echo "STOP the read-only state query failed (psql); nothing was changed"; return 1; }
  printf '%s\n' "$s" | sed 's/^/  state /'
  grep -qx "db|$M_DB|on" <<< "$s" || { echo "STOP the state was not read from $M_DB in a read-only transaction; nothing was changed"; return 1; }
  M_DIGEST=$(sed -n 's/^ledgerdigest|//p' <<< "$s")
  [[ $M_DIGEST =~ ^[0-9a-f]{64}$ ]] || { echo "STOP the ledger digest is unreadable; nothing was changed"; return 1; }
  if grep -qx "ledger|118|$M118" <<< "$s" && grep -qx "namesdigest|$M118_NAMES" <<< "$s" && grep -qx 'checksum119|none' <<< "$s" && grep -qx 'registry|55|0' <<< "$s" && grep -qx 'appselect|false|false' <<< "$s"; then M_STATE=118
  elif grep -qx "ledger|119|$M119" <<< "$s" && grep -qx "namesdigest|$M119_NAMES" <<< "$s" && grep -qx "checksum119|$M119_SHA" <<< "$s" && grep -qx 'registry|57|2' <<< "$s" && grep -qx 'appselect|true|true' <<< "$s"; then M_STATE=119
  else M_STATE=other; fi
  return 0
}
m119_state() { # ENVFILE WANT(118|119): requires exactly the 118 state (before row 5a) or the 119 state (after it)
  m119_classify "$1" || return 1
  case $2/$M_STATE in
    118/118) echo "PASS the 118 state: ledger 118 (head $M118, names digest ${M118_NAMES:0:12}), no 119 row, app_readable_tables 55 without player_link_resolutions and data_overrides, afldb_app has no SELECT on either";;
    119/119) echo "PASS the 119 state: ledger 119 (head $M119, names digest ${M119_NAMES:0:12}, stored checksum ${M119_SHA:0:12}), app_readable_tables 57 with player_link_resolutions and data_overrides, afldb_app has SELECT on both";;
    118/*) echo "STOP the database is not exactly the 118 state (it reads as '$M_STATE'): nothing was changed; owner"; return 1;;
    119/*) echo "STOP the database is not the 119 state (it reads as '$M_STATE'): RUNBOOK row 5a has not passed; nothing was changed"; return 1;;
    *) echo "STOP m119_state: want 118 or 119"; return 1;;
  esac
}
m119_guard() { # ENVFILE STAGE (C8 r7, review A11): the writer guard of RUNBOOK row 5g is set for this release, by its own marker, and afldb_import has no session; read as afldb_backup
  local g
  g=$( ( m119_dsn "$1" AFLDB_BACKUP_DATABASE_URL afldb_backup || exit 1
    PGOPTIONS='-c default_transaction_read_only=on -c statement_timeout=20000' psql -X -q -v ON_ERROR_STOP=1 -At << 'SQL'
SELECT 'guard|'||r.rolcanlogin||'|'||(coalesce(shobj_description(r.oid, 'pg_authid'), '') ~ '^afldb\.writer_guard\.v1 release=3439bb3f3c5e token=[0-9a-f]{32} set=[0-9TZ:-]{20} was=login attrs=[0-9a-f]{64}( after=[A-Za-z0-9-]{4,64})?( from=[0-9a-f,]{12,} taken=[0-9TZ:-]{20} decision=[A-Za-z0-9-]{4,64})?$')||'|'||(SELECT count(*) FROM pg_stat_activity a WHERE a.usesysid = r.oid)||'|'||(SELECT count(*) FROM pg_auth_members m WHERE m.roleid = r.oid)||'|'||(SELECT count(*) FROM pg_prepared_xacts x WHERE x.owner = 'afldb_import')||'|'||(SELECT coalesce(string_agg(o.rolname, ',' ORDER BY o.rolname), '') FROM pg_roles o WHERE o.rolcanlogin AND NOT o.rolsuper AND o.oid <> r.oid AND has_table_privilege(o.oid, 'public.matches', 'INSERT, UPDATE, DELETE')) FROM pg_roles r WHERE r.rolname = 'afldb_import';
SQL
  ) 2>&1 ) || { echo "STOP ($2) the writer guard could not be read: treat it as not set; nothing was changed"; return 1; }
  [ "$g" = 'guard|false|true|0|0|0|afldb_owner' ] || { echo "STOP ($2) the writer guard is not in force (login allowed | own marker | sessions | members | prepared transactions | other writers: ${g#guard|}; needed false|true|0|0|0|afldb_owner): RUNBOOK row 5g; nothing was changed"; return 1; }
  echo "PASS ($2) the writer guard is in force: afldb_import cannot log in, carries this release's marker and has no session"
}
# --- end of the CAND5 migration 119 state

# --- CAND5 migration 119 operations (8 Dec 2026; r1-m119-migrate.sh only)
M_NODE=node; M_BK=/home/arm/backups   # M_BK: the one backup root; apply accepts a backup directory only directly under it (B-02)
m119_bytes() { # CHECKOUT CAND: src/db/migrations/119 at CAND and in the checkout are the pinned bytes
  local f=$1/src/db/migrations/$M119 a b
  a=$(git -C "$1" cat-file blob "$2:src/db/migrations/$M119" 2> /dev/null | sha256sum | cut -c1-64); b=$(sha256sum < "$f" 2> /dev/null | cut -c1-64)
  [ "$a" = "$M119_SHA" ] && [ "$b" = "$M119_SHA" ] || { echo "STOP $M119 at CAND ($a) or in the checkout ($b) is not the pinned $M119_SHA; nothing was changed"; return 1; }
  echo "PASS $M119 at CAND and in the checkout = pinned ${M119_SHA:0:12}"
}
m119_inventory() { # CHECKOUT: the runner's OWN migration-safety inventory, read-only (apply mode runs it; --status skips it, reviewer F-001)
  local out
  out=$(cd "$1" && "$M_NODE" --import tsx --input-type=module -e '
const m = await import(process.cwd() + "/tools/db/migration-safety.ts");
const inv = m.collectMigrationSources(process.cwd());
const p = [...m.findMigrationConflicts(inv.sources), ...m.compareMigrationSets(inv.current, inv.base, true)];
for (const f of p) console.log("finding|" + f.code + "|" + f.message);
console.log("inventory|" + inv.baseRef + "|" + inv.sources.length + "|" + p.length);' 2>&1) \
    || { printf '%s\n' "$out" | tail -n 5 | sed 's/^/  /'; echo "STOP the migration inventory could not be read (the runner would refuse to apply); nothing was changed"; return 1; }
  printf '%s\n' "$out" | sed 's/^/  /'
  grep -qE '^inventory\|refs/remotes/origin/main\|[0-9]+\|0$' <<< "$out" \
    || { echo "STOP the migration inventory has findings (above) or its base is not origin/main: the runner refuses to apply in this state; nothing was changed; owner"; return 1; }
  echo "PASS migration inventory (the runner's own check, read-only): base refs/remotes/origin/main = $(git -C "$1" rev-parse --verify --quiet refs/remotes/origin/main || echo unreadable) (inside the C8 bracket: CAND), no collision across refs and worktrees (PREP held as an unmerged ref), the checkout's set = the base's"
}
m119_backup() { # CHECKOUT ENVFILE PARENT: a fresh backup by the checkout's tools/maintenance/backup.sh into a NEW directory
  local chk=$1 envf=$2 bd out n dump toc
  m119_state "$envf" 118 || return 1
  bd=$3/afldb-r1-m119-pre-$(date -u +%Y%m%dT%H%M%SZ)
  [ ! -e "$bd" ] || { echo "STOP $bd already exists; nothing was changed"; return 1; }
  echo "RECORD free space for the dump: $(df -BG --output=avail "$3" 2> /dev/null | tail -n 1 | tr -d ' ') on $3"
  out=$( (cd "$chk" && bash tools/maintenance/backup.sh --dir "$bd" --keep 1000) 2>&1 ) \
    || { printf '%s\n' "$out" | tail -n 5 | sed 's/^/  backup /'; echo "STOP backup.sh failed: nothing was migrated; the partial directory $bd is kept for the owner"; return 1; }
  printf '%s\n' "$out" | sed 's/^/  backup /'
  n=$(find "$bd" -maxdepth 1 -type f -name "$M_DB-*.dump" | wc -l)
  [ "$n" = 1 ] || { echo "STOP $bd holds $n $M_DB-*.dump files, not exactly one; nothing was migrated"; return 1; }
  dump=$(find "$bd" -maxdepth 1 -type f -name "$M_DB-*.dump")
  # captured first: under pipefail a `| grep -q` that exits at its match SIGPIPEs pg_restore and fails the test (m119 rehearsal dry run 1)
  toc=$(pg_restore --list "$dump" 2> /dev/null) && grep -q "^;[[:space:]]*dbname: $M_DB\$" <<< "$toc" || { echo "STOP pg_restore --list does not name dbname $M_DB in $dump; nothing was migrated"; return 1; }
  (cd "$bd" && sha256sum "$(basename "$dump")" > SHA256SUMS) && printf '%s\n' "$M_DIGEST" > "$bd/LEDGER-118-DIGEST" || { echo "STOP cannot write the backup records in $bd; nothing was migrated"; return 1; }
  echo "M119 BACKUP DONE $bd $(basename "$dump") sha256 $(cut -c1-64 "$bd/SHA256SUMS") ledger-digest ${M_DIGEST:0:16} (the 118 state; nothing migrated)"
}
m119_fresh() { # BACKUP_DIR MAX_MINUTES: this row's own backup, directly under M_BK, verified, at most MAX_MINUTES old, taken at the CURRENT ledger (M_DIGEST)
  local bd=$1 max=$2 dump age name toc
  [[ $bd =~ /afldb-r1-m119-pre-[0-9]{8}T[0-9]{6}Z$ ]] && [ "${bd%/*}" = "$M_BK" ] && [ -d "$bd" ] && [ ! -L "$bd" ] || { echo "STOP $bd is not a backup directory made by row 5a's backup mode (directly under $M_BK); nothing was changed"; return 1; }
  [ "$(grep -c . "$bd/SHA256SUMS" 2> /dev/null)" = 1 ] && (cd "$bd" && sha256sum -c --strict --quiet SHA256SUMS) || { echo "STOP $bd/SHA256SUMS does not name and verify exactly one dump; nothing was changed"; return 1; }
  name=$(awk '{print $2}' "$bd/SHA256SUMS"); dump=$bd/$name
  [[ $name != */* ]] && [[ $name == "$M_DB"-*.dump ]] && [ -f "$dump" ] && [ ! -L "$dump" ] || { echo "STOP the one file $bd/SHA256SUMS names is not a regular $M_DB-*.dump in that directory; nothing was changed"; return 1; }
  toc=$(pg_restore --list "$dump" 2> /dev/null) && grep -q "^;[[:space:]]*dbname: $M_DB\$" <<< "$toc" || { echo "STOP pg_restore --list does not name dbname $M_DB in $dump: not this row's backup; nothing was changed"; return 1; }
  age=$(( ( $(date +%s) - $(stat -c %Y "$dump") ) / 60 ))
  [ "$age" -ge 0 ] && [ "$age" -le "$max" ] || { echo "STOP the backup $dump is $age min old (limit $max): run backup mode again; nothing was changed"; return 1; }
  [ "$(cat "$bd/LEDGER-118-DIGEST" 2> /dev/null)" = "$M_DIGEST" ] || { echo "STOP the ledger changed since the backup was taken (digest $(head -c 16 "$bd/LEDGER-118-DIGEST" 2> /dev/null), now ${M_DIGEST:0:16}); nothing was changed"; return 1; }
  echo "PASS backup $dump under $M_BK verified (checksum, pg_restore --list names $M_DB), $age min old (limit $max), taken at the current ledger (digest ${M_DIGEST:0:16})"
}
m119_apply() { # CHECKOUT ENVFILE BACKUP_DIR [HOOK]: migration 119 by the repository runner as afldb_owner; then the 119 state
  local chk=$1 envf=$2 bd=$3 hook=${4:-}
  m119_state "$envf" 118 || return 1
  m119_fresh "$bd" 60 || return 1
  # the owner DSN reaches only the runner's environment (AFLDB_PROD_DATABASE_URL), after its identity check; never printed
  ( m119_dsn "$envf" AFLDB_OWNER_DATABASE_URL afldb_owner || exit 1
    unset PGUSER PGHOST PGPORT PGDATABASE PGPASSWORD
    want="AFLDB migrations -> prod ($M_SAFE)"
    mig() { (cd "$chk" && AFLDB_PROD_DATABASE_URL=$M_DSN "$M_NODE" --import tsx tools/db/migrate.ts --target prod "$@") 2>&1; }
    st=$(mig --status) || { printf '%s\n' "$st" | tail -n 5 | sed 's/^/  status-before /'; echo "STOP migrate --status failed; nothing was changed"; exit 1; }
    printf '%s\n' "$st" | grep -v '^  applied  ' | sed 's/^/  status-before /'
    grep -qxF "$want" <<< "$st" || { echo "STOP the runner did not resolve the identity-checked owner target ($want); nothing was changed"; exit 1; }
    pend=$(grep -E '^  PENDING  ' <<< "$st" | awk '{print $2}' | paste -sd' ')
    [ "$pend" = "$M119" ] && grep -qx '1 pending.' <<< "$st" || { echo "STOP the pending set is '$pend', not exactly $M119; nothing was changed"; exit 1; }
    if [ -n "$hook" ]; then $hook || exit 1; fi   # r12: the hold is re-checked under the lease, the last act before the write
    x=$(mig); rc=$?; printf '%s\n' "$x" | sed 's/^/  migrate /'
    [ "$rc" = 0 ] || { echo "STOP the runner exited $rc: each migration is one transaction, so 119 is either fully applied or not at all; run verify; do not retry without the owner"; exit 1; }
    grep -qx 'Applied 1 migration(s).' <<< "$x" || { echo "STOP the runner did not report exactly one applied migration: run verify; owner"; exit 1; }
    st=$(mig --status) && grep -qx '0 pending.' <<< "$st" || { printf '%s\n' "$st" | tail -n 3 | sed 's/^/  status-after /'; echo "STOP migrate --status after the run does not print 0 pending: run verify; owner"; exit 1; }
    echo "PASS runner: $M119 applied as afldb_owner, 0 pending"
  ) || return 1
  m119_state "$envf" 119 || return 1
  M_RES="PASS ledger 118 -> 119, app_readable_tables 55 -> 57, afldb_app SELECT on player_link_resolutions and data_overrides (backup $bd)"   # C8: printed by m119_row_apply after the bracket closed
}
m119_need_guard() { # ENVFILE: the guard before a row writes anything; a re-sit whose database is at 119 already needs it just the same
  m119_guard "$1" before-row
}
m119_last_look() { afldb_lease_check "$1" before-migrate && m119_guard "$2" before-migrate; }   # HOLD_ID ENVFILE: the hook: the last act before the write
m119_writer() { # ENVFILE refused|open: one login attempt with the import connection of .env (the one every import, admin edit and stage uses); it writes nothing
  local o rc
  o=$( ( m119_dsn "$1" AFLDB_IMPORT_DATABASE_URL afldb_import || exit 9; PGOPTIONS='-c default_transaction_read_only=on' psql -X -q -At -c "SELECT 'in|'||current_user" ) 2>&1 ); rc=$?
  [ $rc != 9 ] || { printf '%s\n' "$o"; return 1; }
  case $2 in
    refused) [ $rc != 0 ] && grep -qF 'role "afldb_import" is not permitted to log in' <<< "$o" || { echo "STOP afldb_import was NOT refused for the guard's reason (exit $rc): the guard is not shown to work; owner"; return 1; }
      echo "M119 RESULT WRITER REFUSED: PostgreSQL does not let afldb_import log in; nothing was written";;
    open) [ $rc = 0 ] && grep -qx 'in|afldb_import' <<< "$o" || { echo "STOP afldb_import cannot log in (exit $rc): imports, promotion of submissions and admin edits do not work; owner"; return 1; }
      echo "M119 RESULT WRITER OPEN: afldb_import logs in with the connection of .env; nothing was written";;
    *) echo "STOP usage: writer refused|open"; return 1;; esac
}
m119_in_backup() { # CHECKOUT ENVFILE PARENT (C8: called inside the bracket only): the inventory, then a backup at the 118 state, or ALREADY APPLIED at the 119 state (a re-sit)
  m119_inventory "$1" || return 1
  m119_classify "$2" || return 1
  if [ "$M_STATE" = 119 ]; then echo "PASS the 119 state (verified above)"; M_RES="ALREADY APPLIED: an earlier sitting's row 5a applied 119; no backup and no apply: continue with row 5b, then P3"; return 0; fi
  [ "$M_STATE" = 118 ] || { echo "STOP the database is neither the 118 nor the 119 state (it reads as '$M_STATE'): nothing was changed; owner"; return 1; }
  m119_backup "$1" "$2" "$3" || return 1
  M_RES="BACKUP PASS: next, in this sitting and within 60 minutes of the dump: row 5a apply <PREP> <HOLD_ID> <the directory above>"
}
m119_row_backup() { # CHECKOUT ENVFILE PARENT: C8: inside the A-prime bracket, m119_in_backup; the RESULT line only after the bracket closed
  local rc=0; M_RES=
  m119_bracket_open "$1" || { [ "$M_BRK" != open ] || m119_bracket_close "$1"; return 1; }
  m119_in_backup "$1" "$2" "$3" || rc=1
  m119_bracket_close "$1" || rc=1
  m119_result "$rc" "$1"
}
m119_result() { # RC CHECKOUT [CHECK...]: the last thing a row does (C8 r6, review A06): the final checks, then the RESULT line, and nothing after it
  local rc=$1 c=$2; shift 2
  if [ "$rc" = 0 ] && [ -n "$M_RES" ]; then
    { [ $# = 0 ] || "$@"; } && m119_refs_assert "$c" || rc=1
  fi
  [ -n "$M_RES" ] || return 1
  [ "$rc" = 0 ] || { echo "RECORD the database part had passed: $M_RES"; echo "STOP a check after it did not pass (above), so there is no RESULT; read the ledger with verify before anything else"; return 1; }
  echo "M119 RESULT $M_RES"
}
m119_row_apply() { # CHECKOUT ENVFILE BACKUP_DIR [HOOK]: C8: inside the A-prime bracket, the inventory again, then the apply; the RESULT line only after the bracket closed
  local rc=0; M_RES=
  m119_bracket_open "$1" || { [ "$M_BRK" != open ] || m119_bracket_close "$1"; return 1; }
  { m119_inventory "$1" && m119_apply "$1" "$2" "$3" "${4:-}"; } || rc=1
  m119_bracket_close "$1" || rc=1
  m119_result "$rc" "$1" r1_at_cand "$1" "$M_CAND"
}
# --- end of the CAND5 migration 119 operations

# --- C8 excluded migration (24 Dec 2026, fix A-prime): byte-identical in r1-m119-migrate.sh and r1-ready.sh
# main carries a migration CAND does not ship. The release excludes EXACTLY one, pinned by name, Git blob and sha256: the migration
# delta CAND..REF (git diff-tree -r --name-status, src/db/migrations) must be exactly the one line `A <path>` with these bytes. Any
# other difference STOPs and is never accepted: a 121 (or any migration) merged to main after C8, a missing, renamed or deleted
# migration, a changed 119 or earlier file, a 120 with other bytes. A different exclusion is new bytes: a new SREV4, manifest and review.
R1_X_NAME=120_data_issue_adjudications.sql; R1_X_PATH=src/db/migrations/120_data_issue_adjudications.sql
R1_X_BLOB=db11d48da3a8aecf12cda86f2fc5fe796e320131; R1_X_SHA=8b28942ea99337c9a753de7f8bf551ef4dd8ce39779619b8129fb207021b4ccf   # 120 at main 85b96b41 onwards (cycle-20261223b/351)
r1_excluded() { # CHECKOUT CAND REF: 0 only when REF is a commit that descends from CAND and CAND..REF changes src/db/migrations by exactly the excluded migration
  local r d b s
  r=$(git -C "$1" rev-parse --verify --quiet "$3^{commit}") || { echo "STOP $3 is not a commit in $1; nothing was changed"; return 1; }
  git -C "$1" merge-base --is-ancestor "$2" "$r" 2> /dev/null || { echo "STOP CAND $2 is not an ancestor of $r; nothing was changed"; return 1; }
  d=$(git -C "$1" diff-tree -r --no-renames --name-status "$2" "$r" -- src/db/migrations 2> /dev/null) || { echo "STOP git diff-tree CAND..${r:0:12} failed; nothing was changed"; return 1; }
  [ "$d" = $'A\t'"$R1_X_PATH" ] || { echo "STOP the migration delta CAND..${r:0:12} is not exactly the one excluded migration (A $R1_X_PATH); it is:"; printf '%s\n' "${d:-(empty)}" | head -n 20 | sed 's/^/  /'
    echo "  nothing was changed; a migration added to, removed from or changed on main since C8 needs a new reviewed revision (owner)"; return 1; }
  b=$(git -C "$1" rev-parse --verify --quiet "$r:$R1_X_PATH") || b=none
  s=$(git -C "$1" cat-file blob "$r:$R1_X_PATH" 2> /dev/null | sha256sum | cut -c1-64) || s=unreadable
  [ "$b" = "$R1_X_BLOB" ] && [ "$s" = "$R1_X_SHA" ] || { echo "STOP $R1_X_NAME at ${r:0:12} is blob $b sha256 $s, not the pinned blob $R1_X_BLOB sha256 $R1_X_SHA; nothing was changed"; return 1; }
  echo "PASS the migration delta CAND..${r:0:12} is exactly the excluded A $R1_X_NAME (blob ${R1_X_BLOB:0:12}, sha256 ${R1_X_SHA:0:12}): this release does not ship it"
}
# --- end of the C8 excluded migration

# --- C8 fix A-prime bracket (24 Dec 2026; r1-m119-migrate.sh only; docs/v2/evidence/cycle-20261224/351/C8-CHANGE-RECORD.md)
# Why: the runner's inventory takes refs/remotes/origin/main as its base and refuses every base migration the checkout lacks (CAND-M
# tools/db/migration-safety.ts:133-137, :287-289; tools/db/migrate.ts:240-250, no override). P2 leaves origin/main = PREP = main on the
# day, which carries the excluded 120, so without this bracket A1 and A2 STOP (cycle-20261223b/351/MIGRATION-120-VS-CANDM.md section 1).
# Open (backup and apply only, after r1_at_cand and m119_bytes): repair an interrupted bracket of an earlier run; require origin/main =
# PREP (the section 0a value P2 verified); r1_excluded CAND PREP; then ONE atomic `git update-ref --stdin` transaction creates
# refs/remotes/r1-hold/prep = PREP (it must not exist) and moves refs/remotes/origin/main PREP -> CAND (old value checked). The base is
# then CAND, the release's own migration set, and PREP stays visible as an unmerged ref, so a colliding 119/120 on PREP or on any other
# ref is still refused by the inventory AND the runner. The runner, every migration and database check, the backup and the apply are
# unchanged. Only these two refs of the production checkout change, for the row's duration: never HEAD, the index, the working tree,
# the remote or the database.
# Close (always, after a PASS or a STOP; from main's EXIT trap after SIGHUP, SIGINT, SIGTERM (each trapped to an exit), an errexit, or
# a write to a dead session (an ssh drop or Ctrl-C on `| ssh ... bash -s`: SIGPIPE/EPIPE). The trap turns errexit off and ignores SIGPIPE,
# and when its first write fails it sends the rest of its output to /dev/null, so the close runs even with no session (review RR M-1,
# C8 r2)): origin/main must be CAND or PREP (a
# fetch during the row puts it back at PREP) and the hold PREP; one transaction sets origin/main to PREP and deletes the hold; then
# m119_refs_assert: origin/main = PREP and no ref under refs/remotes/r1-hold/. Only then does a row print its RESULT line.
# Repair (SIGKILL, power loss, or a close that failed; C8 r6): the next backup or apply, under the exclusive lock, restores the refs only when the
# hold is the verified PREP and origin/main is CAND or PREP, in one conditional transaction. Any other combination keeps both refs and STOPs.
# Widening (review RR3 MED-2): with base CAND every ref pointing into CAND..PREP counts as unmerged; a head left at a commit whose
# migration file differs from PREP's (120 at b2677109) makes the inventory and the runner STOP (duplicate-name). That fails safe;
# r1-ready.sh (row 0, and before the tag move) checks it before the sitting.
# One row 5a at a time: m119_lock, taken by main before its first look at the checkout and held to the end of the process.
M_CAND=; M_PREP=; M_BRK=closed; M_RES=; M_HOLD=refs/remotes/r1-hold/prep; M_OM=refs/remotes/origin/main
m119_ref() { git -C "$1" rev-parse --verify --quiet "$2" 2> /dev/null || echo none; }   # CHECKOUT REF: the ref's value, or none
m119_holds() { git -C "$1" for-each-ref --format='%(refname)' refs/remotes/r1-hold/ 2> /dev/null | paste -sd' '; }   # CHECKOUT: every ref under refs/remotes/r1-hold/
m119_refs_assert() { # CHECKOUT: read-only: origin/main = M_PREP and no ref under refs/remotes/r1-hold/
  local om hs
  om=$(m119_ref "$1" "$M_OM"); hs=$(m119_holds "$1")
  [ "$om" = "$M_PREP" ] && [ -z "$hs" ] || { echo "STOP the refs are not restored: $M_OM = $om (want PREP $M_PREP), refs/remotes/r1-hold/: ${hs:-none}; owner (the next backup or apply repairs an interrupted bracket)"; return 1; }
  echo "PASS refs: $M_OM = PREP $M_PREP, no ref under refs/remotes/r1-hold/"
}
m119_lock() { # CHECKOUT: one row 5a at a time (C8 r6, review A04): an exclusive lock on fd 7, from before the first look to the end of the process
  # Every child inherits fd 7, so the lock is free only when an earlier run AND whatever it started (the dump, the runner, psql) have ended: having it is the
  # proof, needed before a repair, that no earlier run is alive. It is released by the kernel, also after SIGKILL. A reboot ends both.
  local g l
  g=$(git -C "$1" rev-parse --absolute-git-dir 2> /dev/null) && [ -d "$g" ] || { echo "STOP $1 has no Git directory; nothing was changed"; return 1; }
  l=$g/r1-m119.lock
  [ ! -L "$l" ] && { [ ! -e "$l" ] || [ -f "$l" ]; } || { echo "STOP $l is not a plain file; nothing was changed; owner"; return 1; }
  { exec 7>> "$l"; } 2> /dev/null || { echo "STOP cannot open $l; nothing was changed; owner"; return 1; }
  flock -n 7 || { echo "STOP another row 5a is still running on this host (it, or something it started, holds $l), also if its session was lost: wait until it has ended, never kill it; this run changed nothing"; return 1; }
  [ "$(stat -Lc %d:%i "/proc/$$/fd/7")" = "$(stat -c %d:%i "$l")" ] || { echo "STOP $l was replaced after it was opened; nothing was changed; owner"; return 1; }
  echo "PASS no other row 5a is running (exclusive lock $l)"
}
m119_bracket_open() { # CHECKOUT: repair, then require origin/main = PREP and the pinned delta, then open (M_BRK=open)
  local c=$1 om h hs
  [[ $M_CAND =~ ^[0-9a-f]{40}$ && $M_PREP =~ ^[0-9a-f]{40}$ ]] && [ "$M_CAND" != "$M_PREP" ] || { echo "STOP bracket: CAND and PREP must be two different 40-hex commits; nothing was changed"; return 1; }
  hs=$(m119_holds "$c"); om=$(m119_ref "$c" "$M_OM")
  [ -z "$hs" ] || [ "$hs" = "$M_HOLD" ] || { echo "STOP unexpected ref(s) under refs/remotes/r1-hold/: $hs; nothing was changed; owner"; return 1; }
  if [ -n "$hs" ]; then
    # C8 r6 (review A03): only two states are known to come from an interrupted run of THIS sitting: the hold is the verified PREP, and origin/main is CAND
    # (stopped inside the bracket) or PREP (the row's checkout was fetched meanwhile). All of it is proved before a ref is touched; anything else keeps both.
    h=$(m119_ref "$c" "$M_HOLD")
    if [ "$h" != "$M_PREP" ] || { [ "$om" != "$M_CAND" ] && [ "$om" != "$M_PREP" ]; }; then
      echo "STOP unexplained refs: $M_OM = $om, $M_HOLD = $h; an interrupted run of this sitting leaves the hold at PREP $M_PREP and $M_OM at CAND or PREP; both refs are kept as they are; owner (RUNBOOK section 4a)"; return 1; fi
    r1_excluded "$c" "$M_CAND" "$h" || { echo "STOP the held commit does not pass the exclusion check, so nothing was repaired; both refs are kept; owner"; return 1; }
    printf 'update %s %s %s\ndelete %s %s\n' "$M_OM" "$M_PREP" "$om" "$M_HOLD" "$h" | git -C "$c" update-ref --stdin -m 'r1-m119 bracket repair' \
      || { echo "STOP an interrupted bracket could not be repaired (git update-ref refused; nothing was changed); owner"; return 1; }
    echo "REPAIR an interrupted bracket of an earlier run: $M_OM $([ "$om" = "$M_CAND" ] && echo "CAND -> PREP $M_PREP (the held value)" || echo "was PREP already"), $M_HOLD deleted"
    om=$(m119_ref "$c" "$M_OM")
  fi
  [ "$om" = "$M_PREP" ] || { echo "STOP $M_OM is $om, not PREP $M_PREP (the section 0a value P2 verified); nothing was changed; owner"; return 1; }
  r1_excluded "$c" "$M_CAND" "$M_PREP" || return 1
  M_BRK=open   # before the transaction (review RR L-1): a signal during it then still reaches the close; a refused open closes as "nothing to restore"
  printf 'create %s %s\nupdate %s %s %s\n' "$M_HOLD" "$M_PREP" "$M_OM" "$M_CAND" "$M_PREP" | git -C "$c" update-ref --stdin -m 'r1-m119 bracket open' \
    || { echo "STOP the bracket could not be opened (git update-ref refused; one transaction, so nothing was changed)"; return 1; }
  [ "$(m119_ref "$c" "$M_OM")" = "$M_CAND" ] && [ "$(m119_ref "$c" "$M_HOLD")" = "$M_PREP" ] || { echo "STOP the bracket refs do not read back as opened"; return 1; }
  echo "BRACKET OPEN $M_OM PREP ${M_PREP:0:12} -> CAND ${M_CAND:0:12}; PREP held as $M_HOLD (an unmerged ref: it stays in the collision check)"
}
m119_bracket_close() { # CHECKOUT: restore origin/main = PREP and delete the hold (origin/main may be CAND or, after a fetch, PREP), then m119_refs_assert
  local c=$1 om h hs
  om=$(m119_ref "$c" "$M_OM"); hs=$(m119_holds "$c"); h=$(m119_ref "$c" "$M_HOLD")
  if [ "$hs" = "$M_HOLD" ] && [ "$h" = "$M_PREP" ] && { [ "$om" = "$M_CAND" ] || [ "$om" = "$M_PREP" ]; }; then
    [ "$om" != "$M_PREP" ] || echo "RECORD $M_OM was already back at PREP (a fetch during the row)"
    printf 'update %s %s %s\ndelete %s %s\n' "$M_OM" "$M_PREP" "$om" "$M_HOLD" "$M_PREP" | git -C "$c" update-ref --stdin -m 'r1-m119 bracket close' \
      || { M_BRK=stuck; echo "STOP the bracket could not be closed (git update-ref refused): $M_OM = $om, $M_HOLD = $h; owner (the next backup or apply repairs it)"; return 1; }
  elif [ -n "$hs" ] || [ "$om" != "$M_PREP" ]; then
    M_BRK=stuck; echo "STOP the bracket cannot be closed safely: $M_OM = $om, refs/remotes/r1-hold/: ${hs:-none} ($h); want the hold = PREP ${M_PREP:0:12} and $M_OM CAND or PREP; nothing more was changed; owner"; return 1
  fi
  m119_refs_assert "$c" || { M_BRK=stuck; return 1; }
  M_BRK=closed
}
m119_bracket_trap() { # CHECKOUT: main's EXIT trap: close a bracket that an abnormal exit (SIGHUP, SIGINT, SIGTERM, SIGPIPE, errexit) left open
  [ "$M_BRK" = open ] || return 0
  set +e; trap '' PIPE   # review RR M-1: under main's errexit a failed write to a dead session (EPIPE) would end the trap here, refs open
  echo "TRAP the row ended with the bracket open: closing it" 2> /dev/null || exec > /dev/null 2>&1   # dead session: the close runs silently
  m119_bracket_close "$1" || exit 1
}
# --- end of the C8 fix A-prime bracket

# The sitting date. PENDING until the owner (Stu) approves a sitting date and window; row 5a then STOPs before the lease and before
# anything is read. A value is new bytes: a new tested commit, a new manifest pin and a new review. Never an argument or an environment variable.
SITTING_DATE='PENDING'      # the approved sitting date, Australia/Melbourne, YYYY-MM-DD; PENDING until Stu approves a sitting date and window (owner input)

main() {
set -euo pipefail; export LC_ALL=C; umask 077
trap 'echo "STOP line $LINENO: $BASH_COMMAND"' ERR
M_NODE=/home/arm/.nvm/versions/node/v22.23.2/bin/node; export PATH=/home/arm/.nvm/versions/node/v22.23.2/bin:$PATH
CHK=/home/arm/projects/afldb; ENVF=/home/arm/projects/afldb/.env; BK=/home/arm/backups; M_BK=$BK
CAND=3439bb3f3c5ebb369deb05b47315a0f8be7c8310
MODE=${1:-}
{ [ "$(hostname)" = afldb-prod ] && [ "$(id -un)" = arm ]; } || { echo "STOP not afldb-prod as arm: refused"; exit 2; }
echo "== R1 M119 ${MODE:-?} $(date -u +%FT%TZ)"
case $MODE in
  backup)
    PREP=${2:?PREP}; HOLD_ID=${3:?HOLD_ID}
    [[ $PREP =~ ^[0-9a-f]{40}$ ]] || { echo "STOP <PREP> must be the 40-hex value RUNBOOK section 0a printed as PREP VERIFIED; nothing was read or changed"; exit 2; }
    r1_sitting_date "$SITTING_DATE" || exit 1
    afldb_lease "$HOLD_ID" || exit 1
    m119_lock "$CHK" || exit 1
    r1_at_cand "$CHK" "$CAND" || exit 1
    m119_bytes "$CHK" "$CAND" || exit 1
    m119_need_guard "$ENVF" || exit 1
    M_CAND=$CAND; M_PREP=$PREP; trap 'm119_bracket_trap "$CHK"' EXIT; trap 'exit 129' HUP; trap 'exit 130' INT; trap 'exit 143' TERM
    m119_row_backup "$CHK" "$ENVF" "$BK" || exit 1;;
  apply)
    PREP=${2:?PREP}; HOLD_ID=${3:?HOLD_ID}; BD=${4:?BACKUP_DIR}
    [[ $PREP =~ ^[0-9a-f]{40}$ ]] || { echo "STOP <PREP> must be the 40-hex value RUNBOOK section 0a printed as PREP VERIFIED; nothing was read or changed"; exit 2; }
    r1_sitting_date "$SITTING_DATE" || exit 1
    afldb_lease "$HOLD_ID" || exit 1
    m119_lock "$CHK" || exit 1
    r1_at_cand "$CHK" "$CAND" || exit 1
    m119_bytes "$CHK" "$CAND" || exit 1
    m119_need_guard "$ENVF" || exit 1
    M_CAND=$CAND; M_PREP=$PREP; trap 'm119_bracket_trap "$CHK"' EXIT; trap 'exit 129' HUP; trap 'exit 130' INT; trap 'exit 143' TERM
    m119_row_apply "$CHK" "$ENVF" "$BD" "m119_last_look $HOLD_ID $ENVF" || exit 1;;
  verify)
    r1_sitting_date "$SITTING_DATE" || exit 1
    m119_state "$ENVF" 119 || exit 1
    echo "M119 RESULT VERIFIED: the 119 state, read-only; nothing was changed";;
  writer)
    m119_writer "$ENVF" "${2:-}" || exit 1;;
  *) echo "usage: writer refused|open | backup <PREP> <HOLD_ID> | apply <PREP> <HOLD_ID> <BACKUP_DIR> | verify"; exit 2;;
esac
}
if [ "${R1_LIB_ONLY:-0}" = 1 ]; then return 0 2>/dev/null || exit 0; fi
main "$@" < /dev/null
