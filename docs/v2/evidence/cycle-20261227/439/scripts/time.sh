# timings with the default durability settings, after my other jobs are done
cd /mnt/ssd/afldb-cycle-20261227/439
cp postgresql.conf.default pg/data/postgresql.conf; /usr/lib/postgresql/16/bin/pg_ctl -D "$PWD/pg/data" reload; sleep 3
( . bin/env.sh; cd $W/new; IR run afldb_v2_oldbase_test -- node -e 'const p=require("postgres")(process.env.AFLDB_TEST_DATABASE_URL);p`select name,setting from pg_settings where name in (${"fsync"},${"synchronous_commit"},${"full_page_writes"})`.then(r=>{for(const x of r)console.log(x.name,x.setting);p.end()})' )
bash bin/measure.sh src old > ms-old.log 2>&1; bash bin/measure.sh new old > ms-new.log 2>&1; cat ms-old.log ms-new.log; echo TIME DONE
