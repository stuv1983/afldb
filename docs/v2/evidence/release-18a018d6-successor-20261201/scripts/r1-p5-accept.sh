#!/usr/bin/env bash
# D4 SUCCESSOR FORM (1 Dec 2026; owner decision D4: CAND 18a018d6 replaces the stale candidate 17822b29; PREPARED, NOT RUN, NOT APPROVED): predecessor docs/v2/evidence/backlog-20261121/r6-20261125/review-fixes-r12-20261129/successor/r1-p5-accept.sh at 18a018d6, sha256 1b713f535a6fc619a96a12c261e3c623d30b19b01cf3ce84b4ee4e7bd3c39772.
# Roles: BASE/main = dbbfc524 (merge commit; never a release target); CAND = 18a018d6c0862f4bf4c24e3f352ece3607bfff65 (release id prefix 18a018d6c086-); OLD = 17822b29e6de... (the stale candidate, prefix 17822b29e6de-, now refused here); SERVE/CUR_OLD = 7d92042f (serving before the restart, rollback target; CUR_OLD/OLD_BUILD below name that release).
# Executable changes: the NEW_ID pattern (^18a018d6c086-...) and the PASS 3 message naming the candidate; SUP_NEW unchanged (deploy/server-cluster.mjs is one blob at 17822b29 and 18a018d6). The r12 use lease block is byte-identical to the predecessor.
# R6 r12 SUCCESSOR FORM (29 Nov 2026, Astra release case 3; OPEN pending Astra's re-review): r1-p5-accept.sh of release-17822b29, the original
# (sha256 13a7a8a61d4b8c77b19c5ea5133f0fd7ef505ac1a263222494356ed86ede8523, docs/v2/evidence/release-17822b29-20261124/scripts/, byte-identical and still in the approved packet
# b4e9e584) plus the use lease below. It runs only inside an ACTIVE r12 access hold, named by HOLD_ID (its last argument).
# Release 18a018d6, block P5: acceptance after the owner's restart. PRODUCTION, as arm. READ-ONLY except the named writes:
# one `status-pass` line in events.log (status --expect), post-install-check.sh's own writes (its header: an events.log line and
# one POST to the retired email-intake route, which answers 410), and the season refresh (loopback POST fan-out that expires
# /seasons/2026 and /brownlow/2026 on every worker; no data write).
#   1. release.mjs status --expect NEW_ID --confirm-restart-invocation <owner's InvocationID>             (rollback trigger)
#   2. post-install-check.sh --confirm-restart-invocation <INV> NEW_ID XWruOm_9nLCSMY8nGPqYU              (rollback trigger)
#      (health, manifests, the previous BUILD_ID answers 404 at the origin, assets, journal as arm can see it)
#   3. identity: the primary runs `node deploy/server-cluster.mjs` in releases/NEW_ID and that file is the 18a018d6 blob
#      (4e8ea9b5...); exactly two workers in that release with AFLDB_WORKER_ID 1 and 2, AFLDB_WORKER_COUNT 2; revalidation names
#      present and non-empty in all three (counts only)                                                    (rollback trigger)
#   4. revalidate-season.ts --season 2026: exit 0 and exactly one "REVALIDATED season 2026: 2/2 worker(s) reached (a,b)" line
#      naming ordinals 1 and 2. A FAIL here is recorded and taken to the owner; NOT a rollback trigger by itself and never
#      "fixed" by another restart (the site serves; Sunday rule).
# Then run r1-rawhead.sh check, S9, start r1-p6-observe.sh and the owner's browser check.
# Run (r14, Astra r13 MED 2): only as RUNBOOK section 4's P5 row prints it, from "$SUCC", which the RUNBOOK section 0 successor block
# sets only on SUCC VERIFIED; a bare r1-p5-accept.sh in the staged scripts/ directory is the HISTORICAL P5, which takes no lease:
#   tr -d '\r' < "$SUCC/r1-p5-accept.sh" | C:/Windows/System32/OpenSSH/ssh.exe -o BatchMode=yes afldb bash -s -- <NEW_ID> <InvocationID> <HOLD_ID>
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
N=/home/arm/.nvm/versions/node/v22.23.2/bin/node; export PATH=/home/arm/.nvm/versions/node/v22.23.2/bin:$PATH; SC=systemctl
CHK=/home/arm/projects/afldb; ROOT=/home/arm/afldb-releases; cd "$CHK"
CUR_OLD=7d92042fd110-XWruOm_9nLCSMY8nGPqYU; OLD_BUILD=XWruOm_9nLCSMY8nGPqYU
SUP_NEW=4e8ea9b5be9cda02a6d1e7251a68ab95887be9a2bf055e67ed03703d1ff81a17
NEW_ID=${1:?NEW_ID}; [[ $NEW_ID =~ ^18a018d6c086-[A-Za-z0-9_-]{1,64}$ ]]
INV=${2:?InvocationID}; [[ $INV =~ ^[0-9a-f]{32}$ ]]; HOLD_ID=${3:?HOLD_ID}
{ [ "$(hostname)" = afldb-prod ] && [ "$(id -un)" = arm ]; } || { echo "STOP not afldb-prod as arm: refused"; exit 2; }
afldb_lease "$HOLD_ID" || exit 1
echo "== R1 P5 $(date -u +%FT%TZ)"
[ "$(readlink "$ROOT/current")" = "releases/$NEW_ID" ]; [ "$(readlink "$ROOT/previous")" = "releases/$CUR_OLD" ]; echo "PASS links"
[ "$(systemctl show afldb -p InvocationID --value)" = "$INV" ]; echo "PASS running invocation = the owner's restart $INV"
F=0; T=0
"$N" deploy/release.mjs status --expect "$NEW_ID" --confirm-restart-invocation "$INV" && echo "PASS 1 status --expect" || { echo "FAIL 1 status --expect (rollback trigger)"; F=1; T=1; }
bash deploy/post-install-check.sh --confirm-restart-invocation "$INV" "$NEW_ID" "$OLD_BUILD" && echo "PASS 2 post-install-check" || { echo "FAIL 2 post-install-check (rollback trigger)"; F=1; T=1; }
if serving_identity afldb "$(realpath "$ROOT/releases/$NEW_ID")" "$SUP_NEW"; then echo "PASS 3 identity: 18a018d6 supervisor in releases/$NEW_ID, workers 1 and 2, names 1/1"
else echo "FAIL 3 identity (rollback trigger)"; F=1; T=1; fi
OUT=$(npx --no-install tsx tools/maintenance/revalidate-season.ts --season 2026 2>&1) && RC=0 || RC=$?
printf '%s\n' "$OUT" | tail -n 5; echo "revalidate exit=$RC"
if revalidate_ordinals "$OUT" "$RC" 2026; then echo "PASS 4 functional revalidation 2/2, workers 1 and 2"
else echo "FAIL 4 functional revalidation (NOT a rollback trigger; record, owner; never restart again)"; F=1; fi
systemctl show afldb -p ActiveState -p NRestarts -p InvocationID -p ActiveEnterTimestamp
[ $F = 0 ] && echo "P5 RESULT ACCEPT PASS (1-4)" || { [ $T = 1 ] && echo "P5 RESULT FAIL: ROLLBACK TRIGGER (1, 2 or 3)" || echo "P5 RESULT FAIL: check 4 only (owner decides; not a rollback trigger)"; exit 1; }
}
if [ "${R1_LIB_ONLY:-0}" = 1 ]; then return 0 2>/dev/null || exit 0; fi
main "$@" < /dev/null
