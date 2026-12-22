#!/usr/bin/env bash
# Stream X: app DB, production-like 2027 seasons row, digest BEFORE fixtures, fresh public 2027 fixture acquisition + settle.
set -uo pipefail
source /mnt/ssd/afldb-cycle-20261223/X/env.sh
cd $W/src
B=afldb_v2_x411base_test
A=afldb_v2_x411app_test
mkdir -p $W/ev
IR create-db $A --template $B
OWNER_SQL() { IR run $A -- node -e "
const s=require('postgres')(process.env.AFLDB_TEST_DATABASE_URL,{max:1,onnotice:()=>{}});
(async()=>{const [d]=await s\`select current_database() db\`; if(d.db!=='$A') throw new Error('wrong db '+d.db);
const r=await s.unsafe(process.argv[1]); console.log(JSON.stringify(r)); await s.end();})().catch(e=>{console.error('ERR',e.message);process.exit(1)})" "$1"; }
echo "--- existing 2027/fixtures state"
OWNER_SQL "select (select count(*)::int from fixtures) fixtures, (select count(*)::int from seasons where year=2027) s2027, (select max(year) from seasons) maxyear"
OWNER_SQL "select key, value from site_settings where key in ('acquisition.afl_api_current_season_enabled','site.frontend_design')"
echo "--- 2027 seasons row (production-like after ISSUE-350; synthetic in this DB)"
OWNER_SQL "insert into seasons (year, league, status, notes) values (2027,'AFL','in_progress','x411 synthetic: mirrors the production 2027 opening (ISSUE-350)') on conflict do nothing returning year"
echo "--- digest BEFORE any fixture"
IR run $A -- node --conditions=react-server --import tsx $W/digest.mts $W/ev/digest-before.json
echo "--- enable AFL API current-season ingestion (disposable DB only)"
OWNER_SQL "insert into site_settings (key, value) values ('acquisition.afl_api_current_season_enabled', 'true'::jsonb) on conflict (key) do update set value = excluded.value returning key, value"
echo "--- acquire 2027 fixture feed (public base, --fixtures-only)"
IR run $A -- npx tsx tools/current-season/acquire-afl-api.ts --season 2027 --fixtures-only 2>&1 | tee $W/ev/acquire-2027.log | tail -8
LABEL=$(grep -o 'label afl-api-2027-[0-9-]*' $W/ev/acquire-2027.log | head -1 | cut -d' ' -f2)
echo "label=$LABEL"
echo "--- settle validate-only / dry-run / apply"
IR run $A -- npx tsx tools/current-season/settle-afl-api-fixture-schedule.ts --label $LABEL --validate-only 2>&1 | tee $W/ev/settle-validate.log | tail -15
IR run $A -- npx tsx tools/current-season/settle-afl-api-fixture-schedule.ts --label $LABEL --dry-run 2>&1 | tee $W/ev/settle-dry.log | tail -25
echo STAGE1-DONE label=$LABEL
