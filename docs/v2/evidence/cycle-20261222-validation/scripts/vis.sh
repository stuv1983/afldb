# Production builds of the candidate per design (npm run build, AFLDB_SITE_DESIGN=<design>: the env source, the stored
# selection is NOT read and nothing is written to it), each served by its standalone server bound to 127.0.0.1 against a
# disposable copy of the seeded base; Playwright captures. Build clone is separate from the test checkout.
set -uo pipefail
source /mnt/ssd/afldb-c1222-final-20261222T0318Z/env.sh
E=$W/evidence; V=$E/visual; mkdir -p $E/logs $V
log() { echo "$* $(date -u +%FT%TZ)" >> $E/vis.txt; }
until grep -q BASE-READY $E/dbchain.txt; do grep -q "rc=[1-9]" $E/dbchain.txt && { log "dbchain failed"; exit 1; }; sleep 30; done
B=$W/build
git clone -q $W/cand.bundle $B -b claude/cycle-20261222-candidate && cd $B && log "build clone $(git rev-parse HEAD)"
npm ci > $E/logs/build-npmci.log 2>&1; log "build npm ci rc=$?"
DB=afldb_v2_c1222fvis_test
IR create-db $DB --template afldb_v2_c1222fbase_test > $E/logs/vis-db.log 2>&1; log "create vis rc=$?"
IR run $DB -- node $W/vis-prep.mjs $W/vis-prep.sql $V/pages.json > $V/prep.out 2>&1; log "prep rc=$?"
export AFLDB_SESSION_SECRET=$(head -c 48 /dev/urandom | base64 | tr -d '\n')
export AFLDB_BASE_URL=http://127.0.0.1:3412 NEXT_TELEMETRY_DISABLED=1
for d in classic footy-record stats-desk club-archive; do
  rm -rf .next site-design.build.json
  t0=$(date +%s)
  IR run $DB -- env AFLDB_SITE_DESIGN=$d npm run build > $E/logs/build-$d.log 2>&1; rc=$?
  log "build $d rc=$rc $(( $(date +%s)-t0 ))s record=$(cat site-design.build.json 2>/dev/null | tr -d '\n ')"
  [ $rc -eq 0 ] || continue
  setsid bash -c "node --import tsx tools/v2/isolated-pg.ts run $DB -- env NODE_ENV=production PORT=3412 HOSTNAME=127.0.0.1 node .next/standalone/server.js" > $E/logs/serve-$d.log 2>&1 < /dev/null &
  PG=$!
  for i in $(seq 1 90); do curl -s -o /dev/null -m 5 http://127.0.0.1:3412/ && break; sleep 2; done
  node $W/vis-capture.mjs $d $V/pages.json $V http://127.0.0.1:3412 > $V/capture-$d.out 2>&1; log "capture $d rc=$?"
  kill -TERM -- -$PG 2>/dev/null; sleep 3; kill -KILL -- -$PG 2>/dev/null
  for i in $(seq 1 20); do ss -ltn | grep -q ':3412 ' || break; sleep 1; done
  ss -ltn | grep -q ':3412 ' && log "port 3412 still listening after $d"
done
IR drop-db $DB --acknowledge-destroy $DB >> $E/logs/vis-db.log 2>&1; log "drop vis rc=$?"
log "VIS DONE"
