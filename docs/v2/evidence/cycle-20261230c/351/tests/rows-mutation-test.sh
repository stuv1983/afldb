#!/usr/bin/env bash
# rows-mutation-test.sh (C8 r5): negative controls of rows-test.sh. Each line below removes ONE rule from a script or a printed owner block; the suite must then
# fail in the named case (killed). A mutant that survives, or that does not apply exactly once, is a failure here.
#   bash rows-mutation-test.sh <out-dir> [<commit>]     Linux; ROWS_JOBS mutants at once (default 6)
set -uo pipefail; H=$(cd "$(dirname "$0")" && pwd -P); mkdir -p "${1:?out-dir}"; O=$(cd "$1" && pwd -P); T=$(printf '\t')
one() { local id sec want f old new; IFS=$T read -r id sec want f old new <<< "$1"; RMUT="$f$T$old$T$new" RONLY=$sec bash "$H/rows-test.sh" "$O/$id" ${2:-} > "$O/$id.txt" 2>&1; r=$?
  if [ $r = 1 ] && grep -qE "^ROW FAIL $want" "$O/$id.txt"; then echo "MUTANT KILLED $id by $(grep -c '^ROW FAIL' "$O/$id.txt") case(s), among them $want"; else echo "MUTANT SURVIVED $id (exit $r; $(grep '^ROW FAIL\|^STOP' "$O/$id.txt" | cut -c1-60 | tr '\n' '~'))"; fi; }
export -f one; export H O T
grep -vE '^(#|$)' "$H/rows-mutants.tsv" | tr '\n' '\0' | xargs -0 -P "${ROWS_JOBS:-6}" -I{} bash -c 'one "$1" "$2"' _ {} "${2:-}" | sort | tee "$O/summary.txt"
n=$(grep -cvE '^(#|$)' "$H/rows-mutants.tsv"); k=$(grep -c '^MUTANT KILLED' "$O/summary.txt"); echo "ROWS MUTANTS: $k of $n killed"; [ "$k" = "$n" ]
