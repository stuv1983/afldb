#!/usr/bin/env bash
# D4 SUCCESSOR FORM (1 Dec 2026; owner decision D4: CAND 18a018d6 replaces the stale candidate 17822b29; PREPARED, NOT RUN, NOT APPROVED): predecessor docs/v2/evidence/backlog-20261121/r6-20261125/review-fixes-r12-20261129/successor/r1-p2-ff.sh at 18a018d6, sha256 a54fbd952f55a5b91ddb4cab9e6d9a823f9bf660b31366a3f2ef137820c69b91.
# Roles: PREP/main = origin/main = afldb-gate-reviewed^{} ON THE DAY, read and verified by RUNBOOK section 0a and never a packet literal (it was 1175f212, then d28d7160, on 2 Dec); never a release target; PREP is origin/main and must descend from CAND); CAND = a21eeb05c18f9885bb7fc7605e056a92201f23de; OLD = 17822b29e6de2b6248cd7ada4221800fd81e0003 (the stale candidate; the 24 Nov P2 left the production checkout there); SERVE = 7d92042fd11010eaa20966e2f49ae7a93e286568 (serving, rollback target); TESTED = 6953898083f184e9624996dc97b74884e5262250.
# Executable changes (p2_checks only; the r12 use lease block and main are untouched): constants re-pinned (OLD added; DELTA 2460 paths, DELTA_EXEC 40 lines, D4_DELTA, TREE_APP, TREE_APP_D4); start HEAD in {SERVE, OLD, CAND}; new checks TESTED..OLD ancestry and records-only, OLD..CAND ancestry, TREE_APP of OLD = TESTED, D4_DELTA of OLD..CAND = the six D4 paths, TREE_APP_D4 of CAND = TESTED; the final file listing prints same/CHANGED against SERVE and against OLD (and adds deploy/release.mjs to it).
# D4 AMENDED FORM (2 Dec 2026; the owner amended D4: CAND a21eeb05, PR #8 = 18a018d6 plus the test typings fix, replaces 18a018d6; PREPARED, NOT RUN, NOT APPROVED): predecessor this file at SREV4 f83c19cc. Amended changes: the SITTING_DATE literal, checked before the lease; the shared D4 amended checks block; the start and post-merge checkout checks require `git status` exit 0 with empty porcelain (r1_start_checkout, r1_at_cand); DELTA, DELTA_EXEC and D4_DELTA re-derived for a21eeb05 (TREE_APP and TREE_APP_D4 unchanged).
# ASTRA R1 FORM (2 Dec 2026, Astra's review of afe99c12, MED 1; PREPARED, NOT RUN, NOT APPROVED): p2_checks STOPs when `git fetch origin` fails, before origin/main is read, so a cached origin/main equal to PREP can no longer pass for the remote's.
# DATED FORM (2026-12-02; owner sitting date 2026-12-02; PREPARED, NOT RUN, NOT APPROVED): predecessor this file at SREV4 1ccc333f. Changes: SITTING_DATE='2026-12-02'; the role comment (PREP is read and verified on the day by RUNBOOK section 0a, never a literal). No other code change.
# R6 r12 SUCCESSOR FORM (29 Nov 2026, Astra release case 3; OPEN pending Astra's re-review): r1-p2-ff.sh of release-17822b29, the original
# (sha256 d3dfe89318ae07ffc43aa0de6c8190c42e8d8a80815217932d1b1682ceb8ffc9, docs/v2/evidence/release-17822b29-20261124/scripts/, byte-identical and still in the approved packet
# b4e9e584) plus the use lease below. It runs only inside an ACTIVE r12 access hold, named by HOLD_ID (its last argument).
# Release a21eeb05 (D4 successor), block P2: fast-forward the production checkout to CAND = a21eeb05 EXACTLY (never to a later
# origin/main = PREP, read on the day by RUNBOOK section 0a). The start HEAD is SERVE 7d92042f, or OLD 17822b29 (the 24 Nov P2 left the checkout there), or
# CAND on a re-run. PRODUCTION, as arm. Writes: the checkout only (git fetch + ff). The running site, the release links and the
# database are untouched; the service does not run from the checkout (P1 route check).
# Why the fast-forward: acceptance runs tools/maintenance/revalidate-season.ts and deploy/post-install-check.sh (a D4 path) FROM THE
# CHECKOUT, and the checkout must match the serving release afterwards. Side effect, named here: the backup units, the settle units
# and the R6 helpers run checkout files, so from now on they run the a21eeb05 versions (printed at the end, same/CHANGED against
# both SERVE and OLD). Two of the six D4 paths are maintenance scripts (tools/maintenance/scheduled-backup.sh and offhost-pull.sh);
# this script does not assert that R6's pinned blobs are unchanged at CAND.
# STOP before any change when: `git fetch origin` fails; origin/main != PREP; CAND not an ancestor of PREP; start HEAD not SERVE, OLD or CAND; not clean;
# TESTED 69538980 (Astra: READY FOR ATTENDED APPLICATION RELEASE) not an ancestor of OLD, or OLD not an ancestor of CAND; the
# 7d92042f..CAND raw delta (2460 paths, every blob) != the reviewed sha256; its non-records part (40 paths) != the reviewed
# sha256; any migration, dependency, Next config, unit or drop-in change SERVE..CAND; deploy/server-cluster.mjs at CAND != the
# pinned blob; TESTED..OLD touches anything but records and tests/python; the executable tree of OLD or TESTED (minus records and
# tests/python) != the reviewed pin; the OLD..CAND non-records delta != the reviewed pin (exactly the six D4 paths:
# deploy/post-install-check.sh, deploy/release.mjs, tests/deploy-release.test.ts, tests/deploy-web-unit.test.ts,
# tools/maintenance/offhost-pull.sh, tools/maintenance/scheduled-backup.sh); the executable tree minus those six paths of CAND or
# TESTED != the reviewed pin (so CAND's application tree is the reviewed 69538980 tree except the six D4 paths).
# Run (r14, Astra r13 MED 2): only as RUNBOOK section 4's P2 row prints it, from "$SUCC4", which the RUNBOOK section 0 successor block
# sets only on SUCC4 VERIFIED; a bare r1-p2-ff.sh in the staged scripts/ directory is the HISTORICAL P2, which takes no lease:
#   tr -d '\r' < "$SUCC4/r1-p2-ff.sh" | C:/Windows/System32/OpenSSH/ssh.exe -o BatchMode=yes afldb bash -s -- <PREP 40 hex> <HOLD_ID>
# Test seam: R1_LIB_ONLY=1 when sourced; p2_checks <checkout> <prep> [<pre-ff hook>] runs every check and the ff in another clone.
# r12: main passes the hook "afldb_lease_check <HOLD_ID> before-ff", run immediately before the merge (the lease still held).
p2_checks() { # checkout prep
  local chk=$1 PREP=$2 hook=${3:-} HEAD0 OM D D4 TO TC TT TC4 TT4 f
  local SERVE=7d92042fd11010eaa20966e2f49ae7a93e286568 OLD=17822b29e6de2b6248cd7ada4221800fd81e0003 CAND=a21eeb05c18f9885bb7fc7605e056a92201f23de TESTED=6953898083f184e9624996dc97b74884e5262250
  local DELTA=46e62d7bea52e6210baf79f837e2a3e57ad9779693fcdd5e70344f2f089bf47f      # 7d92042f..CAND --raw, 2460 paths
  local DELTA_EXEC=d25f6b26eace867ef849456283573c2cc41991b3d94c39415fbbcf6c868d6f52 # its 40 non-records lines
  local D4_DELTA=37bfa08a1159fe9b4a11bbd2bf3c6170f8b6e0a547c131330249d98008ff69d8   # 17822b29..CAND --raw non-records lines: exactly the six D4 paths
  local TREE_APP=a8c3623f918ec01b913520329aa952d7e7d2b6409784ec6ed821c03af8c2ab7c   # ls-tree -r minus records and tests/python: OLD 17822b29 = TESTED 69538980 (the reviewed basis)
  local TREE_APP_D4=70807dd4a656c0d0c23fdb279a9e18474c4b07864d5289217eb7cd25bb63663d # the same minus the six D4 paths: CAND = TESTED 69538980
  local SUP_NEW=4e8ea9b5be9cda02a6d1e7251a68ab95887be9a2bf055e67ed03703d1ff81a17
  local REC='^(docs/|documentation/|issues/|[^/]+[.]md$)'
  cd "$chk"
  r1_start_checkout "$chk" "$SERVE" "$OLD" "$CAND" || return 1   # D4 amended: git status must exit 0 AND print nothing
  HEAD0=$(git rev-parse HEAD)
  # Astra r1 MED 1 (2 Dec): p2_checks runs as `p2_checks ... || exit 1`, where set -e is off, so a failed fetch must be caught here; a
  # cached refs/remotes/origin/main left by an earlier fetch would otherwise be compared with PREP as if it were the remote's.
  git fetch origin || { local rc=$?; echo "STOP git fetch origin failed (exit $rc): origin/main cannot be confirmed against the approved pin; HEAD and the working tree are unchanged"; return 1; }
  OM=$(git rev-parse refs/remotes/origin/main); echo "origin/main = $OM"
  [ "$OM" = "$PREP" ] || { echo "STOP unexpected remote drift: origin/main is $OM, the approved pin is $PREP"; return 1; }
  git cat-file -e "$CAND^{commit}" && git cat-file -e "$OLD^{commit}" && git cat-file -e "$TESTED^{commit}" || { echo "STOP CAND, OLD or TESTED missing"; return 1; }
  git merge-base --is-ancestor "$CAND" "$PREP" || { echo "STOP CAND is not an ancestor of PREP"; return 1; }; echo "PASS CAND is an ancestor of origin/main"
  git merge-base --is-ancestor "$HEAD0" "$CAND" || { echo "STOP no fast-forward"; return 1; }; echo "PASS start HEAD is an ancestor of (or equal to) CAND"
  git merge-base --is-ancestor "$TESTED" "$OLD" || { echo "STOP TESTED is not an ancestor of OLD"; return 1; }; echo "PASS tested 69538980 is an ancestor of OLD 17822b29"
  git merge-base --is-ancestor "$OLD" "$CAND" || { echo "STOP OLD is not an ancestor of CAND"; return 1; }; echo "PASS OLD 17822b29 is an ancestor of CAND"
  D=$(git -c core.quotepath=true diff --raw --no-abbrev --no-renames "$SERVE" "$CAND")
  [ "$(printf '%s\n' "$D" | sha256sum | cut -c1-64)" = "$DELTA" ] || { echo "STOP 7d92042f..CAND raw delta differs from the reviewed $DELTA"; return 1; }
  echo "PASS 7d92042f..CAND raw delta = reviewed $DELTA ($(printf '%s\n' "$D" | wc -l) paths)"
  [ "$(printf '%s\n' "$D" | awk -F'\t' -v r="$REC" '$2 !~ r' | sha256sum | cut -c1-64)" = "$DELTA_EXEC" ] || { echo "STOP non-records delta differs"; return 1; }
  echo "PASS non-records part = reviewed $DELTA_EXEC:"; printf '%s\n' "$D" | awk -F'\t' -v r="$REC" '$2 !~ r {print "  " $2}'
  [ -z "$(git diff --name-only "$SERVE" "$CAND" -- src/db/migrations package.json package-lock.json next.config.ts deploy/afldb.service deploy/afldb.service.d)" ] \
    || { echo "STOP a migration, dependency, Next config, unit or drop-in changed"; return 1; }
  echo "PASS no migration, dependency, Next config, unit or drop-in change"
  [ "$(git cat-file blob "$CAND:deploy/server-cluster.mjs" | sha256sum | cut -c1-64)" = "$SUP_NEW" ] || { echo "STOP supervisor blob differs from $SUP_NEW"; return 1; }
  echo "PASS supervisor deploy/server-cluster.mjs at CAND = pinned $SUP_NEW (ISSUE-362 trace route class; inert while AFLDB_TRACE_REQUESTS is unset)"
  [ -z "$(git diff --name-only --no-renames "$TESTED" "$OLD" | awk -v r="$REC" '$0 !~ r && $0 !~ /^tests\/python\//')" ] || { echo "STOP TESTED..OLD touches application files"; return 1; }
  echo "PASS 69538980..17822b29 = records and tests/python only ($(git diff --name-only "$TESTED" "$OLD" | wc -l) paths)"
  TO=$(git ls-tree -r "$OLD" | awk -F'\t' -v r="$REC" '$2 !~ r && $2 !~ /^tests\/python\//' | sha256sum | cut -c1-64)
  TT=$(git ls-tree -r "$TESTED" | awk -F'\t' -v r="$REC" '$2 !~ r && $2 !~ /^tests\/python\//' | sha256sum | cut -c1-64)
  [ "$TO" = "$TT" ] && [ "$TO" = "$TREE_APP" ] || { echo "STOP application tree of OLD differs from the tested tree"; return 1; }
  echo "PASS application tree OLD 17822b29 = 69538980 = $TREE_APP"
  D4=$(git -c core.quotepath=true diff --raw --no-abbrev --no-renames "$OLD" "$CAND" | awk -F'\t' -v r="$REC" '$2 !~ r')
  [ "$(printf '%s\n' "$D4" | sha256sum | cut -c1-64)" = "$D4_DELTA" ] || { echo "STOP 17822b29..CAND non-records delta differs from the reviewed $D4_DELTA"; return 1; }
  echo "PASS 17822b29..CAND non-records delta = reviewed $D4_DELTA (the six D4 paths):"; printf '%s\n' "$D4" | sed 's/^/  /'
  TC4=$(git ls-tree -r "$CAND" | awk -F'\t' -v r="$REC" '$2 !~ r && $2 !~ /^tests\/python\// && $2 !~ /^(deploy\/post-install-check\.sh|deploy\/release\.mjs|tests\/deploy-release\.test\.ts|tests\/deploy-web-unit\.test\.ts|tools\/maintenance\/offhost-pull\.sh|tools\/maintenance\/scheduled-backup\.sh)$/' | sha256sum | cut -c1-64)
  TT4=$(git ls-tree -r "$TESTED" | awk -F'\t' -v r="$REC" '$2 !~ r && $2 !~ /^tests\/python\// && $2 !~ /^(deploy\/post-install-check\.sh|deploy\/release\.mjs|tests\/deploy-release\.test\.ts|tests\/deploy-web-unit\.test\.ts|tools\/maintenance\/offhost-pull\.sh|tools\/maintenance\/scheduled-backup\.sh)$/' | sha256sum | cut -c1-64)
  [ "$TC4" = "$TT4" ] && [ "$TC4" = "$TREE_APP_D4" ] || { echo "STOP application tree of CAND minus the six D4 paths differs from the tested tree"; return 1; }
  echo "PASS application tree minus the six D4 paths: CAND = 69538980 = $TREE_APP_D4"
  if [ -n "$hook" ]; then $hook || return 1; fi   # r12: the hold is re-checked under the lease, the last act before the merge
  if [ "$HEAD0" != "$CAND" ]; then git merge --ff-only "$CAND"; else echo "NOTE start HEAD already CAND (re-run): no merge"; fi
  r1_at_cand "$chk" "$CAND" || { echo "STOP HEAD or git status after the merge"; return 1; }
  echo "-- checkout files run by units and acceptance (now the a21eeb05 versions; same/CHANGED against SERVE 7d92042f and against OLD 17822b29)"
  for f in tools/maintenance/scheduled-backup.sh tools/maintenance/backup.sh tools/maintenance/restore-test.sh tools/maintenance/revalidate-season.ts \
           src/lib/acquisition/season-revalidation.ts deploy/post-install-check.sh deploy/release.mjs deploy/afldb-settle-afl-api.sh deploy/afldb-settle-failure-status.sh \
           deploy/Caddyfile.production deploy/host-policy/needrestart-afldb-hold.conf deploy/host-policy/apt-52-afldb-unattended.conf; do
    printf '  %s vsSERVE=%s vsOLD=%s %s\n' "$(sha256sum < "$f" | cut -c1-64)" "$([ -z "$(git diff --name-only "$SERVE" "$CAND" -- "$f")" ] && echo same || echo CHANGED)" "$([ -z "$(git diff --name-only "$OLD" "$CAND" -- "$f")" ] && echo same || echo CHANGED)" "$f"
  done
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

# --- D4 amended checks (2 Dec 2026): byte-identical in r1-p1-precheck.sh, r1-p2-ff.sh, r1-p3-build.sh, r1-p3b-build-check.sh,
# r1-p4-gate-promote.sh, r1-p5-accept.sh, r1-rawhead.sh and r1-rollback.sh. Each check prints PASS only on its own success path and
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

# The sitting date. PENDING until the owner (Stu) approves a sitting date and window; P2 then STOPs before the lease and before any
# fetch or merge. A value is new bytes: a new tested commit, a new manifest pin and a new review. Never an argument or an environment variable.
SITTING_DATE='2026-12-02'      # the sitting date (owner sitting date), Australia/Melbourne, YYYY-MM-DD; a change is new bytes: a new tested commit, a new SREV4 and manifest pin, a new review and a new approval

main() {
set -euo pipefail; export LC_ALL=C
trap 'echo "STOP line $LINENO: $BASH_COMMAND"' ERR
N=/home/arm/.nvm/versions/node/v22.23.2/bin/node; export PATH=/home/arm/.nvm/versions/node/v22.23.2/bin:$PATH
CHK=/home/arm/projects/afldb
PREP=${1:?PREP}; [[ $PREP =~ ^[0-9a-f]{40}$ ]]; HOLD_ID=${2:?HOLD_ID}
echo "== R1 P2 $(date -u +%FT%TZ)"
{ [ "$(hostname)" = afldb-prod ] && [ "$(id -un)" = arm ]; } || { echo "STOP not afldb-prod as arm: refused"; exit 2; }
r1_sitting_date "$SITTING_DATE" || exit 1
afldb_lease "$HOLD_ID" || exit 1
p2_checks "$CHK" "$PREP" "afldb_lease_check $HOLD_ID before-ff" || exit 1
cd "$CHK"
"$N" deploy/release.mjs status
"$N" deploy/release.mjs check-node-modules --checkout "$CHK" || echo "RECORD check-node-modules exit=$? (record; not a stop: package-lock.json is unchanged)"
echo "P2 RESULT PASS"
}
if [ "${R1_LIB_ONLY:-0}" = 1 ]; then return 0 2>/dev/null || exit 0; fi
main "$@" < /dev/null
