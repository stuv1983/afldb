#!/usr/bin/env bash
# verifier-mutation-test.sh (C8 r5): negative controls of verifier-test.sh. Each line of verifier-mutants.tsv takes one guard out of the wrapper or the checker;
# the suite must then fail in at least one named case. A mutant that survives, or does not apply to exactly one line, is a failure here.
#   bash verifier-mutation-test.sh <out-dir>     MUT_JOBS mutants at once (default 6)
set -uo pipefail; H=$(cd "$(dirname "$0")" && pwd -P); mkdir -p "${1:?out-dir}"; O=$(cd "$1" && pwd -P); T=$(printf '\t')
one() { local id f old new r; IFS=$T read -r id f old new <<< "$1"; MUTATE="$f$T$old$T$new" bash "$H/verifier-test.sh" "$O/$id" > "$O/$id.txt" 2>&1; r=$?
  local k; k=$(cat "$O/$id.txt" "$O/$id/part1.log" 2> /dev/null | sed -nE 's/^TEST ([^ ]+) FAIL .*/\1/p; s/^FAIL outcome of ([^:]+):.*/\1(word)/p' | sort -u)
  if [ $r = 1 ] && [ -n "$k" ]; then echo "MUTANT KILLED $id: $(head -n 4 <<< "$k" | tr '\n' ' ')"; else echo "MUTANT SURVIVED $id (exit $r)"; fi; }
export -f one; export H O T
grep -vE '^(#|$)' "$H/verifier-mutants.tsv" | tr '\n' '\0' | xargs -0 -P "${MUT_JOBS:-6}" -I{} bash -c 'one "$1"' _ {} | sort | tee "$O/summary.txt"
n=$(grep -cvE '^(#|$)' "$H/verifier-mutants.tsv"); k=$(grep -c '^MUTANT KILLED' "$O/summary.txt"); echo "VERIFIER MUTANTS: $k of $n killed"; [ "$k" = "$n" ]
