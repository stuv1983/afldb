#!/usr/bin/env bash
# Stream X: run one SQL statement (argv 2) as the owner on a disposable *_test DB (argv 1), JSON out.
source /mnt/ssd/afldb-cycle-20261223/X/env.sh
DB="$1"; shift
case "$DB" in afldb_v2_x411*_test) ;; *) echo "refusing $DB"; exit 2;; esac
cd $W/src && node --import tsx tools/v2/isolated-pg.ts run "$DB" -- node -e "
const s=require('postgres')(process.env.AFLDB_TEST_DATABASE_URL,{max:1,onnotice:()=>{}});
(async()=>{const [d]=await s\`select current_database() db\`; if(d.db!=='$DB') throw new Error('wrong db '+d.db);
const r=await s.unsafe(require('fs').readFileSync(0,'utf8')); const rows=Array.isArray(r)?r:[r];
for (const row of rows) console.log(JSON.stringify(row)); await s.end();})().catch(e=>{console.error('ERR',e.message);process.exit(1)})" 2>&1 | grep -v '^isolated-pg: '
