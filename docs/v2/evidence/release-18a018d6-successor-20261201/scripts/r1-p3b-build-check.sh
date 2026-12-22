#!/usr/bin/env bash
# D4 SUCCESSOR FORM (1 Dec 2026; owner decision D4: CAND 18a018d6 replaces the stale candidate 17822b29; PREPARED, NOT RUN, NOT APPROVED): predecessor docs/v2/evidence/release-17822b29-20261124/scripts/r1-p3b-build-check.sh at 18a018d6, sha256 5e51be60dbae2cc2e64a78315e5b312ad6038e9cbe5443751212ab93d9ac8e0c.
# Roles: PREP/main = origin/main = afldb-gate-reviewed^{} ON THE DAY, read and verified by RUNBOOK section 0a and never a packet literal (it was 1175f212, then d28d7160, on 2 Dec); never a release target); CAND = 3439bb3f3c5ebb369deb05b47315a0f8be7c8310 (release id prefix 3439bb3f3c5e-); OLD = 17822b29e6de... (the stale candidate, prefix 17822b29e6de-, now refused here); SERVE/CUR = 7d92042f (serving, rollback target).
# Executable changes: the CAND constant and the release-id pattern (^18a018d6c086-...) with its STOP message; nothing else.
# D4 AMENDED FORM (2 Dec 2026; the owner amended D4: CAND a21eeb05, PR #8 = 18a018d6 plus the test typings fix, replaces 18a018d6; PREPARED, NOT RUN, NOT APPROVED): predecessor this file at SREV4 f83c19cc. Amended changes: the shared D4 amended checks block; HEAD and clean via r1_at_cand (`git status` exit 0 with empty porcelain).
# DATED PACKET (2026-12-02; comment only; PREPARED, NOT RUN, NOT APPROVED): predecessor this file at SREV4 1ccc333f. Only the role comment changed (PREP is read and verified on the day by RUNBOOK section 0a, never a literal). No code change.
# CAND5 RE-PIN FORM (8 Dec 2026; owner decision D-R1: CAND 24a21815 replaces a21eeb05; UNDATED; PREPARED, NOT RUN, NOT APPROVED): predecessor this file at SREV4 3ba4f3ea. Changes: the CAND literal and the NEW_ID prefix 24a21815706d-; the checks-block comment.
# CAND-M RE-PIN FORM (22 Dec 2026; owner decision D-R1b: CAND 3439bb3f replaces 24a21815; UNDATED; PREPARED, NOT RUN, NOT APPROVED): predecessor this file at SREV4 0da4fe66. Changes: the CAND literal and the NEW_ID prefix 3439bb3f3c5e-; new release_contract: release.json siteDesign classic/db, migrationHead 119 and migrationLedger ok (119 rows, base 118, pending exactly 119), called after release_pins.
# Release 3439bb3f, block P3b: post-build checks (read-only) BEFORE any promotion. PRODUCTION, as arm.
# Waits up to 9 min for BUILD_EXIT, then requires: BUILD_EXIT=0; the release id starts 3439bb3f3c5e-; release.json revision is the
# full CAND; the release's deploy/server-cluster.mjs is byte-equal to Git blob CAND:deploy/server-cluster.mjs (sha256 4e8ea9b5...)
# and its MANIFEST pins that hash (so promotion selects these supervisor bytes); release.mjs verify PASS; links untouched.
# Any failure: STOP before promotion; production unchanged; the unpromoted release directory is harmless.
# Prints NEW_ID and the new BUILD_ID (for S9, the browser check and the rollback record).
# Run: tr -d '\r' < "$SUCC4/r1-p3b-build-check.sh" | MSYS_NO_PATHCONV=1 C:/Windows/System32/OpenSSH/ssh.exe -o BatchMode=yes afldb bash -s -- <LOG>
#      (MSYS_NO_PATHCONV=1 on ssh.exe: Git Bash would otherwise rewrite the /home/arm/... argument; Sunday defect D2)
# Test seam: R1_LIB_ONLY=1 when sourced; release_pins <release-dir> <revision> <supervisor-sha256>; release_contract <release-dir> (CAND-M: release.json siteDesign classic/db,
# migrationHead 119 and migrationLedger ok with 119 rows and pending exactly 119_draftguru_gate_app_read.sql).
release_pins() { # release-dir revision supervisor-sha256
  local rel=$1 rev=$2 sup=$3 r h
  r=$(node -e 'process.stdout.write(String(JSON.parse(require("fs").readFileSync(process.argv[1],"utf8")).revision))' "$rel/release.json") || { echo "STOP release.json unreadable"; return 1; }
  [ "$r" = "$rev" ] || { echo "STOP release.json revision $r is not $rev; do NOT promote"; return 1; }
  h=$(sha256sum < "$rel/deploy/server-cluster.mjs" | cut -c1-64) || { echo "STOP no supervisor in the release"; return 1; }
  [ "$h" = "$sup" ] || { echo "STOP release supervisor sha256 $h is not the pinned blob $sup; do NOT promote"; return 1; }
  grep -qx "$sup  deploy/server-cluster.mjs" "$rel/MANIFEST.sha256" || { echo "STOP MANIFEST does not pin deploy/server-cluster.mjs = $sup"; return 1; }
  echo "PASS release.json revision = $rev; supervisor = Git blob ($sup) and pinned in MANIFEST.sha256"
}
release_contract() { # release-dir: the CAND-M build contract in release.json: site design classic/db, migration head 119, migrationLedger ok (119 rows, base 118, pending exactly 119)
  local rel=$1 out
  out=$(node -e '
const fs=require("fs");const j=JSON.parse(fs.readFileSync(process.argv[1],"utf8"));
const H119="119_draftguru_gate_app_read.sql",H118="118_fixtures_unconfirmed_participants.sql";
const D119="e8692e64e5224fef1d191fd6a4551b303f0387cbf05627f53fd1cd72816003cf",D118="e3ffb49ed6c57416d7d8773be318c0087edd4a0777a9efccf865e700363d8a0b";
const s=j.siteDesign,l=j.migrationLedger,bad=[];
if(!s||s.design!=="classic"||s.source!=="db")bad.push("siteDesign "+JSON.stringify(s)+" is not classic/db");
if(j.migrationHead!==H119)bad.push("migrationHead "+JSON.stringify(j.migrationHead)+" is not "+H119);
if(!l||l.status!=="ok"||l.rows!==119||l.last!==H119||l.namesDigest!==D119||l.baseRows!==118||l.baseLast!==H118||l.baseNamesDigest!==D118||JSON.stringify(l.pending)!==JSON.stringify([H119])||!Array.isArray(l.problems)||l.problems.length!==0)
  bad.push("migrationLedger "+JSON.stringify(l)+" is not status ok, 119 rows, last "+H119+", base 118, pending exactly ["+H119+"]");
if(bad.length){console.log(bad.join("; "));process.exit(1)}' "$rel/release.json") \
    || { echo "STOP release.json does not carry the CAND-M build contract: ${out:-unreadable}; do NOT promote"; return 1; }
  echo "PASS release.json: siteDesign classic (source db); migrationHead 119_draftguru_gate_app_read.sql; migrationLedger ok (119 rows, last 119_..., names digest e8692e64..., base 118, pending exactly [119_draftguru_gate_app_read.sql])"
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
main() {
set -euo pipefail; export LC_ALL=C
trap 'echo "STOP line $LINENO: $BASH_COMMAND"' ERR
N=/home/arm/.nvm/versions/node/v22.23.2/bin/node; export PATH=/home/arm/.nvm/versions/node/v22.23.2/bin:$PATH
CHK=/home/arm/projects/afldb; ROOT=/home/arm/afldb-releases; cd "$CHK"
CAND=3439bb3f3c5ebb369deb05b47315a0f8be7c8310; CUR=7d92042fd110-XWruOm_9nLCSMY8nGPqYU; PREV=c8d4202a4cb3-aATnIlFOIQjq2z5oDdoHC
SUP_NEW=4e8ea9b5be9cda02a6d1e7251a68ab95887be9a2bf055e67ed03703d1ff81a17
LOG=${1:?LOG}; [[ $LOG =~ ^/home/arm/r1-build-[0-9]{8}T[0-9]{6}Z\.log$ ]]
{ [ "$(hostname)" = afldb-prod ] && [ "$(id -un)" = arm ]; } || { echo "STOP not afldb-prod as arm: refused"; exit 2; }
for i in $(seq 1 108); do grep -q '^BUILD_EXIT=' "$LOG" && break; sleep 5; done
tail -n 5 "$LOG"
if ! grep -q '^BUILD_EXIT=' "$LOG"; then echo "P3b RESULT STILL RUNNING"; exit 0; fi
echo "== R1 P3b $(date -u +%FT%TZ)"
NEW_ID=$(sed -n 's/^release: RELEASE READY \([^ ]*\) .*$/\1/p' "$LOG" | tail -n 1); echo "NEW_ID $NEW_ID"
grep -q '^BUILD_EXIT=0$' "$LOG"; echo "PASS BUILD_EXIT=0"
[[ $NEW_ID =~ ^3439bb3f3c5e-[A-Za-z0-9_-]{1,64}$ ]] || { echo "STOP release id does not start 3439bb3f3c5e-: the tooling did not pin the candidate; do NOT promote"; exit 1; }
r1_at_cand "$CHK" "$CAND" || exit 1   # re-pin r2 (R2-006): before the first checkout tool, and again at the end
release_pins "$ROOT/releases/$NEW_ID" "$CAND" "$SUP_NEW"
release_contract "$ROOT/releases/$NEW_ID" || exit 1
tail -n 1 "$ROOT/events.log"
"$N" deploy/release.mjs verify "$NEW_ID"
echo "BUILD_ID $(cat "$ROOT/releases/$NEW_ID/.next/standalone/.next/BUILD_ID")"
[ "$(readlink "$ROOT/current")" = "releases/$CUR" ]; [ "$(readlink "$ROOT/previous")" = "releases/$PREV" ]; echo "PASS links untouched"
grep -E '^release: (admission|smoke|build:|npm ci:)' "$LOG" || true
r1_at_cand "$CHK" "$CAND" || exit 1
echo "P3b RESULT BUILD PASS $NEW_ID"
}
if [ "${R1_LIB_ONLY:-0}" = 1 ]; then return 0 2>/dev/null || exit 0; fi
main "$@" < /dev/null
