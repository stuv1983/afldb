#!/usr/bin/env bash
# D4 SUCCESSOR FORM (1 Dec 2026; owner decision D4: CAND 18a018d6 replaces the stale candidate 17822b29; PREPARED, NOT RUN, NOT APPROVED): predecessor docs/v2/evidence/backlog-20261121/r6-20261125/review-fixes-r12-20261129/successor/r1-p3-build.sh at 18a018d6, sha256 4afa90ccc7b1018726815ff22fa4497371b1b147c21baa15dfd3cb073cf7e120.
# Roles: BASE/main = dbbfc524 (merge commit; never a release target); CAND = 18a018d6c0862f4bf4c24e3f352ece3607bfff65 (release id prefix 18a018d6c086-; the only revision built); OLD = 17822b29e6de2b6248cd7ada4221800fd81e0003 (the stale candidate); SERVE = 7d92042f (serving, rollback target); TESTED = 69538980.
# Executable changes: the CAND constant is 18a018d6; the --typecheck-evidence argument is the literal TC_EVIDENCE, which is PENDING, and P3 STOPs on it before the lease and before any build (no passing `npm run typecheck` of 18a018d6 exists: 1 Dec DEV run, 5 TS2345 errors in tests/deploy-release.test.ts; see the D4 evidence README); the rest (lease, tmux, build file) is unchanged.
# R6 r12 SUCCESSOR FORM (29 Nov 2026, Astra release case 3; OPEN pending Astra's re-review): r1-p3-build.sh of release-17822b29, the original
# (sha256 14e1c25fa0ff7ce5daaafc57518e101829c689c4bd94ed75c6bb01d29f7cb0ae, docs/v2/evidence/release-17822b29-20261124/scripts/, byte-identical and still in the approved packet
# b4e9e584) plus the use lease below. It runs only inside an ACTIVE r12 access hold, named by HOLD_ID (its last argument).
# Release 18a018d6 (D4 successor), block P3: build CAND = 18a018d6 in detached tmux and wait for it in this one connection (at most 9 min, polling
# the log on the host). PRODUCTION, as arm. Writes builds/ and releases/ via release.mjs only; never moves current/previous;
# nothing served changes. `release.mjs build` extracts CAND by `git archive` (deploy/release.mjs:993 at CAND) and copies CAND's own
# deploy/server-cluster.mjs beside the bundle (:1102), so the release carries the CAND supervisor whatever the checkout holds.
# Type-check off-host needs evidence that THIS revision passed `npm run typecheck` (deploy/release.mjs:1018). The 1 Dec DEV run of a
# clean 18a018d6 export FAILED it (5 TS2345 errors, all in tests/deploy-release.test.ts; vitest of that file 64/64 PASS), and the
# in-build type-check covers tests/**/*.ts too (tsconfig.json include), so no truthful evidence exists: TC_EVIDENCE stays PENDING and
# P3 STOPs until the owner decides (a new candidate with the test typings fixed, or an approved scoped evidence text, which means new
# bytes, a new tested commit, a new manifest pin and a new review). If the wait ends before BUILD_EXIT, run r1-p3b-build-check.sh <LOG>.
# r12: P3 takes the lease for its own run; the build runs in tmux, whose server must not inherit it, so tmux is started with fd 9
# closed and the build is a script file in $HOME that takes the lease itself and makes the same checks under it before it
# builds, logging LEASE-HELD (then builds) or LEASE-REFUSED (BUILD_EXIT=75, nothing built). P3 waits for that line first.
# Run (r14, Astra r13 MED 2): only as RUNBOOK section 4's P3 row prints it, from "$SUCC", which the RUNBOOK section 0 successor block
# sets only on SUCC VERIFIED; a bare r1-p3-build.sh in the staged scripts/ directory is the HISTORICAL P3, which takes no lease:
#   tr -d '\r' < "$SUCC/r1-p3-build.sh" | C:/Windows/System32/OpenSSH/ssh.exe -o BatchMode=yes afldb bash -s -- <HOLD_ID>
# --- R6 r12 use lease (Astra release case 3): byte-identical in r1-p2-ff.sh, r1-p3-build.sh, r1-p4-gate-promote.sh, r1-p5-accept.sh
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

main() {
set -euo pipefail; export LC_ALL=C
trap 'echo "STOP line $LINENO: $BASH_COMMAND"' ERR
N=/home/arm/.nvm/versions/node/v22.23.2/bin/node; export PATH=/home/arm/.nvm/versions/node/v22.23.2/bin:$PATH
CHK=/home/arm/projects/afldb; cd "$CHK"
CAND=18a018d6c0862f4bf4c24e3f352ece3607bfff65; HOLD_ID=${1:?HOLD_ID}
TC_EVIDENCE='PENDING'   # where 18a018d6 passed `npm run typecheck`; PENDING (owner decision); never an argument or environment variable
echo "== R1 P3 $(date -u +%FT%TZ)"
{ [ "$(hostname)" = afldb-prod ] && [ "$(id -un)" = arm ]; } || { echo "STOP not afldb-prod as arm: refused"; exit 2; }
[ "$TC_EVIDENCE" != PENDING ] || { echo "STOP type-check evidence PENDING: no passing npm run typecheck of CAND 18a018d6 is recorded (owner decision); nothing built; production unchanged"; exit 1; }
afldb_lease "$HOLD_ID" || exit 1
[ "$(git rev-parse HEAD)" = "$CAND" ]; [ -z "$(git status --porcelain)" ]; echo "PASS checkout CAND, porcelain empty"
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
main "$@" < /dev/null
