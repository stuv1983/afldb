#!/usr/bin/env bash
# look367.sh <design> [lite]: (lite: states base and not accepted only)
# ISSUE-367 at runtime. One build on an own copy; crawl of the public site in the states base, base again, not accepted, accepted.
set -uo pipefail
DES=${1:-classic}; LITE=${2:-}; A=/mnt/ssd/afldb-cycle-20261228/register; Q=/mnt/ssd/afldb-cycle-20261228/q.sh; W=$A/src; PORT=3990
export PATH=$HOME/.nvm/versions/node/v22.23.2/bin:$PATH; unset NODE_OPTIONS NODE_PATH
export AFLDB_V2_PG_ROOT=$A/pg AFLDB_V2_PG_PORT=56140 AFLDB_V2_PG_BIN=/usr/lib/postgresql/16/bin AFLDB_PYTHON=$W/.venv/bin/python
if [ "${INNER:-}" != 1 ]; then
  until grep -q "DB-BUILD-DONE" $A/logs/setup.log; do sleep 20; done
  INNER=1 exec $Q heavy register:look367-$DES -- bash $0 "$DES" $LITE
fi
cd $W; O=$A/look-$DES; rm -rf "$O"; mkdir -p $O; DB=afldb_v2_reg367${DES//-/}_test
IR() { node --import tsx tools/v2/isolated-pg.ts "$@"; }
[ -f $A/secret ] || ( umask 077; head -c 32 /dev/urandom | od -An -tx1 | tr -d ' \n' > $A/secret )
echo "== $DES $(git rev-parse HEAD) node $(node -v) $(date -u +%FT%TZ)"
mkdir -p look; cp $A/scripts/plant367.ts $A/scripts/urls367.ts look/
IR drop-db $DB --acknowledge-destroy $DB >/dev/null 2>&1; IR create-db $DB --template afldb_v2_regbase_test | tail -1
IR run $DB -- npm run -s e2e:seed || exit 1
TS="node --conditions=react-server --import tsx"
IR run $DB -- $TS look/plant367.ts show; IR run $DB -- $TS look/urls367.ts $O/urls.json || exit 1
export AFLDB_SESSION_SECRET=$(cat $A/secret) AFLDB_ENV=development AFLDB_BETA_GATE=off AFLDB_INDEXING=on NEXT_TELEMETRY_DISABLED=1 AFLDB_BASE_URL=http://127.0.0.1:$PORT
AFLDB_STATEMENT_TIMEOUT_MS=30000 AFLDB_SITE_DESIGN=$DES IR run $DB -- npm run build > $O/build.log 2>&1; rc=$?; echo "build exit=$rc"; [ $rc = 0 ] || { tail -20 $O/build.log; exit 1; }
crawl() { # a fresh copy of the build and a fresh server for every state, so no cache carries over
  local d=$O/srv; rm -rf $d; cp -a .next/standalone $d
  ( cd $d; export NODE_ENV=production HOSTNAME=127.0.0.1 PORT; cd $W; exec node --import tsx tools/v2/isolated-pg.ts run $DB -- bash -c "cd $d && exec node server.js" ) > $O/$1.server.log 2>&1 & local p=$!
  for i in $(seq 60); do curl -fsS -o /dev/null http://127.0.0.1:$PORT/api/health 2>/dev/null && break; sleep 1; done
  node $A/scripts/crawl367.mjs http://127.0.0.1:$PORT $O/urls.json $O/$1 $W/.next/prerender-manifest.json; echo "crawl $1 exit=$?"
  local s; s=$(ss -ltnp "sport = :$PORT" | grep -oP 'pid=\K[0-9]+' | head -1); [ -n "$s" ] && [ "$(readlink /proc/$s/cwd)" = "$d" ] && kill $s; wait $p 2>/dev/null
  curl -s -o /dev/null http://127.0.0.1:$PORT/ && { echo "port still served"; exit 1; }; rm -rf $d; }
crawl base; grep -oE 'data-(site-)?design="[^"]*"' $O/base/$(node -p "JSON.parse(require('fs').readFileSync('$O/base/index.json'))['/'].h") | sort -u | head -3
if [ -z "$LITE" ]; then crawl base2; node $A/scripts/diff367.mjs $O/base $O/base2 15; fi
echo "-- plant"; IR run $DB -- $TS look/plant367.ts finalise || exit 1; [ -n "$LITE" ] || { crawl final; node $A/scripts/diff367.mjs $O/base $O/final 40; }
echo "-- season totals too"; IR run $DB -- $TS look/plant367.ts totals || exit 1; crawl totals; node $A/scripts/diff367.mjs $O/base $O/totals 40
if [ -z "$LITE" ]; then echo "-- control: accepted"; IR run $DB -- $TS look/plant367.ts accept || exit 1; crawl accepted; node $A/scripts/diff367.mjs $O/base $O/accepted 25; fi
rm -rf look; echo "LOOK367-DONE $DES $(date -u +%FT%TZ)"
