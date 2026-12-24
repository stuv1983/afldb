#!/usr/bin/env bash
# Stream data (c24b): the DB-free suite of one pushed head, with EVERY source snapshot docs/testing.md section 3 names staged (named paths only, copied; the
# withheld 2025 snapshots never), and the re-pinned 2025 rehearsal root set (read-only).
set -u -o pipefail; W=/mnt/ssd/afldb-cycle-20261224b/data; export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH"; unset NODE_OPTIONS NODE_PATH
cd $W/co && git fetch -q origin claude/c24b-data && git checkout -q --detach "$1" || exit 3; D=$W/co/data/sources
c() { [ -e "$D/$2" ] || { mkdir -p "$(dirname "$D/$2")" && cp -a "$1/$2" "$D/$2"; } || echo "STAGE FAIL $2"; }
c /mnt/ssd/afldb-rem3-qual-20261114/cand/data/sources afltables/fitzroy_core/full-history-20260902
c /mnt/ssd/afldb-rem3-rebuild-20261114/cand/data/sources draftguru/annual-html-20260826
c /mnt/ssd/afldb-rem3-rebuild-20261114/cand/data/sources afltables/coaches/coaches-20260905/coaches-20260905-raw.tar
for p in afltables/fitzroy_core/c2-2026-final-core-v1 afltables/fitzroy_core/c2-2026-final-ladder-v1 afltables/club_lists/club-lists-20260905 \
  afltables/coaches/coaches-20260905/raw afl_api/rosters/rosters-20260905; do c /mnt/ssd/afldb-rem3-rebuild-20261114/cand/data/sources $p; done
[ -e data/records/first-kick-goal.csv ] || cp -a /mnt/ssd/afldb-rem3-rebuild-20261114/cand/data/records/first-kick-goal.csv data/records/
export AFLDB_BROWNLOW_REHEARSAL_SOURCE_ROOT=/mnt/ssd/afldb-retained-sources/i413-afl-api-2025-20261222
c /mnt/ssd/afldb-close-20261108T061620Z/data/sources draftguru/person-html-20260826
c /mnt/ssd/afldb-backlog-20261122-dg/src/data/sources draftguru/full-history-20260826
[ "$(git rev-parse HEAD)" = "$1" ] && [ -z "$(git status --porcelain)" ] || { echo "checkout not clean at $1"; exit 3; }
export PATH="$W/co/.venv/bin:$PATH" AFLDB_PYTHON=$W/co/.venv/bin/python; echo "== $(date -u +%FT%TZ) head $1"
npm run -s test:unit -- --reporter=default --reporter=json --outputFile=$W/logs/chk-unit3.json > $W/logs/chk-unit3.txt 2>&1; echo "unit rc=$?"
grep -E '(Test Files|Tests) .*(passed|failed)' $W/logs/chk-unit3.txt | sed 's/\x1b\[[0-9;]*m//g' | tail -2
python3 -I -c 'import json,sys
r=json.load(open(sys.argv[1]))
for f in r["testResults"]:
  for a in f["assertionResults"]:
    if a["status"]=="failed": print("FAILED",f["name"].split("/co/")[-1],"|",a["title"],"|",a["failureMessages"][0].splitlines()[0][:200])' $W/logs/chk-unit3.json
[ "${2:-}" = types ] && { npm run -s typecheck > $W/logs/chk-types3.txt 2>&1; echo "typecheck rc=$?"; npm run -s lint:gate > $W/logs/chk-lint3.txt 2>&1; echo "lint-gate rc=$?"; }
echo "UNIT-DONE $(date -u +%FT%TZ)"
