#!/usr/bin/env bash
# look367b.sh: ISSUE-367, second run. The application's own recomputes run after planting, so pages fed by the career and season tables are tested.
# Classic only. Database 1: 2026 completed, as in the base. Database 2: 2026 in progress.
set -uo pipefail
A=/mnt/ssd/afldb-cycle-20261228/register; Q=/mnt/ssd/afldb-cycle-20261228/q.sh; W=$A/src; PORT=3990; O=$A/look2; ME=$A/scripts/look367b.sh
export PATH=$HOME/.nvm/versions/node/v22.23.2/bin:$PATH; unset NODE_OPTIONS NODE_PATH
export AFLDB_V2_PG_ROOT=$A/pg AFLDB_V2_PG_PORT=56140 AFLDB_V2_PG_BIN=/usr/lib/postgresql/16/bin AFLDB_PYTHON=$W/.venv/bin/python
if [ "${INNER:-}" != 1 ]; then grep -q "DB-BUILD-DONE" $A/logs/setup.log || { echo "no base"; exit 1; }; INNER=1 exec $Q heavy register:look367b -- bash $ME; fi
cd $W; rm -rf "$O"; mkdir -p $O; IR() { node --import tsx tools/v2/isolated-pg.ts "$@"; }
[ -f $A/secret ] || ( umask 077; head -c 32 /dev/urandom | od -An -tx1 | tr -d ' \n' > $A/secret )
echo "== $(git rev-parse HEAD) node $(node -v) $(date -u +%FT%TZ)"; mkdir -p look; cp $A/scripts/{plant367,urls367}.ts look/
TS="node --conditions=react-server --import tsx"
P() { IR run $DB -- $TS look/plant367.ts $1 2>&1 | grep -v '^isolated-pg'; local r=${PIPESTATUS[0]}; [ $r = 0 ] || { echo "STEP $1 exit=$r"; exit 1; }; }
IMPORT() { IR run $DB -- $AFLDB_PYTHON tools/migration/rebuild_derived.py 2>&1 | grep -E "Completed|rror|player_"; [ ${PIPESTATUS[0]} = 0 ] || { echo "import recompute failed"; exit 1; }; echo "import recompute (rebuild_derived.py) ran"; P check; }
fresh() { IR drop-db $DB --acknowledge-destroy $DB >/dev/null 2>&1; IR create-db $DB --template afldb_v2_regbase_test | tail -1; IR run $DB -- npm run -s e2e:seed >/dev/null || exit 1; }
export AFLDB_SESSION_SECRET=$(cat $A/secret) AFLDB_ENV=development AFLDB_BETA_GATE=off AFLDB_INDEXING=on NEXT_TELEMETRY_DISABLED=1 AFLDB_BASE_URL=http://127.0.0.1:$PORT
crawl() { local d=$O/srv; rm -rf $d; cp -a .next/standalone $d
  ( export NODE_ENV=production HOSTNAME=127.0.0.1 PORT; exec node --import tsx tools/v2/isolated-pg.ts run $DB -- bash -c "cd $d && exec node server.js" ) > $O/$1.server.log 2>&1 & local p=$!
  for i in $(seq 60); do curl -fsS -o /dev/null http://127.0.0.1:$PORT/api/health 2>/dev/null && break; sleep 1; done
  node $A/scripts/crawl367.mjs http://127.0.0.1:$PORT $O/urls.json $O/$1 $W/.next/prerender-manifest.json; echo "crawl $1 exit=$?"
  local s; s=$(ss -ltnp "sport = :$PORT" | grep -oP 'pid=\K[0-9]+' | head -1); [ -n "$s" ] && [ "$(readlink /proc/$s/cwd)" = "$d" ] && kill $s; wait $p 2>/dev/null
  curl -s -o /dev/null http://127.0.0.1:$PORT/ && { echo "port still served"; exit 1; }; rm -rf $d; }
DB=afldb_v2_reg367b_test; fresh; P seasonrow; IR run $DB -- $TS look/urls367.ts $O/urls.json derived | grep '^urls' || exit 1
AFLDB_STATEMENT_TIMEOUT_MS=30000 AFLDB_SITE_DESIGN=classic IR run $DB -- npm run build > $O/build.log 2>&1; rc=$?; echo "build exit=$rc"; [ $rc = 0 ] || { tail -20 $O/build.log; exit 1; }
echo "-- 1 base: no votes, both recomputes run"; P sentinel; IMPORT; P sentinel; P settle; crawl base; crawl base2
echo "-- 2 planted, NOT accepted, settle recompute"; P finalise; P totals; P sentinel; P settle; crawl unaccepted-settle
echo "-- 3 the same, import recompute"; P sentinel; IMPORT; P show; crawl unaccepted-import
echo "-- 4 control: accepted, no recompute yet"; P flip; crawl flip
echo "-- 5 control: accepted, the same settle recompute"; P sentinel; P settle; crawl accepted
echo "-- 6 control: accepted, the same import recompute (numbers only)"; P sentinel; IMPORT
DB=afldb_v2_reg367bip_test; fresh
echo "-- 7 season in progress, no votes"; P inprogress; P sentinel; P settle; crawl ip-base
echo "-- 8 season in progress, planted, NOT accepted"; P finalise; P totals; P sentinel; P settle; P seasonrow; crawl ip-unaccepted
echo "-- 9 control: in progress, accepted"; P flip; P sentinel; P settle; crawl ip-accepted
echo "-- compare"; node $A/scripts/analyse367.mjs $O base:base2 base:unaccepted-settle base:unaccepted-import base:flip flip:accepted base:accepted ip-base:ip-unaccepted ip-base:ip-accepted; echo "analyse exit=$?"
rm -rf look; echo "LOOK367B-DONE $(date -u +%FT%TZ)"
