# coordinator's independent check: no ceremony code. DEV (backup role, read-only) v the plan's rows v the pre-write restored copy.
import json,os,re,sys,psycopg,hashlib,csv,glob
plan=json.load(open(sys.argv[1]))
env=open('/home/arm/projects/afldb/.env').read()
d=re.search(r'^AFLDB_BACKUP_DATABASE_URL="?([^"\n]+)',env,re.M).group(1)
dev=psycopg.connect(d,options='-c default_transaction_read_only=on -c TimeZone=UTC'); old=psycopg.connect(os.environ['AFLDB_TEST_DATABASE_URL'],options='-c default_transaction_read_only=on -c TimeZone=UTC')
q=lambda c,s:c.execute(s).fetchall()
print('identity',q(dev,"select current_database(),current_user,current_setting('transaction_read_only')"),q(old,"select current_database()"))
new=q(dev,"select mc.match_id,mc.club_id,mc.coach_id,mc.source_id,mc.source_record_id,mc.import_batch_id from match_coaches mc join matches m on m.id=mc.match_id where m.season=2026") if q(dev,"select 1 from information_schema.columns where table_name='matches' and column_name='season'") else q(dev,"select mc.match_id,mc.club_id,mc.coach_id,mc.source_id,mc.source_record_id,mc.import_batch_id from match_coaches mc join matches m on m.id=mc.match_id where m.season_year=2026")
want=sorted(tuple(r) for r in plan['newRows']['rows'])
print('stored 2026 rows',len(new),'equal to plan',sorted(tuple(r[:5]) for r in new)==want,'batches',{r[5] for r in new},'matches',len({r[0] for r in new}),'max per match',max(sum(1 for x in new if x[0]==m) for m in {r[0] for r in new}))
S="select match_id,club_id,coach_id,source_id,source_record_id,import_batch_id from match_coaches"
a=set(q(dev,S));b=set(q(old,S)); print('dev-old',len(a-b),'old-dev',len(b-a),'dev-old is the 2026 set',(a-b)==set(new))
for t in ('coaches','matches','data_overrides','data_issues','data_edits'):
  h=[q(c,f"select count(*),md5(string_agg(md5(t::text),'' order by md5(t::text))) from {t} t")[0] for c in (dev,old)]; print(t,h[0][0],h[1][0],'identical',h[0]==h[1])
B="select id,tool,target_table,status,records_read,records_inserted,records_updated,records_rejected from import_batches order by id"
x=q(dev,B);y=q(old,B);print('batches new',[r for r in x if r not in y],'missing',[r for r in y if r not in x])
cols={r[0] for r in q(dev,"select column_name from information_schema.columns where table_name='matches'")}
print(sorted(cols))
