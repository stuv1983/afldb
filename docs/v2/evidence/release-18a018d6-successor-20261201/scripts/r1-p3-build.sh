#!/usr/bin/env bash
# D4 SUCCESSOR FORM (1 Dec 2026; owner decision D4: CAND 18a018d6 replaces the stale candidate 17822b29; PREPARED, NOT RUN, NOT APPROVED): predecessor docs/v2/evidence/backlog-20261121/r6-20261125/review-fixes-r12-20261129/successor/r1-p3-build.sh at 18a018d6, sha256 4afa90ccc7b1018726815ff22fa4497371b1b147c21baa15dfd3cb073cf7e120.
# Roles: PREP/main = origin/main = afldb-gate-reviewed^{} ON THE DAY, read and verified by RUNBOOK section 0a and never a packet literal (it was 1175f212, then d28d7160, on 2 Dec); never a release target); CAND = 3439bb3f3c5ebb369deb05b47315a0f8be7c8310 (release id prefix 3439bb3f3c5e-; the only revision built); OLD = 17822b29e6de2b6248cd7ada4221800fd81e0003 (the stale candidate); SERVE = 7d92042f (serving, rollback target); TESTED = 69538980.
# Executable changes: the CAND constant is 18a018d6; the --typecheck-evidence argument is the literal TC_EVIDENCE, which is PENDING, and P3 STOPs on it before the lease and before any build (no passing `npm run typecheck` of 18a018d6 exists: 1 Dec DEV run, 5 TS2345 errors in tests/deploy-release.test.ts; see the D4 evidence README); the rest (lease, tmux, build file) is unchanged.
# D4 AMENDED FORM (2 Dec 2026; the owner amended D4: CAND a21eeb05, PR #8 = 18a018d6 plus the test typings fix, replaces 18a018d6; PREPARED, NOT RUN, NOT APPROVED): predecessor this file at SREV4 f83c19cc. Amended changes: the SITTING_DATE literal, checked before the lease; the shared D4 amended checks block; TC_EVIDENCE names the passing `npm run typecheck` of a clean a21eeb05 export (evidence README run 11); HEAD and clean via r1_at_cand (`git status` exit 0 with empty porcelain).
# DATED FORM (2026-12-02; owner sitting date 2026-12-02; PREPARED, NOT RUN, NOT APPROVED): predecessor this file at SREV4 1ccc333f. Changes: SITTING_DATE='2026-12-02'; the role comment (PREP is read and verified on the day by RUNBOOK section 0a, never a literal). No other code change.
# CAND5 RE-PIN FORM (8 Dec 2026; owner decision D-R1: CAND 24a21815 replaces a21eeb05; UNDATED; PREPARED, NOT RUN, NOT APPROVED): predecessor this file at SREV4 3ba4f3ea. Changes: the CAND literal; TC_EVIDENCE names the 8 Dec type-check run of CAND (docs/v2/evidence/successor-repin-20261208/cand5-check.out); SITTING_DATE back to 'PENDING'; the lease and checks-block comments.
# CAND-M RE-PIN FORM (22 Dec 2026; owner decision D-R1b: CAND 3439bb3f replaces 24a21815; UNDATED; PREPARED, NOT RUN, NOT APPROVED): predecessor this file at SREV4 0da4fe66. Changes: the CAND literal; TC_EVIDENCE names the 22 Dec CAND-M type-check (lifecycle q-typecheck, Node 22.23.2); before the build, tools/build/resolve-site-design.ts --check must print exactly {"design":"classic","source":"db"} (review F-002); the lock-unchanged statement is corrected (984b4422 -> b00efd0c, root engines only).
# R6 r12 SUCCESSOR FORM (29 Nov 2026, Astra release case 3; OPEN pending Astra's re-review): r1-p3-build.sh of release-17822b29, the original
# (sha256 14e1c25fa0ff7ce5daaafc57518e101829c689c4bd94ed75c6bb01d29f7cb0ae, docs/v2/evidence/release-17822b29-20261124/scripts/, byte-identical and still in the approved packet
# b4e9e584) plus the use lease below. It runs only inside an ACTIVE r12 access hold, named by HOLD_ID (its last argument).
# Release 3439bb3f (D4 successor), block P3: build CAND = 3439bb3f in detached tmux and wait for it in this one connection (at most 9 min, polling
# the log on the host). PRODUCTION, as arm. Writes builds/ and releases/ via release.mjs only; never moves current/previous;
# nothing served changes. `release.mjs build` extracts CAND by `git archive` (deploy/release.mjs:993 at CAND) and copies CAND's own
# deploy/server-cluster.mjs beside the bundle (:1102), so the release carries the CAND supervisor whatever the checkout holds.
# Type-check off-host needs evidence that THIS revision passed `npm run typecheck` (deploy/release.mjs:1017 at CAND). History: the 1 Dec
# DEV run of a clean 18a018d6 export FAILED it (AFLDB-ISSUE-378), and the amended D4 candidate a21eeb05 passed it (evidence README run 11).
# CAND5 re-pin (8 Dec 2026, history): a clean git archive of exactly 24a21815 passed `npm run typecheck` (exit 0) after a fresh npm ci (lock
# 984b4422, then unchanged) on DEV streamanator with Node 22.23.2 (docs/v2/evidence/successor-repin-20261208/cand5-check.out).
# CAND-M re-pin (22 Dec 2026): `npm run typecheck` of CAND-M 3439bb3f passed (exit 0, q-typecheck, Node 22.23.2, DEV streamanator) in the 22 Dec
# lifecycle (docs/v2/evidence/issue351-candm-repin-20261222/lifecycle/). The lock CHANGED SERVE..CAND-M (984b4422 -> b00efd0c: only the root
# "engines" entry; the package set is identical, S1). TC_EVIDENCE names that run and that commit; it is recorded in release.json by
# release.mjs build. P3 STOPs on the PENDING SITTING_DATE (before the lease and any build) and, before the build, on a site design that does
# not resolve to classic from the database: release.mjs build has no --site-design option, so the stored setting decides (review F-002).
# If the wait ends before BUILD_EXIT, run r1-p3b-build-check.sh <LOG>.
# r12: P3 takes the lease for its own run; the build runs in tmux, whose server must not inherit it, so tmux is started with fd 9
# closed and the build is a script file in $HOME that takes the lease itself and makes the same checks under it before it
# builds, logging LEASE-HELD (then builds) or LEASE-REFUSED (BUILD_EXIT=75, nothing built). P3 waits for that line first.
# Run (r14, Astra r13 MED 2): only as RUNBOOK section 4's P3 row prints it, from "$SUCC4", which the RUNBOOK section 0 successor block
# sets only on SUCC4 VERIFIED; a bare r1-p3-build.sh in the staged scripts/ directory is the HISTORICAL P3, which takes no lease:
#   tr -d '\r' < "$SUCC4/r1-p3-build.sh" | C:/Windows/System32/OpenSSH/ssh.exe -o BatchMode=yes afldb bash -s -- <HOLD_ID>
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

# The sitting date. PENDING until the owner (Stu) approves a sitting date and window; P3 then STOPs before the lease and before any
# build. A value is new bytes: a new tested commit, a new manifest pin and a new review. Never an argument or an environment variable.
SITTING_DATE='PENDING'      # the approved sitting date, Australia/Melbourne, YYYY-MM-DD; PENDING until Stu approves a sitting date and window (owner input)

main() {
set -euo pipefail; export LC_ALL=C
trap 'echo "STOP line $LINENO: $BASH_COMMAND"' ERR
N=/home/arm/.nvm/versions/node/v22.23.2/bin/node; export PATH=/home/arm/.nvm/versions/node/v22.23.2/bin:$PATH
CHK=/home/arm/projects/afldb; cd "$CHK"
CAND=3439bb3f3c5ebb369deb05b47315a0f8be7c8310; HOLD_ID=${1:?HOLD_ID}
TC_EVIDENCE='DEV streamanator 2026-12-22 (owner-authorised): CAND-M 3439bb3f3c5ebb369deb05b47315a0f8be7c8310 in the 22 Dec qualification lifecycle, Node 22.23.2, npm run typecheck exit 0 (q-typecheck); lock b00efd0c; record docs/v2/evidence/issue351-candm-repin-20261222/lifecycle/'   # where CAND passed `npm run typecheck` (CAND-M re-pin, 22 Dec 2026); never an argument or environment variable
echo "== R1 P3 $(date -u +%FT%TZ)"
{ [ "$(hostname)" = afldb-prod ] && [ "$(id -un)" = arm ]; } || { echo "STOP not afldb-prod as arm: refused"; exit 2; }
r1_sitting_date "$SITTING_DATE" || exit 1
[ "$TC_EVIDENCE" != PENDING ] || { echo "STOP type-check evidence PENDING: no passing npm run typecheck of CAND 3439bb3f is recorded (owner decision); nothing built; production unchanged"; exit 1; }
afldb_lease "$HOLD_ID" || exit 1
r1_at_cand "$CHK" "$CAND" || exit 1
SD=$(npx --no-install tsx tools/build/resolve-site-design.ts --check) && SDRC=0 || SDRC=$?   # stdout only (one JSON line; the tool never prints the DSN); a refusal prints on stderr
[ "$SDRC" = 0 ] && [ "$SD" = '{"design":"classic","source":"db"}' ] || { echo "STOP the build's site design does not resolve to classic from the database (exit $SDRC, stdout '$SD'): release.mjs build has no --site-design option and bakes what the stored setting (or AFLDB_SITE_DESIGN in the environment) says; nothing was built; production unchanged; owner"; exit 1; }
echo "PASS the build's site design resolves to classic (source db): the Classic bundle will be baked"
if tmux has-session -t r1-build 2>/dev/null; then echo "STOP tmux session r1-build already exists"; exit 1; fi
TS=$(date -u +%Y%m%dT%H%M%SZ); LOG=/home/arm/r1-build-$TS.log; BF=/home/arm/r1-build-$TS.sh; [ ! -e "$LOG" ] && [ ! -e "$BF" ]
BARGS=(deploy/release.mjs build --checkout "$CHK" --revision "$CAND" --afldb-env production --typecheck off-host
  --smoke-paths /players,/clubs,/seasons,/brownlow
  --typecheck-evidence "$TC_EVIDENCE")
{ echo '#!/usr/bin/env bash'; echo "# r12 build file of r1-p3-build.sh (hold $HOLD_ID): the use lease, then the build"; echo 'set -uo pipefail; export LC_ALL=C'
  printf 'AFLDB_LEASE=%q; AFLDB_HOLD=%q; AFLDB_EPOCH=%q\n' "$AFLDB_LEASE" "$AFLDB_HOLD" "$AFLDB_EPOCH"
  declare -f afldb_root_file afldb_lease_check afldb_lease
  printf 'if afldb_lease %q; then echo LEASE-HELD; else echo LEASE-REFUSED; echo BUILD_EXIT=75; exit 75; fi\n' "$HOLD_ID"
  printf 'export PATH=%q; cd %q || { echo BUILD_EXIT=2; exit 2; }\n' "$PATH" "$CHK"
  printf '%q ' "$N" "${BARGS[@]}"; echo; echo 'echo BUILD_EXIT=$?'; } > "$BF"
bash -n "$BF"
tmux new-session -d -s r1-build "bash $BF > $LOG 2>&1" 9>&-   # r12: the tmux server never holds this script's lease
echo "LOG $LOG"; echo "BUILD FILE $BF"
for i in $(seq 1 24); do grep -Eq '^LEASE-(HELD|REFUSED)$' "$LOG" 2>/dev/null && break; sleep 5; done
if ! grep -qx 'LEASE-HELD' "$LOG" 2>/dev/null; then tail -n 5 "$LOG" 2>/dev/null; echo "STOP the build did not take the use lease (LEASE-REFUSED, or no line in 120 s): nothing was built; production unchanged"; exit 1; fi
echo "PASS the build holds the use lease of hold $HOLD_ID"
for i in $(seq 1 108); do grep -q '^BUILD_EXIT=' "$LOG" 2>/dev/null && break; sleep 5; done
tail -n 5 "$LOG"
if ! grep -q '^BUILD_EXIT=' "$LOG"; then echo "P3 RESULT STILL RUNNING: run r1-p3b-build-check.sh $LOG"; exit 0; fi
echo "P3 build finished $(date -u +%FT%TZ): run r1-p3b-build-check.sh $LOG"
}
if [ "${R1_LIB_ONLY:-0}" = 1 ]; then return 0 2>/dev/null || exit 0; fi
main "$@" < /dev/null
