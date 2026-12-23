#!/usr/bin/env bash
# Stream F (c23b): run SQL from stdin as the owner on a disposable afldb_v2_f411*_test DB (argv 1), JSON rows out.
source /mnt/ssd/afldb-cycle-20261223b/F/env.sh
DB="$1"; shift
case "$DB" in afldb_v2_f411*_test) ;; *) echo "refusing $DB"; exit 2;; esac
cd $W/src && node --import tsx tools/v2/isolated-pg.ts run "$DB" -- node -e "
const s=require('postgres')(process.env.AFLDB_TEST_DATABASE_URL,{max:1,onnotice:()=>{}});
(async()=>{const [d]=await s\`select current_database() db\`; if(d.db!=='$DB') throw new Error('wrong db '+d.db);
const r=await s.unsafe(require('fs').readFileSync(0,'utf8')); const sets=Array.isArray(r[0])?r:[r];
for (const set of sets) for (const row of set) console.log(JSON.stringify(row)); await s.end();})().catch(e=>{console.error('ERR',e.message);process.exit(1)})" 2>&1 | grep -v '^isolated-pg: '
