#!/usr/bin/env bash
# C8 r9 FORM (31 Dec 2026; answers to review part 2; engineering only: nothing is approved by it; UNDATED; PREPARED, NOT RUN): predecessor this file at SREV4 7245b1bc. Changes: the serving lock, held from before the guard is read until the promote has ended; the guard's marker may name an earlier lift or takeover.
# C8 r7 FORM (30 Dec 2026; answers to review part 1, finding A11; engineering only: nothing is approved by it; UNDATED; PREPARED, NOT RUN): predecessor this file at SREV4 19d62434.
# Changes: the promote needs the writer guard of row 5g (m119_guard, in the shared migration 119 block); nothing else.
# D4 SUCCESSOR FORM (1 Dec 2026; owner decision D4: CAND 18a018d6 replaces the stale candidate 17822b29; PREPARED, NOT RUN, NOT APPROVED): predecessor docs/v2/evidence/backlog-20261121/r6-20261125/review-fixes-r12-20261129/successor/r1-p4-gate-promote.sh at 18a018d6, sha256 1f07eb8fd9d0743c59b18665ac4d48041bf80a1fd37083ed46e6a3861180a822.
# Roles: PREP/main = origin/main = afldb-gate-reviewed^{} ON THE DAY, read and verified by RUNBOOK section 0a and never a packet literal (it was 1175f212, then d28d7160, on 2 Dec); never a release target); CAND = 3439bb3f3c5ebb369deb05b47315a0f8be7c8310 (release id prefix 3439bb3f3c5e-); OLD = 17822b29e6de... (the stale candidate, now refused here); SERVE/CUR = 7d92042fd110-XWruOm_9nLCSMY8nGPqYU (serving, rollback target).
# Executable changes: NEW_ID pattern is ^18a018d6c086-...; the hard-coded 24 Nov cutoff is replaced by the literals CUTOFF_LOCAL and RESTART_BY_LOCAL (both PENDING: P4 refuses to run until the owner approves a window and a reviewed re-pin fills them in), validated by p4_cutoff and compared by p4_before_cutoff (both defined before the R1_LIB_ONLY seam, which is new); new check that the checkout HEAD is exactly CAND and clean (before the lease); the final message names RESTART_BY_LOCAL. The r12 use lease block is byte-identical to the predecessor.
# D4 AMENDED FORM (2 Dec 2026; the owner amended D4: CAND a21eeb05, PR #8 = 18a018d6 plus the test typings fix, replaces 18a018d6; PREPARED, NOT RUN, NOT APPROVED): predecessor this file at SREV4 f83c19cc. Amended changes: the shared D4 amended checks block; HEAD and clean via r1_at_cand (`git status` exit 0 with empty porcelain); RESTART_BY_LOCAL at most 30 minutes after CUTOFF_LOCAL.
# ASTRA R1 FORM (2 Dec 2026, Astra's review of afe99c12, LOW R2-008; PREPARED, NOT RUN, NOT APPROVED): before the checkout check and the lease, P4 requires today's Australia/Melbourne date to be the date of CUTOFF_LOCAL (r1_sitting_date, real zone data), so a leftover unpromoted a21eeb05c18f-* build cannot be promoted on another day.
# DATED FORM (2026-12-02; owner sitting date 2026-12-02; PREPARED, NOT RUN, NOT APPROVED): predecessor this file at SREV4 1ccc333f. Changes: CUTOFF_LOCAL='2026-12-02 22:00', RESTART_BY_LOCAL='2026-12-02 22:05'; the role comment (PREP is read and verified on the day by RUNBOOK section 0a, never a literal). No other code change.
# CAND5 RE-PIN FORM (8 Dec 2026; owner decision D-R1: CAND 24a21815 replaces a21eeb05; UNDATED; PREPARED, NOT RUN, NOT APPROVED): predecessor this file at SREV4 3ba4f3ea. Changes: the CAND literal and the NEW_ID prefix; CUTOFF_LOCAL and RESTART_BY_LOCAL back to 'PENDING'; the shared CAND5 migration 119 state block and, directly after the lease, a STOP unless the database is in the 119 state (RUNBOOK row 5a; reviewer F-004); the lease and checks-block comments.
# CAND-M RE-PIN FORM (22 Dec 2026; owner decision D-R1b: CAND 3439bb3f replaces 24a21815; UNDATED; PREPARED, NOT RUN, NOT APPROVED): predecessor this file at SREV4 0da4fe66. Changes: the CAND literal and the NEW_ID prefix 3439bb3f3c5e-; the shared migration 119 state block also reads and pins the ledger names digest (118 state e3ffb49e..., 119 state e8692e64...); comments name CAND-M.
# R6 r12 SUCCESSOR FORM (29 Nov 2026, Astra release case 3; OPEN pending Astra's re-review): r1-p4-gate-promote.sh of release-17822b29, the original
# (sha256 3a8a2f386ec7b52782a353d09d190556977401258f1a2ca4825c3335530c6fb9, docs/v2/evidence/release-17822b29-20261124/scripts/, byte-identical and still in the approved packet
# b4e9e584) plus the use lease below. It runs only inside an ACTIVE r12 access hold, named by HOLD_ID (its last argument).
# Release 3439bb3f (D4 successor), block P4: host-gate (never --strict, never --skip-host-gate) then promote --attended. PRODUCTION, as arm.
# Only with the owner present and ready to restart, and not after the PROMOTION CUTOFF: the literal CUTOFF_LOCAL below
# (Australia/Melbourne wall time), PENDING until the owner approves a sitting date and window. Promote moves current/previous by rename(2) only; it does not restart. The running service keeps the release it
# started in (systemd resolved WorkingDirectory=/home/arm/afldb-releases/current once, at start; P1), so nothing served changes until
# the owner's RESTART, which then starts `node deploy/server-cluster.mjs` inside releases/<NEW_ID>, i.e. the 3439bb3f supervisor (the same deploy/server-cluster.mjs blob as 17822b29).
# No .env change in this release (revalidation names already 1/1 since Sunday).
# The cutoff rule, everywhere: promotion is permitted up to and including CUTOFF_LOCAL at :00.000 and refused from 1 ms after it. It is
# enforced three times, the last one by the tool that moves the links:
#   1. here, first (cheap refusal): now in milliseconds must be <= CUTOFF * 1000;
#   2. `release.mjs host-gate --not-after CUTOFF` (read-only) must exit 0 AND print exactly one line
#      "release: PROMOTION DEADLINE ENFORCED not-after=<CUTOFF> not-reached". A release.mjs that predates the option stores it
#      and prints no such line (it would also ignore it on promote), so P4 STOPs before promote: fail closed on an old tool;
#   3. `release.mjs promote <NEW_ID> --attended --not-after CUTOFF` re-reads the clock inside the links lock, after the release
#      hashing, the live-service check and its own host gate, immediately before the two renames. Past the cutoff there it
#      refuses: no link moves and events.log is not written. P4 then confirms both links are unchanged and STOPs.
# Writes: the two links and one events.log line, by promote only. Everything before promote is read-only.
# r12: the access hold, enforced the same way and by the same tool: P4 holds the use lease; host-gate --access-hold HOLD_ID must
# print exactly "release: ACCESS HOLD ENFORCED hold-id=<HOLD_ID> active" (a release.mjs that predates r12 prints no such line, so
# P4 STOPs before promote; CAND 3439bb3f's release.mjs carries it (owner decision D4: deploy/release.mjs is a D4 path), the stale 17822b29's predates it); promote --access-hold HOLD_ID takes the
# lease itself and re-checks the hold inside the links lock after the deadline check, immediately before the two renames.
# Run (r14, Astra r13 MED 2): only as RUNBOOK section 4's P4 row prints it, from "$SUCC4", which the RUNBOOK section 0 successor block
# sets only on SUCC4 VERIFIED; a bare r1-p4-gate-promote.sh in the staged scripts/ directory is the HISTORICAL P4, which reads only
# its first argument and promotes without --access-hold (a HOLD_ID given to it protects nothing):
#   tr -d '\r' < "$SUCC4/r1-p4-gate-promote.sh" | C:/Windows/System32/OpenSSH/ssh.exe -o BatchMode=yes afldb bash -s -- <NEW_ID> <HOLD_ID>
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

# The promotion window. BOTH literals are PENDING until the owner (Stu) approves a sitting date and window; P4 then STOPs before any
# check or write ("production unchanged"). A value is new bytes: a new tested commit, a new manifest pin and a new review. Never an
# argument or an environment variable.
CUTOFF_LOCAL='PENDING'      # promotion cutoff, Australia/Melbourne wall time YYYY-MM-DD HH:MM; PENDING until Stu approves a sitting date and window (owner input). A value means new bytes, a new tested commit, a new manifest pin and a new review. Never an argument or environment variable.
RESTART_BY_LOCAL='PENDING'  # the restart deadline printed to the owner (cutoff + 5 min in the 24 Nov plan); PENDING likewise

p4_cutoff() { # LITERAL [LABEL]: prints the epoch seconds of that Australia/Melbourne wall time; returns 1 and prints a STOP line otherwise
  local lit=$1 label=${2:-promotion cutoff} s back z
  local re='^20[0-9]{2}-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01]) ([01][0-9]|2[0-3]):[0-5][0-9]$'
  [ "$lit" != PENDING ] || { echo "STOP $label PENDING: no sitting date or window is approved (owner input); do not promote; production unchanged"; return 1; }
  [[ $lit =~ $re ]] || { echo "STOP $label '$lit' is not YYYY-MM-DD HH:MM (Australia/Melbourne wall time); do not promote; production unchanged"; return 1; }
  s=$(TZ=Australia/Melbourne date -d "$lit" +%s 2> /dev/null) || s=
  [[ $s =~ ^[0-9]{10}$ ]] || { echo "STOP $label '$lit' cannot be read as an Australia/Melbourne time; do not promote; production unchanged"; return 1; }
  back=$(TZ=Australia/Melbourne date -d "@$s" '+%Y-%m-%d %H:%M' 2> /dev/null) || back=
  [ "$back" = "$lit" ] || { echo "STOP $label '$lit' is not a real Australia/Melbourne time (it reads back as '$back'); do not promote; production unchanged"; return 1; }
  # without zoneinfo, TZ=Australia/Melbourne silently means UTC and the round trip above still agrees: require the real zone's abbreviation
  z=$(TZ=Australia/Melbourne date -d "@$s" +%Z 2> /dev/null) || z=
  [ "$z" = AEDT ] || [ "$z" = AEST ] || { echo "STOP $label '$lit': this host has no Australia/Melbourne zone data (zone reads '$z'); do not promote; production unchanged"; return 1; }
  echo "$s"
}
p4_before_cutoff() { # CUTOFF_S NOW_MS: 0 iff NOW_MS <= CUTOFF_S*1000 (permitted at hh:mm:00.000, refused 1 ms later)
  [[ $1 =~ ^[0-9]{10}$ && $2 =~ ^[0-9]{13}$ ]] || return 2
  [ "$2" -le "${1}000" ]
}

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
main() {
set -euo pipefail; export LC_ALL=C
trap 'echo "STOP line $LINENO: $BASH_COMMAND"' ERR
N=/home/arm/.nvm/versions/node/v22.23.2/bin/node; export PATH=/home/arm/.nvm/versions/node/v22.23.2/bin:$PATH
CHK=/home/arm/projects/afldb; ROOT=/home/arm/afldb-releases; cd "$CHK"
CUR=7d92042fd110-XWruOm_9nLCSMY8nGPqYU; PREV=c8d4202a4cb3-aATnIlFOIQjq2z5oDdoHC
CAND=3439bb3f3c5ebb369deb05b47315a0f8be7c8310
NEW_ID=${1:?NEW_ID}; [[ $NEW_ID =~ ^3439bb3f3c5e-[A-Za-z0-9_-]{1,64}$ ]]; HOLD_ID=${2:?HOLD_ID}
{ [ "$(hostname)" = afldb-prod ] && [ "$(id -un)" = arm ]; } || { echo "STOP not afldb-prod as arm: refused"; exit 2; }
CUTOFF=$(p4_cutoff "$CUTOFF_LOCAL") || { printf '%s\n' "$CUTOFF"; exit 1; }
RESTART_BY=$(p4_cutoff "$RESTART_BY_LOCAL" "restart deadline") || { printf '%s\n' "$RESTART_BY"; exit 1; }
[ "$RESTART_BY" -gt "$CUTOFF" ] || { echo "STOP restart deadline $RESTART_BY_LOCAL is not after the promotion cutoff $CUTOFF_LOCAL: do not promote; production unchanged"; exit 1; }
[ $((RESTART_BY - CUTOFF)) -le 1800 ] || { echo "STOP restart deadline $RESTART_BY_LOCAL is more than 30 min after the promotion cutoff $CUTOFF_LOCAL: do not promote; production unchanged"; exit 1; }
r1_sitting_date "${CUTOFF_LOCAL%% *}" || { echo "STOP P4 runs only on the approved sitting date (the date of CUTOFF_LOCAL): do not promote; production unchanged"; exit 1; }   # Astra r1 (R2-008)
r1_at_cand "$CHK" "$CAND" || { echo "STOP checkout is not a clean CAND 3439bb3f (or git status failed): do not promote; production unchanged"; exit 1; }
afldb_lease "$HOLD_ID" || exit 1
r1_serving_lock "$ROOT" "$(id -u)" make 0 || { echo "STOP do not promote; production unchanged"; exit 1; }   # C8 r9 (R8-03): never beside a rollback, a clear or a lift
m119_state "$CHK/.env" 119 || { echo "STOP the database is not in the 119 state (RUNBOOK row 5a has not passed): do not promote; production unchanged"; exit 1; }   # CAND5 re-pin (reviewer F-004): CAND is built at migration head 119
m119_guard "$CHK/.env" before-promote || { echo "STOP the writer guard is not in force (review A11): do not promote; production unchanged"; exit 1; }
NOW_MS=$(date +%s%3N); [[ $NOW_MS =~ ^[0-9]{13}$ ]]
p4_before_cutoff "$CUTOFF" "$NOW_MS" || { echo "STOP past the promotion cutoff ($CUTOFF_LOCAL Australia/Melbourne): do not promote; production unchanged; reschedule"; exit 1; }
echo "== R1 P4 host-gate $(date -u +%FT%TZ)"
[ "$(readlink "$ROOT/current")" = "releases/$CUR" ]; [ "$(readlink "$ROOT/previous")" = "releases/$PREV" ]
ENF="release: PROMOTION DEADLINE ENFORCED not-after=$CUTOFF not-reached"
ENFH="release: ACCESS HOLD ENFORCED hold-id=$HOLD_ID active"
HG=$("$N" deploy/release.mjs host-gate --not-after "$CUTOFF" --access-hold "$HOLD_ID" 2>&1) \
  || { printf '%s\n' "$HG"; echo "STOP host gate refused (host state, or the promotion cutoff has passed): do not promote; production unchanged"; exit 1; }
printf '%s\n' "$HG"
[ "$(grep -Fxc -- "$ENF" <<< "$HG")" = 1 ] \
  || { echo "STOP this release.mjs does not enforce the promotion deadline (host-gate did not print '$ENF'): do not promote; production unchanged"; exit 1; }
[ "$(grep -Fxc -- "$ENFH" <<< "$HG")" = 1 ] \
  || { echo "STOP this release.mjs does not enforce the access hold (host-gate did not print '$ENFH'): do not promote; production unchanged"; exit 1; }
echo "== R1 P4 promote $(date -u +%FT%TZ)"
"$N" deploy/release.mjs promote "$NEW_ID" --attended --not-after "$CUTOFF" --access-hold "$HOLD_ID" || { rc=$?
  if [ "$(readlink "$ROOT/current")" = "releases/$CUR" ] && [ "$(readlink "$ROOT/previous")" = "releases/$PREV" ]; then
    echo "STOP promote refused (exit $rc): links unchanged (current=$CUR previous=$PREV); production unchanged; do not restart"
  else echo "STOP promote failed (exit $rc) and the links are current=$(readlink "$ROOT/current") previous=$(readlink "$ROOT/previous"): do not restart; inspect"; fi
  exit 1; }
[ "$(readlink "$ROOT/current")" = "releases/$NEW_ID" ]; [ "$(readlink "$ROOT/previous")" = "releases/$CUR" ]; echo "PASS links current=$NEW_ID previous=$CUR"
tail -n 1 "$ROOT/events.log"
systemctl show afldb -p InvocationID -p ActiveEnterTimestamp -p MainPID
echo "process cwd (still the old release until the restart): $(readlink /proc/"$(systemctl show afldb -p MainPID --value)"/cwd)"
echo "P4 RESULT PROMOTED $(date -u +%FT%TZ): OWNER NOW: RESTART under the hold, as root in the admin session: afldb-phase4.sh use --hold-id $HOLD_ID -- systemctl restart afldb (r12 block adm-use-restart; runbook section 4.2), no later than $RESTART_BY_LOCAL (Australia/Melbourne)"
}
if [ "${R1_LIB_ONLY:-0}" = 1 ]; then return 0 2>/dev/null || exit 0; fi
main "$@" < /dev/null
