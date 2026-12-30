#!/usr/bin/env bash
# C8 r5 FORM (30 Dec 2026; UNDATED; PREPARED, NOT RUN, NOT APPROVED): predecessor this file at SREV4 f60ee471. One changed line, the same in r1-p5-accept.sh and r1-rollback.sh: the private tool directory is used by its physical path (a symbolic link in it would make CAND's release.mjs do nothing and exit 0).
# D4 SUCCESSOR FORM (1 Dec 2026; owner decision D4: CAND 18a018d6 replaces the stale candidate 17822b29; PREPARED, NOT RUN, NOT APPROVED): predecessor docs/v2/evidence/backlog-20261121/r6-20261125/review-fixes-r12-20261129/successor/r1-p5-accept.sh at 18a018d6, sha256 1b713f535a6fc619a96a12c261e3c623d30b19b01cf3ce84b4ee4e7bd3c39772.
# Roles: PREP/main = origin/main = afldb-gate-reviewed^{} ON THE DAY, read and verified by RUNBOOK section 0a and never a packet literal (it was 1175f212, then d28d7160, on 2 Dec); never a release target); CAND = 3439bb3f3c5ebb369deb05b47315a0f8be7c8310 (release id prefix 3439bb3f3c5e-); OLD = 17822b29e6de... (the stale candidate, prefix 17822b29e6de-, now refused here); SERVE/CUR_OLD = 7d92042f (serving before the restart, rollback target; CUR_OLD/OLD_BUILD below name that release).
# Executable changes: the NEW_ID pattern (^18a018d6c086-...) and the PASS 3 message naming the candidate; SUP_NEW unchanged (deploy/server-cluster.mjs is one blob at 17822b29 and 18a018d6). The r12 use lease block is byte-identical to the predecessor.
# D4 AMENDED FORM (2 Dec 2026; the owner amended D4: CAND a21eeb05, PR #8 = 18a018d6 plus the test typings fix, replaces 18a018d6; PREPARED, NOT RUN, NOT APPROVED): predecessor this file at SREV4 f83c19cc. Amended changes: the shared D4 amended checks block and the bound-tools block: release.mjs status, post-install-check.sh and revalidate-season.ts run from a fresh copy of a21eeb05 verified against seven sha256 pins at the point of use (r1_bind_tools), never from the checkout working tree; new check 5, service active with NRestarts 0 (a rollback trigger).
# DATED PACKET (2026-12-02; comment only; PREPARED, NOT RUN, NOT APPROVED): predecessor this file at SREV4 1ccc333f. Only the role comment changed (PREP is read and verified on the day by RUNBOOK section 0a, never a literal). No code change.
# CAND5 RE-PIN FORM (8 Dec 2026; owner decision D-R1: CAND 24a21815 replaces a21eeb05; UNDATED; PREPARED, NOT RUN, NOT APPROVED): predecessor this file at SREV4 3ba4f3ea. Changes: the CAND literal, the NEW_ID prefix and R1_TOOLS_REV = CAND (the seven tool pins are unchanged: the same bytes at 24a21815 as at a21eeb05); the lease and checks-block comments.
# CAND-M RE-PIN FORM (22 Dec 2026; owner decision D-R1b: CAND 3439bb3f replaces 24a21815; UNDATED; PREPARED, NOT RUN, NOT APPROVED): predecessor this file at SREV4 0da4fe66. Changes: the CAND literal, the NEW_ID prefix 3439bb3f3c5e- and R1_TOOLS_REV = CAND-M; the bound-tools pins for deploy/release.mjs (06d79995...) and package.json (a80915f4...) change, the other five are unchanged; the false lock-unchanged statement in the bound-tools comment is corrected.
# R6 r12 SUCCESSOR FORM (29 Nov 2026, Astra release case 3; OPEN pending Astra's re-review): r1-p5-accept.sh of release-17822b29, the original
# (sha256 13a7a8a61d4b8c77b19c5ea5133f0fd7ef505ac1a263222494356ed86ede8523, docs/v2/evidence/release-17822b29-20261124/scripts/, byte-identical and still in the approved packet
# b4e9e584) plus the use lease below. It runs only inside an ACTIVE r12 access hold, named by HOLD_ID (its last argument).
# Release 3439bb3f, block P5: acceptance after the owner's restart. PRODUCTION, as arm. READ-ONLY except the named writes:
# one `status-pass` line in events.log (status --expect), post-install-check.sh's own writes (its header: an events.log line and
# one POST to the retired email-intake route, which answers 410), and the season refresh (loopback POST fan-out that expires
# /seasons/2026 and /brownlow/2026 on every worker; no data write).
#   1. release.mjs status --expect NEW_ID --confirm-restart-invocation <owner's InvocationID>             (rollback trigger)
#   2. post-install-check.sh --confirm-restart-invocation <INV> NEW_ID XWruOm_9nLCSMY8nGPqYU              (rollback trigger)
#      (health, manifests, the previous BUILD_ID answers 404 at the origin, assets, journal as arm can see it)
#   3. identity: the primary runs `node deploy/server-cluster.mjs` in releases/NEW_ID and that file is the 3439bb3f blob
#      (4e8ea9b5...); exactly two workers in that release with AFLDB_WORKER_ID 1 and 2, AFLDB_WORKER_COUNT 2; revalidation names
#      present and non-empty in all three (counts only)                                                    (rollback trigger)
#   4. revalidate-season.ts --season 2026: exit 0 and exactly one "REVALIDATED season 2026: 2/2 worker(s) reached (a,b)" line
#      naming ordinals 1 and 2. A FAIL here is recorded and taken to the owner; NOT a rollback trigger by itself and never
#      "fixed" by another restart (the site serves; Sunday rule).
# Then run r1-rawhead.sh check, S9, start r1-p6-observe.sh and the owner's browser check.
# Run (r14, Astra r13 MED 2): only as RUNBOOK section 4's P5 row prints it, from "$SUCC4", which the RUNBOOK section 0 successor block
# sets only on SUCC4 VERIFIED; a bare r1-p5-accept.sh in the staged scripts/ directory is the HISTORICAL P5, which takes no lease:
#   tr -d '\r' < "$SUCC4/r1-p5-accept.sh" | C:/Windows/System32/OpenSSH/ssh.exe -o BatchMode=yes afldb bash -s -- <NEW_ID> <InvocationID> <HOLD_ID>
# Test seam: R1_LIB_ONLY=1 when sourced; serving_identity (verbatim from r1-p1-precheck.sh) and revalidate_ordinals.

serving_identity() { # unit release-dir supervisor-sha256 [proc-root]
  local unit=$1 rel=$2 sup=$3 proc=${4:-/proc} main cwd argv h w c o k u s n=0 seen=' ' f=0
  main=$(${SC:-systemctl} show "$unit" -p MainPID --value)
  [[ $main =~ ^[1-9][0-9]*$ ]] || { echo "  identity FAIL: $unit has no MainPID"; return 1; }
  cwd=$(readlink "$proc/$main/cwd") || { echo "  identity FAIL: cannot read the primary's cwd"; return 1; }
  argv=$(tr '\0' ' ' < "$proc/$main/cmdline" 2>/dev/null) || argv=unreadable
  echo "  primary pid $main cwd $cwd"; echo "  primary argv $argv"
  [ "$cwd" = "$rel" ] || { echo "  identity FAIL: the primary runs in $cwd, not $rel"; f=1; }
  [[ $argv == *" deploy/server-cluster.mjs "* ]] || { echo "  identity FAIL: argv is not '<node> deploy/server-cluster.mjs'"; f=1; }
  h=$(sha256sum < "$cwd/deploy/server-cluster.mjs" 2>/dev/null | cut -c1-64) || h=missing
  echo "  supervisor in the primary's cwd: sha256 $h"
  [ "$h" = "$sup" ] || { echo "  identity FAIL: supervisor sha256 is not the pinned $sup"; f=1; }
  envc() { tr '\0' '\n' < "$proc/$1/environ" 2>/dev/null | grep -c "$2" || true; }
  envv() { tr '\0' '\n' < "$proc/$1/environ" 2>/dev/null | sed -n "s/^$2=//p" || true; }
  u=$(envc "$main" '^AFLDB_REVALIDATE_URL=[^[:space:]]'); s=$(envc "$main" '^AFLDB_REVALIDATE_SECRET=[^[:space:]]')
  echo "  primary revalidation names (non-empty, counts only): URL $u SECRET $s"; [ "$u/$s" = 1/1 ] || { echo "  identity FAIL: primary names $u/$s"; f=1; }
  for w in $(pgrep -P "$main" || true); do
    n=$((n+1)); c=$(readlink "$proc/$w/cwd" 2>/dev/null || echo '?')
    o=$(envv "$w" AFLDB_WORKER_ID); k=$(envv "$w" AFLDB_WORKER_COUNT)
    u=$(envc "$w" '^AFLDB_REVALIDATE_URL=[^[:space:]]'); s=$(envc "$w" '^AFLDB_REVALIDATE_SECRET=[^[:space:]]')
    echo "  worker pid $w ordinal ${o:-none} count ${k:-none} cwd $c names $u/$s"
    { [ "$c" = "$rel" ] || [ "$c" = "$rel/.next/standalone" ]; } || { echo "  identity FAIL: worker $w runs in $c"; f=1; }
    [[ $o =~ ^[12]$ && $seen != *" $o "* && $k = 2 && $u/$s = 1/1 ]] || { echo "  identity FAIL: worker $w ordinal/count/names"; f=1; }
    seen="$seen$o "
  done
  [[ $n = 2 && ( $seen = ' 1 2 ' || $seen = ' 2 1 ' ) ]] || { echo "  identity FAIL: workers $n, ordinals '$seen' (need exactly 1 and 2)"; f=1; }
  return $f
}

# Same acceptance rule as r6-20261125/r6-revalidate-accept.sh (Astra-reviewed): exit 0, no INCOMPLETE line, exactly one
# REVALIDATED line for the season, 2 of 2, ordinals exactly {1,2}.
revalidate_ordinals() { # cli-output exit-code season
  local out=$1 rc=$2 season=$3 reached total ords; local -a L O
  [ "$rc" = 0 ] || { echo "  revalidate FAIL: the CLI exited $rc"; return 1; }
  ! grep -q 'INCOMPLETE' <<< "$out" || { echo "  revalidate FAIL: an INCOMPLETE line was printed"; return 1; }
  mapfile -t L < <(sed -n "s/^.*REVALIDATED season $season: \([0-9]*\)\/\([0-9]*\) worker(s) reached (\([^)]*\)) in [0-9]* request(s)\.\$/\1 \2 \3/p" <<< "$out")
  [ "${#L[@]}" = 1 ] || { echo "  revalidate FAIL: ${#L[@]} REVALIDATED lines for season $season (need exactly 1)"; return 1; }
  read -r reached total ords <<< "${L[0]}"
  [ "$reached/$total" = 2/2 ] || { echo "  revalidate FAIL: reached $reached of $total"; return 1; }
  IFS=, read -r -a O <<< "$ords"
  [[ ${#O[@]} = 2 && ( $ords = 1,2 || $ords = 2,1 ) ]] || { echo "  revalidate FAIL: ordinals '$ords' are not workers 1 and 2"; return 1; }
  echo "  revalidate: 2/2, ordinals $ords"
}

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
# --- D4 amended bound tools (2 Dec 2026): byte-identical in r1-p5-accept.sh and r1-rollback.sh. The tools P5 and rollback EXECUTE
# are CAND's bytes, verified at the point of use: `git archive` of CAND from the checkout's OBJECT DATABASE (never its working tree)
# into a fresh private directory, every extracted file compared with the sha256 pinned below, then only those copies are run. A
# checkout whose working tree, index or HEAD has drifted neither substitutes a tool nor stops recovery; only a missing CAND object or
# a byte that differs from the pin stops it, before anything runs. .env and node_modules are linked from the checkout (configuration
# and the installed packages, not tools). package.json and package-lock.json DIFFER SERVE..CAND-M (package.json scripts and engines; the lock
# only in its root "engines" entry; the package set is identical, S1), so the node_modules installed from lock 984b4422 hold the package set
# CAND-M's lock b00efd0c names; the bound package.json below is CAND-M's.
R1_TOOLS_REV=3439bb3f3c5ebb369deb05b47315a0f8be7c8310
R1_TOOLS_PINS='06d79995eb289f40bd62bd9e88ecf37fdc48afbdf1279d473c34e0e201e06228  deploy/release.mjs
99ed47c6d673e6dd1f9c789097be202e704162edcc98623e7182bac9d58635c2  tools/build/env-in-standalone.mjs
4cdb7d9a812b012ed0b4b0f806eac61114ac949903cc107dcf99d6f87b629972  deploy/post-install-check.sh
20ee3b452da9cb025a938a75c3200f44101fb094c1ad4662e70673df3d96b14e  tools/maintenance/revalidate-season.ts
bd88c915c2643fc1bc8ec005c5c6825d43af0742b33ca83f0461e9348414dbc9  src/lib/acquisition/season-revalidation.ts
5aba1478ee44dd0c6e48585777ebf0066cf2a97c529b0e4445c7c7d3e9958d6d  tsconfig.json
a80915f43dab33996fc0c9ad56a085265508ca25234a9b800d3fad7179d365d4  package.json'
R1_TB=
r1_bind_tools() { # CHECKOUT: sets R1_TB to a fresh private directory holding CAND's verified tools; a STOP line and 1 otherwise
  local chk=$1 tb paths n
  R1_TB=
  git -C "$chk" cat-file -e "$R1_TOOLS_REV^{commit}" 2> /dev/null || { echo "STOP CAND $R1_TOOLS_REV is not in $chk's object database: the tools cannot be bound; nothing was run"; return 1; }
  tb=$(mktemp -d "${TMPDIR:-/tmp}/r1-tools.XXXXXX") || { echo "STOP cannot make a private tool directory; nothing was run"; return 1; }
  tb=$(cd -- "$tb" && pwd -P) && [ -n "$tb" ] || { echo "STOP cannot resolve the private tool directory; nothing was run"; return 1; }   # C8 r5: release.mjs does nothing, with exit 0, under a path that holds a symbolic link
  paths=$(awk '{print $2}' <<< "$R1_TOOLS_PINS")
  # shellcheck disable=SC2086
  if ! git -C "$chk" archive --format=tar "$R1_TOOLS_REV" -- $paths | tar -x -C "$tb"; then
    rm -rf -- "$tb"; echo "STOP git archive of the tools at CAND failed; nothing was run"; return 1; fi
  if ! (cd "$tb" && sha256sum -c --strict --quiet <<< "$R1_TOOLS_PINS"); then
    rm -rf -- "$tb"; echo "STOP an extracted tool differs from its pin; nothing was run"; return 1; fi
  n=$(find "$tb" -type f | wc -l)
  [ "$n" = "$(grep -c . <<< "$R1_TOOLS_PINS")" ] || { rm -rf -- "$tb"; echo "STOP the tool directory holds $n files, not exactly the pinned set; nothing was run"; return 1; }
  ln -s "$chk/.env" "$tb/.env" && ln -s "$chk/node_modules" "$tb/node_modules" || { rm -rf -- "$tb"; echo "STOP cannot link .env and node_modules; nothing was run"; return 1; }
  R1_TB=$tb
  echo "TOOLS BOUND $tb: $n files of CAND ${R1_TOOLS_REV:0:8} from the object database, each equal to its pin (deploy/release.mjs ${R1_TOOLS_PINS:0:16}...); the checkout's working tree is not executed"
}
# --- end of the D4 amended bound tools
main() {
set -euo pipefail; export LC_ALL=C
trap 'echo "STOP line $LINENO: $BASH_COMMAND"' ERR
N=/home/arm/.nvm/versions/node/v22.23.2/bin/node; export PATH=/home/arm/.nvm/versions/node/v22.23.2/bin:$PATH; SC=systemctl
CHK=/home/arm/projects/afldb; ROOT=/home/arm/afldb-releases; cd "$CHK"
CUR_OLD=7d92042fd110-XWruOm_9nLCSMY8nGPqYU; OLD_BUILD=XWruOm_9nLCSMY8nGPqYU
SUP_NEW=4e8ea9b5be9cda02a6d1e7251a68ab95887be9a2bf055e67ed03703d1ff81a17
NEW_ID=${1:?NEW_ID}; [[ $NEW_ID =~ ^3439bb3f3c5e-[A-Za-z0-9_-]{1,64}$ ]]
INV=${2:?InvocationID}; [[ $INV =~ ^[0-9a-f]{32}$ ]]; HOLD_ID=${3:?HOLD_ID}
{ [ "$(hostname)" = afldb-prod ] && [ "$(id -un)" = arm ]; } || { echo "STOP not afldb-prod as arm: refused"; exit 2; }
afldb_lease "$HOLD_ID" || exit 1
echo "== R1 P5 $(date -u +%FT%TZ)"
[ "$(readlink "$ROOT/current")" = "releases/$NEW_ID" ]; [ "$(readlink "$ROOT/previous")" = "releases/$CUR_OLD" ]; echo "PASS links"
[ "$(systemctl show afldb -p InvocationID --value)" = "$INV" ]; echo "PASS running invocation = the owner's restart $INV"
# D4 amended (2 Dec): every tool executed below is a verified CAND copy in TB, never the checkout's working tree.
r1_bind_tools "$CHK" || exit 1; TB=$R1_TB; trap 'rm -rf -- "$TB"' EXIT
F=0; T=0
"$N" "$TB/deploy/release.mjs" status --expect "$NEW_ID" --confirm-restart-invocation "$INV" && echo "PASS 1 status --expect" || { echo "FAIL 1 status --expect (rollback trigger)"; F=1; T=1; }
CHECKOUT="$TB" bash "$TB/deploy/post-install-check.sh" --confirm-restart-invocation "$INV" "$NEW_ID" "$OLD_BUILD" && echo "PASS 2 post-install-check" || { echo "FAIL 2 post-install-check (rollback trigger)"; F=1; T=1; }
if serving_identity afldb "$(realpath "$ROOT/releases/$NEW_ID")" "$SUP_NEW"; then echo "PASS 3 identity: 3439bb3f supervisor in releases/$NEW_ID, workers 1 and 2, names 1/1"
else echo "FAIL 3 identity (rollback trigger)"; F=1; T=1; fi
OUT=$(cd "$TB" && npx --no-install tsx tools/maintenance/revalidate-season.ts --season 2026 2>&1) && RC=0 || RC=$?
printf '%s\n' "$OUT" | tail -n 5; echo "revalidate exit=$RC"
if revalidate_ordinals "$OUT" "$RC" 2026; then echo "PASS 4 functional revalidation 2/2, workers 1 and 2"
else echo "FAIL 4 functional revalidation (NOT a rollback trigger; record, owner; never restart again)"; F=1; fi
systemctl show afldb -p ActiveState -p NRestarts -p InvocationID -p ActiveEnterTimestamp
if r1_service_state afldb; then echo "PASS 5 service active, NRestarts 0"; else echo "FAIL 5 service state (rollback trigger)"; F=1; T=1; fi
[ $F = 0 ] && echo "P5 RESULT ACCEPT PASS (1-5)" || { [ $T = 1 ] && echo "P5 RESULT FAIL: ROLLBACK TRIGGER (1, 2, 3 or 5)" || echo "P5 RESULT FAIL: check 4 only (owner decides; not a rollback trigger)"; exit 1; }
}
if [ "${R1_LIB_ONLY:-0}" = 1 ]; then return 0 2>/dev/null || exit 0; fi
main "$@" < /dev/null
