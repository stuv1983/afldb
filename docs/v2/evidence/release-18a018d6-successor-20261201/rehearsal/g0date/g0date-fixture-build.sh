#!/usr/bin/env bash
# g0date-fixture-build.sh: builds ONE DANGLING FIXTURE commit on top of <BASEREV> that re-dates the G0 verify packet and the packet scripts to
# a FIXTURE sitting date, in exactly the forms the real re-dating takes (N = D + 1 day), so that g0date-run.sh can be shaken out before the
# owner supplies the real date. The fixture date is NOT a sitting date. It moves no branch or ref: git commit-tree writes a commit object nothing
# points to (reachable only by its printed sha until `git gc` prunes it), through a TEMPORARY index (GIT_INDEX_FILE); the worktree and the real
# index are never touched. Usage: bash g0date-fixture-build.sh <BASEREV> <D YYYY-MM-DD> <CUTOFF HH:MM>     prints "FIXTURE <commit sha>"
#   R7/verify    g0-core.sh:18 -> DAY=${1:-}; [[ $DAY =~ ^(D|N)$ ]] || { echo "STOP usage: <YYYY-MM-DD Melbourne date of the run, D or N>"; exit 2; }
#                wrapper :378 -> "    [ $# = 1 ] && [[ $1 =~ ^(D|N)$ ]] || usage; D=$1"; wrapper :91 comment's date list -> D and N;
#                then build-sums.sh (bundle/SHA256SUMS, the wrapper's BUNDLE_SHA, verify/SHA256SUMS), and build-sums.sh --check
#   PKT/scripts  SITTING_DATE='D' in r1-p1-precheck.sh, r1-p2-ff.sh, r1-p3-build.sh, r1-rawhead.sh; r1-p4-gate-promote.sh CUTOFF_LOCAL='D HH:MM'
#                and RESTART_BY_LOCAL='D HH:MM+5'; scripts/SHA256SUMS regenerated (its regeneration is first checked to reproduce the base's)
#   plus the files beside this one (the driver, its container and fake-ssh helpers, this builder), taken from the working tree as they stand.
set -uo pipefail; export LC_ALL=C
[ $# = 3 ] || { echo "usage: bash g0date-fixture-build.sh <BASEREV> <D YYYY-MM-DD> <CUTOFF HH:MM>"; exit 2; }
BASEREV=$1; D=$2; CUT=$3
[[ $D =~ ^[0-9]{4}-[0-9]{2}-[0-9]{2}$ && $CUT =~ ^[0-2][0-9]:[0-5][0-9]$ ]] && [ "$(date -u -d "$D" +%F 2> /dev/null)" = "$D" ] || { echo "STOP bad date or cutoff"; exit 2; }
N=$(date -u -d "$D + 1 day" +%F); RST=$(date -u -d "$D $CUT:00 + 5 minutes" +%H:%M)
ALT="$D|$N"; [ -z "${G0DATE_EXTRA_DATE:-}" ] || ALT="$D|$N|$G0DATE_EXTRA_DATE"   # G0DATE_EXTRA_DATE=<date>: a THIRD accepted date (the part-4 full-PASS fixture accepts today); never for a driver run
SELFD=$(cd "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P) || exit 2
TOP=$(git -C "$SELFD" rev-parse --show-toplevel) || exit 2; PFX=$(git -C "$SELFD" rev-parse --show-prefix)
BASE=$(git -C "$TOP" rev-parse --verify --quiet "$BASEREV^{commit}") || { echo "STOP unknown revision $BASEREV"; exit 2; }
PKT=docs/v2/evidence/release-18a018d6-successor-20261201
R7=docs/v2/evidence/backlog-20261121/r6-20261125/review-fixes-r7-20261128
W=$(mktemp -d) || exit 2; trap 'rm -rf "$W"' EXIT
fail() { echo "STOP $*"; exit 1; }
# ---- the verify packet
mkdir -p "$W/x" && git -C "$TOP" archive "$BASE" -- "$R7/verify" "$PKT/scripts" | tar -x -C "$W/x" || fail "archive"
V=$W/x/$R7/verify; S=$W/x/$PKT/scripts
repl() { # <file> <line> <expected old line text> <new line text>
  local cur; cur=$(sed -n "$2p" "$1"); [ "$cur" = "$3" ] || fail "$1 line $2 is not the expected old form: [$cur]"
  NEWL=$4 awk -v n="$2" 'NR == n { print ENVIRON["NEWL"]; next } { print }' "$1" > "$1.new" && mv "$1.new" "$1" || fail "rewrite $1"
}
repl "$V/bundle/g0-core.sh" 18 'DAY=${1:-}; [[ $DAY =~ ^2026-11-2[4-9]$ ]] || { echo "STOP usage: <YYYY-MM-DD Melbourne date of the run, 2026-11-24..29>"; exit 2; }' \
  "DAY=\${1:-}; [[ \$DAY =~ ^($ALT)\$ ]] || { echo \"STOP usage: <YYYY-MM-DD Melbourne date of the run, $D or $N>\"; exit 2; }"
repl "$V/afldb-verify-call.sh" 378 '    [ $# = 1 ] && [[ $1 =~ ^2026-11-2[4-9]$ ]] || usage; D=$1' "    [ \$# = 1 ] && [[ \$1 =~ ^($ALT)\$ ]] || usage; D=\$1"
grep -q '(2026-11-24\.\.29 are AEDT)' <(sed -n 91p "$V/afldb-verify-call.sh") || fail "wrapper :91 is not the expected old form"
sed -i "91s/(2026-11-24\.\.29 are AEDT)/($D and $N are AEDT)/" "$V/afldb-verify-call.sh"
bash "$V/build-sums.sh" > "$W/bs1.log" 2>&1 && bash "$V/build-sums.sh" --check > "$W/bs2.log" 2>&1 || { cat "$W/bs1.log" "$W/bs2.log"; fail "build-sums.sh"; }
tail -1 "$W/bs1.log"; tail -1 "$W/bs2.log"
# ---- the packet scripts
sums() { (cd "$1" && for f in $(ls -A | grep -vx SHA256SUMS | LC_ALL=C sort); do printf '%s  %s\n' "$(sha256sum < "$f" | cut -c1-64)" "$f"; done); }
[ "$(sums "$S")" = "$(cat "$S/SHA256SUMS")" ] || fail "scripts/SHA256SUMS at the base is not reproduced by the regeneration rule (sha256sum of each file, C-sorted)"
for f in r1-p1-precheck r1-p2-ff r1-p3-build r1-rawhead; do
  grep -c "^SITTING_DATE='PENDING' " "$S/$f.sh" | grep -qx 1 || fail "$f.sh has no single PENDING SITTING_DATE"
  sed -i "s/^SITTING_DATE='PENDING' /SITTING_DATE='$D' /" "$S/$f.sh"
done
grep -c "^CUTOFF_LOCAL='PENDING' " "$S/r1-p4-gate-promote.sh" | grep -qx 1 && grep -c "^RESTART_BY_LOCAL='PENDING' " "$S/r1-p4-gate-promote.sh" | grep -qx 1 || fail "p4 literals are not PENDING"
sed -i "s/^CUTOFF_LOCAL='PENDING' /CUTOFF_LOCAL='$D $CUT' /; s/^RESTART_BY_LOCAL='PENDING' /RESTART_BY_LOCAL='$D $RST' /" "$S/r1-p4-gate-promote.sh"
sums "$S" > "$S/SHA256SUMS"
# ---- the commit (temporary index; no ref moves)
IDX=$W/index; export GIT_INDEX_FILE=$IDX
git -C "$TOP" read-tree "$BASE" || fail "read-tree"
put() { # <path in repo> <file with the bytes>
  local mode=100644 old sha; old=$(git -C "$TOP" ls-tree "$BASE" -- "$1" | cut -d' ' -f1); [ -z "$old" ] || mode=$old
  sha=$(git -C "$TOP" hash-object -w --no-filters "$2") || fail "hash-object $1"
  git -C "$TOP" update-index --add --cacheinfo "$mode,$sha,$1" || fail "update-index $1"
}
if [ -z "${G0DATE_DRIVER_ONLY:-}" ]; then   # G0DATE_DRIVER_ONLY=1: only the driver files go in (the OLD-form control: g0date-run.sh must STOP on the old regex)
while read -r rel; do put "$R7/verify/$rel" "$V/$rel"; done < <(cd "$V" && find . -type f | sed 's#^\./##' | sort)
while read -r rel; do put "$PKT/scripts/$rel" "$S/$rel"; done < <(cd "$S" && find . -type f | sed 's#^\./##' | sort)
fi
for f in "$SELFD"/*.sh; do put "$PFX$(basename "$f")" "$f"; done
TREE=$(git -C "$TOP" write-tree) || fail "write-tree"
export GIT_AUTHOR_NAME=g0date-fixture GIT_AUTHOR_EMAIL=g0date@invalid GIT_COMMITTER_NAME=g0date-fixture GIT_COMMITTER_EMAIL=g0date@invalid
C=$(git -C "$TOP" commit-tree "$TREE" -p "$BASE" -m "FIXTURE (dangling, never a sitting date): G0 packet re-dated to D=$D N=$N; scripts SITTING_DATE=$D CUTOFF_LOCAL='$D $CUT' RESTART_BY_LOCAL='$D $RST'; g0date driver files") || fail "commit-tree"
echo "FIXTURE $C (base ${BASE:0:8}, D=$D N=$N, tree $TREE; dangling: no ref points at it)"
