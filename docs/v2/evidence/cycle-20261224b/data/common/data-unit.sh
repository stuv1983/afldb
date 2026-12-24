#!/usr/bin/env bash
# Stream data (c24b): the DB-free suite of one pushed head, with the five source snapshots staged (docs/testing.md section 3: named paths only, copied read-only).
set -u -o pipefail; W=/mnt/ssd/afldb-cycle-20261224b/data; export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH"; unset NODE_OPTIONS NODE_PATH
cd $W/co && git fetch -q origin claude/c24b-data && git checkout -q --detach "$1" || exit 3; D=$W/co/data/sources
c() { [ -e "$D/$2" ] || { mkdir -p "$(dirname "$D/$2")" && cp -a "$1/$2" "$D/$2"; } || echo "STAGE FAIL $2"; }
c /mnt/ssd/afldb-rem3-qual-20261114/cand/data/sources afltables/fitzroy_core/full-history-20260902
c /mnt/ssd/afldb-rem3-rebuild-20261114/cand/data/sources draftguru/annual-html-20260826
c /mnt/ssd/afldb-rem3-rebuild-20261114/cand/data/sources afltables/coaches/coaches-20260905/coaches-20260905-raw.tar
c /mnt/ssd/afldb-close-20261108T061620Z/data/sources draftguru/person-html-20260826
c /mnt/ssd/afldb-backlog-20261122-dg/src/data/sources draftguru/full-history-20260826
[ "$(git rev-parse HEAD)" = "$1" ] && [ -z "$(git status --porcelain)" ] || { echo "checkout not clean at $1"; exit 3; }
export PATH="$W/co/.venv/bin:$PATH" AFLDB_PYTHON=$W/co/.venv/bin/python; echo "== $(date -u +%FT%TZ) head $1"
npm run -s test:unit -- --reporter=default --reporter=json --outputFile=$W/logs/chk-unit2.json > $W/logs/chk-unit2.txt 2>&1; echo "unit rc=$?"
grep -E '(Test Files|Tests) .*(passed|failed)' $W/logs/chk-unit2.txt | sed 's/\x1b\[[0-9;]*m//g' | tail -2
python3 -I -c 'import json,sys
r=json.load(open(sys.argv[1]))
for f in r["testResults"]:
  for a in f["assertionResults"]:
    if a["status"]=="failed": print("FAILED",f["name"].split("/co/")[-1],"|",a["title"],"|",a["failureMessages"][0].splitlines()[0][:200])' $W/logs/chk-unit2.json
[ "${2:-}" = types ] && { npm run -s typecheck > $W/logs/chk-types2.txt 2>&1; echo "typecheck rc=$?"; npm run -s lint:gate > $W/logs/chk-lint2.txt 2>&1; echo "lint-gate rc=$?"; }
echo "UNIT-DONE $(date -u +%FT%TZ)"
