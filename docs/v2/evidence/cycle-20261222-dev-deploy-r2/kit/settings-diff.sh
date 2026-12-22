set -euo pipefail
# Read-only: compare site_settings in the pre-save dump (21 Dec 07:10 AEDT) with afldb_dev now.
PGB=/usr/lib/postgresql/16/bin
CO=/home/arm/projects/afldb
D=/home/arm/backups/afldb-i404-dev-20261220T2009Z/afldb_dev-20261220T201043Z.dump
OUT=$(mktemp -d /home/arm/c1222-settings-XXXX)
"$PGB/pg_restore" -a -t site_settings -f "$OUT/before.sql" "$D"
eval "$(node -e '
const fs=require("fs");const t=fs.readFileSync(process.argv[1],"utf8");const m=t.match(/^AFLDB_OWNER_DATABASE_URL=(.*)$/m);
const u=new URL(m[1].trim().replace(/^["\x27]|["\x27]$/g,""));const q=s=>"\x27"+s.replace(/\x27/g,"\x27\\\x27\x27")+"\x27";
console.log("export PGHOST="+q(u.hostname)+" PGPORT="+q(u.port||"5432")+" PGUSER="+q(decodeURIComponent(u.username))+" PGPASSWORD="+q(decodeURIComponent(u.password))+" PGDATABASE="+q(u.pathname.slice(1)));' "$CO/.env")"
[ "$PGDATABASE" = afldb_dev ] || exit 4
export PGOPTIONS='-c default_transaction_read_only=on'
"$PGB/psql" -X -At -c "SELECT current_database()"
"$PGB/psql" -X -At -F $'\t' -c "SELECT key, value::text, updated_at, updated_by FROM site_settings ORDER BY key" > "$OUT/now.tsv"
"$PGB/psql" -X -At -F $'\t' -c "SELECT id, at, action, actor_user_id, detail::text FROM auth_audit_log WHERE action LIKE 'settings.%' ORDER BY at" > "$OUT/audit.tsv"
# Before: COPY block lines between COPY and \.
awk '/^COPY public.site_settings/{f=1;print;next} /^\\\.$/{f=0} f' "$OUT/before.sql" > "$OUT/before.tsv"
node - "$OUT" <<'JS'
const fs=require('fs'),crypto=require('crypto'),o=process.argv[2];
const red=(k,v)=>k==='early_access.notify_to'?'[redacted sha256:'+crypto.createHash('sha256').update(String(v)).digest('hex').slice(0,12)+']':v;
const bl=fs.readFileSync(o+'/before.tsv','utf8').split('\n');const hdr=bl.shift();console.log('BEFORE-HEADER',hdr);
const unesc=s=>s.replace(/\\t/g,'\t').replace(/\\n/g,'\n').replace(/\\\\/g,'\\');
const cols=hdr.match(/\(([^)]*)\)/)[1].split(',').map(s=>s.trim());
const before={};for(const l of bl){if(!l)continue;const f=l.split('\t');const r={};cols.forEach((c,i)=>r[c]=f[i]==='\\N'?null:unesc(f[i]));before[r.key]=r;}
const now={};for(const l of fs.readFileSync(o+'/now.tsv','utf8').split('\n')){if(!l)continue;const [k,v,u,b]=l.split('\t');now[k]={key:k,value:v,updated_at:u,updated_by:b};}
const keys=[...new Set([...Object.keys(before),...Object.keys(now)])].sort();
for(const k of keys){const b=before[k],n=now[k];const bv=b?JSON.stringify(JSON.parse(b.value)):'(absent)',nv=n?JSON.stringify(JSON.parse(n.value)):'(absent)';
console.log(JSON.stringify({key:k,changed:bv!==nv,before:red(k,bv),beforeUpdated:b&&b.updated_at,beforeBy:b&&b.updated_by,now:red(k,nv),nowUpdated:n&&n.updated_at,nowBy:n&&n.updated_by}));}
console.log('AUDIT');
for(const l of fs.readFileSync(o+'/audit.tsv','utf8').split('\n')){if(!l)continue;const [id,at,a,actor,d]=l.split('\t');let dd=d;try{const j=JSON.parse(d);if(j.earlyAccessNotifyTo)j.earlyAccessNotifyTo='[redacted]';if(j.to)j.to='[redacted]';dd=JSON.stringify(j);}catch{}console.log([id,at,a,actor,dd].join(' | '));}
JS
rm -rf "$OUT"
