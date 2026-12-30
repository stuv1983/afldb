#!/usr/bin/env bash
# B21, read-only, in a clone of the repository: no branch on GitHub holds a migration 121 or above, two migrations with one number, or one name with two contents.
# Last line B21 PASS (exit 0) or B21 FAIL (exit 1). The candidate counts as a branch.
set -euo pipefail
git fetch -q --prune origin
refs=$(git for-each-ref --format='%(refname)' refs/remotes/origin | grep -v '/HEAD$'); n=$(wc -l <<< "$refs"); bad=0
[ "$n" = "$(git ls-remote --heads origin | wc -l)" ] || { echo "not every branch was fetched"; bad=1; }
all=$(for r in $refs 3439bb3f3c5ebb369deb05b47315a0f8be7c8310; do git ls-tree "$r" src/db/migrations/ | awk -v r="$r" '{sub(".*/", "", $4); if ($4 ~ /^[0-9][0-9][0-9]_.*[.]sql$/) print $4, $3, r}' || exit 1; done)
late=$(awk '$1 >= "121"' <<< "$all"); two=$(awk '{print $1, $2}' <<< "$all" | sort -u | cut -d' ' -f1 | uniq -d); num=$(awk '{print $1}' <<< "$all" | sort -u | cut -c1-3 | uniq -d)
[ -n "$all" ] && [ -z "$late$two$num" ] || { bad=1; echo "121 or above: ${late:-none}"; echo "two contents: ${two:-none}"; echo "one number twice: ${num:-none}"; }
[ "$bad" = 0 ] && echo "B21 PASS, $n branches" || { echo "B21 FAIL"; exit 1; }
