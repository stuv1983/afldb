#!/usr/bin/env bash
# Stream F (c24): the disposable app database: a copy of the seeded tier S base, then the 2026 synthetic completed
# fixture (seed-2026.sql) and the REAL writer runs of f411-stage.ts for 2027 (real feed + controlled changes).
set -uo pipefail
source /mnt/ssd/afldb-cycle-20261224/F/env.sh
cd $W/app
IR drop-db $APP --acknowledge-destroy $APP 2>&1 | grep -v "^isolated-pg: " || true
IR create-db $APP --template $BASE || exit 3
q() { IR run $APP -- node -e "
const s=require('postgres')(process.env.AFLDB_TEST_DATABASE_URL,{max:1,onnotice:()=>{}});
(async()=>{const [d]=await s\`select current_database() db\`; if(d.db!=='$APP') throw new Error('wrong db '+d.db);
const r=await s.unsafe(require('fs').readFileSync(0,'utf8')); const sets=Array.isArray(r[0])?r:[r];
for (const set of sets) for (const row of set) console.log(JSON.stringify(row)); await s.end();})().catch(e=>{console.error('ERR',e.message);process.exit(1)})" 2>&1 | grep -v '^isolated-pg: '; }
echo "select (select count(*)::int from fixtures) fixtures, (select string_agg(year::text, ',' order by year) from seasons where year >= 2025) seasons, (select count(*)::int from matches where season = 2026) m2026" | q
q < $W/seed-2026.sql
mkdir -p $W/src/out && cp $W/f411-stage.ts $W/src/out/f411-stage.ts   # IR runs from $W/src
IR run $APP -- node --import tsx out/f411-stage.ts $APP 2>&1 | grep -v "^isolated-pg: " | tee $W/logs/stage-writer.log
echo "select count(*)::int fixtures, count(*) filter (where status = 'void')::int void from fixtures" | q
echo STAGE-DONE
