#!/usr/bin/env bash
# Checks every row of ASTRA-FILES.tsv against Git objects. Read-only. Usage: bash verify-astra-files.sh [REPOSITORY]   (default: this checkout)
# Last line: ASTRA FILES PASS n (exit 0), or ASTRA FILES FAIL (exit 1).
set -uo pipefail; H=$(cd "$(dirname "$0")" && pwd); R=${1:-$H}; n=0; bad=0
while IFS=$'\t' read -r part rev sha path; do
  [ "$part" = part ] && continue
  n=$((n + 1)); path=${path%$'\r'}
  t=$(git -C "$R" cat-file -t "$rev:$path" 2> /dev/null) && [ "$t" = blob ] && [ "$(git -C "$R" cat-file blob "$rev:$path" | sha256sum | cut -c1-64)" = "$sha" ] || { bad=$((bad + 1)); echo "FAIL $rev:$path"; }
done < "$H/ASTRA-FILES.tsv"
[ "$n" -gt 0 ] && [ "$bad" = 0 ] && { echo "ASTRA FILES PASS $n"; exit 0; }
echo "ASTRA FILES FAIL: $bad of $n"; exit 1
