#!/usr/bin/env bash
# B21: row 0's own ref check, run by hand in an isolated scratch repository. Read-only towards GitHub (one fetch); nothing in the caller's clone changes.
# Usage: bash b21-check.sh   (from any checkout that holds SREV4 and CAND-M). The two functions are the shipped bytes of r1-ready.sh at SREV4.
# Also lists every origin branch that carries a migration numbered 121 or above (row 0 does not refuse a non-colliding one). Exit 0 only when all is clean.
set -uo pipefail; export LC_ALL=C
SREV4=f60ee471d1fabd71cad41a65f4c558b7566b8de3; CAND=3439bb3f3c5ebb369deb05b47315a0f8be7c8310; URL=https://github.com/stuv1983/afldb.git
TOP=$(git -C "$(dirname "$0")" rev-parse --show-toplevel) || exit 2; OBJ=$(git -C "$TOP" rev-parse --path-format=absolute --git-path objects)
W=$(mktemp -d) || exit 2; trap 'rm -rf "$W"' EXIT; X=$W/x; bad=0
git -C "$TOP" show "$SREV4:docs/v2/evidence/release-18a018d6-successor-20261201/scripts/r1-ready.sh" | tr -d '\r' | sed -n '/^R1_X_/p;/^r1_excluded()/,/^}/p;/^r1_refscan()/,/^}/p' > "$W/fn.sh"
. "$W/fn.sh"; declare -F r1_excluded r1_refscan > /dev/null || { echo "STOP the functions were not found at SREV4"; exit 2; }
git init -q "$X" && printf '%s\n' "$OBJ" > "$X/.git/objects/info/alternates" && git -C "$X" remote add origin "$URL" && git -C "$X" fetch -q --no-tags origin || { echo "STOP fetch"; exit 2; }
M=$(git -C "$X" rev-parse refs/remotes/origin/main)
echo "B21 ref check $(date -u +%FT%TZ); origin/main $M; origin branches $(git -C "$X" for-each-ref refs/remotes/origin | grep -vc '/HEAD$')"
r1_excluded "$X" "$CAND" "$M"; r=$?; echo "r1_excluded exit $r"; [ $r = 0 ] || bad=1
r1_refscan "$X" "$CAND" "$M"; r=$?; echo "r1_refscan exit $r"; [ $r = 0 ] || bad=1
echo "-- migrations numbered 121 or above, per origin branch:"; hi=0
while read -r ref; do case $ref in */HEAD) continue;; esac
  for f in $(git -C "$X" ls-tree --name-only "$ref" src/db/migrations/ | sed 's#.*/##' | awk -F_ '$1 + 0 >= 121'); do echo "${ref#refs/remotes/} $f"; hi=$((hi + 1)); done
done < <(git -C "$X" for-each-ref --format='%(refname)' refs/remotes/origin); echo "-- end: $hi"; [ $hi = 0 ] || bad=1
echo "-- branches:"; git -C "$X" for-each-ref --format='%(refname:lstrip=2) %(objectname)' refs/remotes/origin | grep -v '^origin/HEAD'
[ $bad = 0 ] && echo "B21 RESULT PASS" || { echo "B21 RESULT FAIL"; exit 1; }
