#!/usr/bin/env bash
# Stream G (c24, ISSUE-427): explain the two table-level differences seen in imports/base/compare.md, by column, on
# fresh copies of the bridged base: (1) data_issues O vs M after the unbridged import; (2) draft_picks unbridged vs
# repeat (both variants). Prints only EQUAL/DIFFER per column. Host-only JSON in $G/imports/explain/.
set -uo pipefail
. /mnt/ssd/afldb-cycle-20261224/G/env.sh
X=$G/imports/explain; mkdir -p $X; chmod 700 $X
cmp() { node -e '
  const [a, b] = process.argv.slice(1).map((p) => require(p));
  for (const t of Object.keys(a)) {
    const cols = Object.keys(a[t].perColumn).map((c) => `${c} ${a[t].perColumn[c] === b[t].perColumn[c] ? "EQUAL" : "DIFFER"}`);
    console.log(`${t}: rows ${a[t].withoutKey.rows}/${b[t].withoutKey.rows}; without key ${a[t].withoutKey.h === b[t].withoutKey.h ? "EQUAL" : "DIFFER"}; by column (ordered by key): ${cols.join(", ")}`);
  }' "$1" "$2"; }
for v in O M; do
  D=afldb_v2_g427x${v,,}_test
  [ $v = O ] && CO=$G/src-base || CO=$G/src-fix
  IR drop-db $D --acknowledge-destroy $D > /dev/null 2>&1
  IR create-db $D --template afldb_v2_g427base_test > /dev/null 2>&1
  IR run $D -- bash -c "cd $CO && $AFLDB_PYTHON tools/rebuild/draftguru/import_draftguru.py --quiet" > $X/import-$v-1.log 2>&1; echo "import $v 1 rc=$?"
  IR run $D -- node $G/colfp.mjs --table data_issues,draft_picks --out $X/$v-1.json > /dev/null 2>&1
  IR run $D -- bash -c "cd $CO && $AFLDB_PYTHON tools/rebuild/draftguru/import_draftguru.py --quiet" > $X/import-$v-2.log 2>&1; echo "import $v 2 rc=$?"
  IR run $D -- node $G/colfp.mjs --table data_issues,draft_picks --out $X/$v-2.json > /dev/null 2>&1
  IR drop-db $D --acknowledge-destroy $D > /dev/null 2>&1
done
echo "--- O vs M after the unbridged import"; cmp $X/O-1.json $X/M-1.json
echo "--- O: unbridged vs repeat"; cmp $X/O-1.json $X/O-2.json
echo "--- M: unbridged vs repeat"; cmp $X/M-1.json $X/M-2.json
