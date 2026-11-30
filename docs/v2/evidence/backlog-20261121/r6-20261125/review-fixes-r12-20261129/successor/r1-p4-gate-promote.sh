#!/usr/bin/env bash
# R6 r12 SUCCESSOR FORM (29 Nov 2026, Astra release case 3; OPEN pending Astra's re-review): r1-p4-gate-promote.sh of release-17822b29, the original
# (sha256 3a8a2f386ec7b52782a353d09d190556977401258f1a2ca4825c3335530c6fb9, docs/v2/evidence/release-17822b29-20261124/scripts/, byte-identical and still in the approved packet
# b4e9e584) plus the use lease below. It runs only inside an ACTIVE r12 access hold, named by HOLD_ID (its last argument).
# Release 17822b29, block P4: host-gate (never --strict, never --skip-host-gate) then promote --attended. PRODUCTION, as arm.
# Only with the owner present and ready to restart, and not after the PROMOTION CUTOFF printed in the runbook (11:30 AEDT on
# Tue 24 Nov). Promote moves current/previous by rename(2) only; it does not restart. The running service keeps the release it
# started in (systemd resolved WorkingDirectory=/home/arm/afldb-releases/current once, at start; P1), so nothing served changes until
# the owner's RESTART, which then starts `node deploy/server-cluster.mjs` inside releases/<NEW_ID>, i.e. the 17822b29 supervisor.
# No .env change in this release (revalidation names already 1/1 since Sunday).
# The cutoff rule, everywhere: promotion is permitted up to and including 11:30:00.000 and refused from 1 ms after it. It is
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
# P4 STOPs before promote: CAND 17822b29's release.mjs predates it, see owner decision D4); promote --access-hold HOLD_ID takes the
# lease itself and re-checks the hold inside the links lock after the deadline check, immediately before the two renames.
# Run (r14, Astra r13 MED 2): only as RUNBOOK section 4's P4 row prints it, from "$SUCC", which the RUNBOOK section 0 successor block
# sets only on SUCC VERIFIED; a bare r1-p4-gate-promote.sh in the staged scripts/ directory is the HISTORICAL P4, which reads only
# its first argument and promotes without --access-hold (a HOLD_ID given to it protects nothing):
#   tr -d '\r' < "$SUCC/r1-p4-gate-promote.sh" | C:/Windows/System32/OpenSSH/ssh.exe -o BatchMode=yes afldb bash -s -- <NEW_ID> <HOLD_ID>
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
CHK=/home/arm/projects/afldb; ROOT=/home/arm/afldb-releases; cd "$CHK"
CUR=7d92042fd110-XWruOm_9nLCSMY8nGPqYU; PREV=c8d4202a4cb3-aATnIlFOIQjq2z5oDdoHC
NEW_ID=${1:?NEW_ID}; [[ $NEW_ID =~ ^17822b29e6de-[A-Za-z0-9_-]{1,64}$ ]]; HOLD_ID=${2:?HOLD_ID}
{ [ "$(hostname)" = afldb-prod ] && [ "$(id -un)" = arm ]; } || { echo "STOP not afldb-prod as arm: refused"; exit 2; }
afldb_lease "$HOLD_ID" || exit 1
CUTOFF=$(TZ=Australia/Melbourne date -d '2026-11-24 11:30' +%s); [[ $CUTOFF =~ ^[0-9]{10}$ ]]
NOW_MS=$(date +%s%3N); [[ $NOW_MS =~ ^[0-9]{13}$ ]]
[ "$NOW_MS" -le "${CUTOFF}000" ] || { echo "STOP past the promotion cutoff (Tue 24 Nov 11:30 AEDT): do not promote; production unchanged; reschedule"; exit 1; }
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
echo "P4 RESULT PROMOTED $(date -u +%FT%TZ): OWNER NOW: RESTART under the hold, as root in the admin session: afldb-phase4.sh use --hold-id $HOLD_ID -- systemctl restart afldb (r12 block adm-use-restart; runbook section 4.2), no later than 11:35 AEDT"
}
main "$@" < /dev/null
