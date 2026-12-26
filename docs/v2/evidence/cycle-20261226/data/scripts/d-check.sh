# Checks at one pushed head, in a second clean checkout ($W/chk): d-check.sh <sha> [unit|itest|static]...
source "$(dirname "$0")/d-env.sh"; SHA=$1; shift; C=$W/chk; X=$W/logs; export AFLDB_PYTHON=$C/.venv/bin/python
[ -d $C/.git ] || { git clone -q https://github.com/stuv1983/afldb.git $C; first=1; }
cd $C && git fetch -q origin claude/c1226-data && git checkout -q --detach $SHA || exit 1
if [ -n "${first:-}" ]; then for p in afl_api afltables draftguru; do mkdir -p data/sources/$p; cp -a $W/src/data/sources/$p/. data/sources/$p/; done; cp -a $W/src/data/records/first-kick-goal.csv data/records/
  npm ci --no-audit --no-fund > $X/chk-ci.log 2>&1; echo "npm ci rc=$?"; python3.12 -m venv .venv; .venv/bin/python -m pip install -q --isolated --require-hashes --no-deps --only-binary=:all: -r tools/rebuild/python-runtime.requirements.txt; echo "pip rc=$?"; fi
[ -z "$(git status --porcelain)" ] || { echo "not clean"; git status --short | head; exit 3; }; echo "== $(date -u +%FT%TZ) head $(git rev-parse HEAD)"
rep() { python3 -I -c 'import json,sys
r=json.load(open(sys.argv[1])); print(sys.argv[2],"files",len(r["testResults"]),"passed",r["numPassedTests"],"failed",r["numFailedTests"],"skipped",r["numPendingTests"]+r["numTodoTests"])
for f in r["testResults"]:
  if f["status"]=="failed" and not any(a["status"]=="failed" for a in f["assertionResults"]): print("  FAILED FILE",f["name"].split("/chk/")[-1],f.get("message","")[:200])
  for a in f["assertionResults"]:
    if a["status"]=="failed": print("  FAILED",f["name"].split("/chk/")[-1],"|",a["title"],"|",a["failureMessages"][0].splitlines()[0][:240])
    if a["status"] in ("pending","skipped") and sys.argv[2]!="unit": print("  SKIPPED",a["title"][:120])' "$1" "$2"; }
for m in "$@"; do case $m in
unit) export AFLDB_BROWNLOW_REHEARSAL_SOURCE_ROOT=/mnt/ssd/afldb-retained-sources/i413-afl-api-2025-20261222
  PATH=$C/.venv/bin:$PATH H unit npm run -s test:unit -- --reporter=default --reporter=json --outputFile=$X/chk-unit.json > $X/chk-unit.log 2>&1; echo "unit rc=$?"; rep $X/chk-unit.json unit; unset AFLDB_BROWNLOW_REHEARSAL_SOURCE_ROOT ;;
itest) for f in dob-enrichment-issues draftguru-import; do n=${f%%-*}; db=afldb_v2_c1226dt${n}_test; IR create-db $db --template afldb_v2_rb_c1226d_test > /dev/null
    IR run $db -- npx vitest run tests/integration/$f.test.ts --reporter=default --reporter=json --outputFile=$X/chk-$n.json > $X/chk-$n.log 2>&1; echo "$f rc=$?"; rep $X/chk-$n.json $f; IR drop-db $db --acknowledge-destroy $db > /dev/null; done ;;
static) H static bash -c "npm run -s typecheck > $X/chk-types.log 2>&1; echo typecheck rc=\$?; npm run -s lint:gate > $X/chk-lint.log 2>&1; echo lint-gate rc=\$?; tail -3 $X/chk-lint.log" ;;
esac; done; echo "CHECK-DONE $(date -u +%FT%TZ)"
