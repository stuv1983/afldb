#!/usr/bin/env bash
# D4 SUCCESSOR FORM (1 Dec 2026; owner decision D4: CAND 18a018d6 replaces the stale candidate 17822b29; PREPARED, NOT RUN, NOT APPROVED): predecessor docs/v2/evidence/backlog-20261121/r6-20261125/review-fixes-r12-20261129/successor/r1-p2-ff.sh at 18a018d6, sha256 a54fbd952f55a5b91ddb4cab9e6d9a823f9bf660b31366a3f2ef137820c69b91.
# Roles: BASE/main = dbbfc524 (merge commit; never a release target; PREP is origin/main and must descend from CAND); CAND = 18a018d6c0862f4bf4c24e3f352ece3607bfff65; OLD = 17822b29e6de2b6248cd7ada4221800fd81e0003 (the stale candidate; the 24 Nov P2 left the production checkout there); SERVE = 7d92042fd11010eaa20966e2f49ae7a93e286568 (serving, rollback target); TESTED = 6953898083f184e9624996dc97b74884e5262250.
# Executable changes (p2_checks only; the r12 use lease block and main are untouched): constants re-pinned (OLD added; DELTA 2460 paths, DELTA_EXEC 40 lines, D4_DELTA, TREE_APP, TREE_APP_D4); start HEAD in {SERVE, OLD, CAND}; new checks TESTED..OLD ancestry and records-only, OLD..CAND ancestry, TREE_APP of OLD = TESTED, D4_DELTA of OLD..CAND = the six D4 paths, TREE_APP_D4 of CAND = TESTED; the final file listing prints same/CHANGED against SERVE and against OLD (and adds deploy/release.mjs to it).
# R6 r12 SUCCESSOR FORM (29 Nov 2026, Astra release case 3; OPEN pending Astra's re-review): r1-p2-ff.sh of release-17822b29, the original
# (sha256 d3dfe89318ae07ffc43aa0de6c8190c42e8d8a80815217932d1b1682ceb8ffc9, docs/v2/evidence/release-17822b29-20261124/scripts/, byte-identical and still in the approved packet
# b4e9e584) plus the use lease below. It runs only inside an ACTIVE r12 access hold, named by HOLD_ID (its last argument).
# Release 18a018d6 (D4 successor), block P2: fast-forward the production checkout to CAND = 18a018d6 EXACTLY (never to a later
# origin/main = PREP = BASE dbbfc524). The start HEAD is SERVE 7d92042f, or OLD 17822b29 (the 24 Nov P2 left the checkout there), or
# CAND on a re-run. PRODUCTION, as arm. Writes: the checkout only (git fetch + ff). The running site, the release links and the
# database are untouched; the service does not run from the checkout (P1 route check).
# Why the fast-forward: acceptance runs tools/maintenance/revalidate-season.ts and deploy/post-install-check.sh (a D4 path) FROM THE
# CHECKOUT, and the checkout must match the serving release afterwards. Side effect, named here: the backup units, the settle units
# and the R6 helpers run checkout files, so from now on they run the 18a018d6 versions (printed at the end, same/CHANGED against
# both SERVE and OLD). Two of the six D4 paths are maintenance scripts (tools/maintenance/scheduled-backup.sh and offhost-pull.sh);
# this script does not assert that R6's pinned blobs are unchanged at CAND.
# STOP before any change when: origin/main != PREP; CAND not an ancestor of PREP; start HEAD not SERVE, OLD or CAND; not clean;
# TESTED 69538980 (Astra: READY FOR ATTENDED APPLICATION RELEASE) not an ancestor of OLD, or OLD not an ancestor of CAND; the
# 7d92042f..CAND raw delta (2460 paths, every blob) != the reviewed sha256; its non-records part (40 paths) != the reviewed
# sha256; any migration, dependency, Next config, unit or drop-in change SERVE..CAND; deploy/server-cluster.mjs at CAND != the
# pinned blob; TESTED..OLD touches anything but records and tests/python; the executable tree of OLD or TESTED (minus records and
# tests/python) != the reviewed pin; the OLD..CAND non-records delta != the reviewed pin (exactly the six D4 paths:
# deploy/post-install-check.sh, deploy/release.mjs, tests/deploy-release.test.ts, tests/deploy-web-unit.test.ts,
# tools/maintenance/offhost-pull.sh, tools/maintenance/scheduled-backup.sh); the executable tree minus those six paths of CAND or
# TESTED != the reviewed pin (so CAND's application tree is the reviewed 69538980 tree except the six D4 paths).
# Run (r14, Astra r13 MED 2): only as RUNBOOK section 4's P2 row prints it, from "$SUCC", which the RUNBOOK section 0 successor block
# sets only on SUCC VERIFIED; a bare r1-p2-ff.sh in the staged scripts/ directory is the HISTORICAL P2, which takes no lease:
#   tr -d '\r' < "$SUCC/r1-p2-ff.sh" | C:/Windows/System32/OpenSSH/ssh.exe -o BatchMode=yes afldb bash -s -- <PREP 40 hex> <HOLD_ID>
# Test seam: R1_LIB_ONLY=1 when sourced; p2_checks <checkout> <prep> [<pre-ff hook>] runs every check and the ff in another clone.
# r12: main passes the hook "afldb_lease_check <HOLD_ID> before-ff", run immediately before the merge (the lease still held).
p2_checks() { # checkout prep
  local chk=$1 PREP=$2 hook=${3:-} HEAD0 OM D D4 TO TC TT TC4 TT4 f
  local SERVE=7d92042fd11010eaa20966e2f49ae7a93e286568 OLD=17822b29e6de2b6248cd7ada4221800fd81e0003 CAND=18a018d6c0862f4bf4c24e3f352ece3607bfff65 TESTED=6953898083f184e9624996dc97b74884e5262250
  local DELTA=cd6b45a2969d9e3c2cb2414596c1caf13928e5ca632961c0613206dde9586a53      # 7d92042f..CAND --raw, 2460 paths
  local DELTA_EXEC=8baefef40801008b11e0c97253cb3e7f2b2fdcb5fe3ca8f55871224837e77756 # its 40 non-records lines
  local D4_DELTA=fa15ea41db94c52a0ae0668f25f98562463223ba20f9e8b21f3581138774747d   # 17822b29..CAND --raw non-records lines: exactly the six D4 paths
  local TREE_APP=a8c3623f918ec01b913520329aa952d7e7d2b6409784ec6ed821c03af8c2ab7c   # ls-tree -r minus records and tests/python: OLD 17822b29 = TESTED 69538980 (the reviewed basis)
  local TREE_APP_D4=70807dd4a656c0d0c23fdb279a9e18474c4b07864d5289217eb7cd25bb63663d # the same minus the six D4 paths: CAND = TESTED 69538980
  local SUP_NEW=4e8ea9b5be9cda02a6d1e7251a68ab95887be9a2bf055e67ed03703d1ff81a17
  local REC='^(docs/|documentation/|issues/|[^/]+[.]md$)'
  cd "$chk"
  HEAD0=$(git rev-parse HEAD)
  [ "$HEAD0" = "$SERVE" ] || [ "$HEAD0" = "$OLD" ] || [ "$HEAD0" = "$CAND" ] || { echo "STOP start HEAD $HEAD0 is none of SERVE 7d92042f, OLD 17822b29, CAND 18a018d6"; return 1; }
  [ "$(git rev-parse --abbrev-ref HEAD)" = main ] || { echo "STOP not on main"; return 1; }
  [ -z "$(git status --porcelain)" ] || { echo "STOP checkout not clean"; return 1; }
  echo "PASS start state $HEAD0 on main, clean"
  git fetch origin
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
  [ "$(git rev-parse HEAD)" = "$CAND" ] && [ -z "$(git status --porcelain)" ] || { echo "STOP HEAD or porcelain after the merge"; return 1; }
  echo "PASS HEAD = $(git rev-parse HEAD), porcelain empty"
  echo "-- checkout files run by units and acceptance (now the 18a018d6 versions; same/CHANGED against SERVE 7d92042f and against OLD 17822b29)"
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

main() {
set -euo pipefail; export LC_ALL=C
trap 'echo "STOP line $LINENO: $BASH_COMMAND"' ERR
N=/home/arm/.nvm/versions/node/v22.23.2/bin/node; export PATH=/home/arm/.nvm/versions/node/v22.23.2/bin:$PATH
CHK=/home/arm/projects/afldb
PREP=${1:?PREP}; [[ $PREP =~ ^[0-9a-f]{40}$ ]]; HOLD_ID=${2:?HOLD_ID}
echo "== R1 P2 $(date -u +%FT%TZ)"
{ [ "$(hostname)" = afldb-prod ] && [ "$(id -un)" = arm ]; } || { echo "STOP not afldb-prod as arm: refused"; exit 2; }
afldb_lease "$HOLD_ID" || exit 1
p2_checks "$CHK" "$PREP" "afldb_lease_check $HOLD_ID before-ff"
cd "$CHK"
"$N" deploy/release.mjs status
"$N" deploy/release.mjs check-node-modules --checkout "$CHK" || echo "RECORD check-node-modules exit=$? (record; not a stop: package-lock.json is unchanged)"
echo "P2 RESULT PASS"
}
if [ "${R1_LIB_ONLY:-0}" = 1 ]; then return 0 2>/dev/null || exit 0; fi
main "$@" < /dev/null
