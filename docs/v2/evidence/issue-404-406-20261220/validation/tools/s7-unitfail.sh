#!/usr/bin/env bash
# W-VAL: re-run the 8 environment-sensitive unit files with the repo venv python, on candidate and on base. usage: bash s7-unitfail.sh cand|base
set -uo pipefail
export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH"
W=/mnt/ssd/afldb-i404-val-20261220T1855
L="${1:?}"
if [ "$L" = base ]; then
  if [ ! -d "$W/base" ]; then git clone --quiet "$W/repo" "$W/base"; (cd "$W/base" && git -c advice.detachedHead=false checkout --quiet --detach e042beca); cp -a "$W/repo/node_modules" "$W/base/node_modules"; mkdir -p "$W/base/data/sources/afltables/fitzroy_core"; ln -sfn /home/arm/projects/afldb/data/sources/afltables/fitzroy_core/full-history-20260902 "$W/base/data/sources/afltables/fitzroy_core/full-history-20260902"; fi
  R="$W/base"
else R="$W/repo"; fi
cd "$R"; echo "$L HEAD $(git rev-parse --short HEAD)"; test ! -e .env || { echo "REFUSE .env"; exit 4; }
export AFLDB_PYTHON=/home/arm/projects/afldb/.venv/bin/python
mkdir -p "$W/res/unitfail"
env -u AFLDB_TEST_DATABASE_URL -u DATABASE_URL npx vitest run tests/after-siren-normalisation.test.ts tests/brownlow-season-artefact.test.ts tests/coach-reconciliation.test.ts tests/draftguru-acquisition.test.ts tests/father-son-reconciliation.test.ts tests/height-reconciliation.test.ts tests/reference-data.test.ts tests/sibling-reconciliation.test.ts \
  --reporter=default --reporter=json --outputFile.json="$W/res/unitfail/$L.json" > "$W/res/unitfail/$L.txt" 2>&1
echo "rc=$?"; sed 's/\x1b\[[0-9;]*m//g' "$W/res/unitfail/$L.txt" | grep -E "^ +(Test Files|Tests) "
node -e '
const j=require(process.argv[1]); for (const f of j.testResults){ const fails=f.assertionResults.filter(a=>a.status==="failed"); console.log(f.name.replace(/.*\/tests\//,"tests/"), "failed", fails.length, "of", f.assertionResults.length, f.status==="failed"&&!fails.length?"(suite error)":""); }' "$W/res/unitfail/$L.json"
