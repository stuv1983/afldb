set -euo pipefail
PGB=/usr/lib/postgresql/16/bin; CO=/home/arm/projects/afldb
D=/home/arm/backups/afldb-c1222-devdeploy-20261222T0527Z/afldb_dev-20261222T052907Z.dump
T=$(mktemp -d /home/arm/c1222-au-XXXX)
"$PGB/pg_restore" -a -t auth_users -f "$T/b.sql" "$D"
eval "$(node -e 'const fs=require("fs");const t=fs.readFileSync(process.argv[1],"utf8");const m=t.match(/^AFLDB_OWNER_DATABASE_URL=(.*)$/m);const u=new URL(m[1].trim().replace(/^["\x27]|["\x27]$/g,""));const q=s=>"\x27"+s.replace(/\x27/g,"\x27\\\x27\x27")+"\x27";console.log("export PGHOST="+q(u.hostname)+" PGPORT="+q(u.port||"5432")+" PGUSER="+q(decodeURIComponent(u.username))+" PGPASSWORD="+q(decodeURIComponent(u.password))+" PGDATABASE="+q(u.pathname.slice(1)));' "$CO/.env")"
[ "$PGDATABASE" = afldb_dev ]
COLS=$(awk '/^COPY public.auth_users/{match($0,/\(([^)]*)\)/,a);print a[1]}' "$T/b.sql")
PGOPTIONS='-c default_transaction_read_only=on' "$PGB/psql" -X -At -c "COPY (SELECT $COLS FROM auth_users ORDER BY id) TO STDOUT" > "$T/n.tsv"
awk '/^COPY public.auth_users/{f=1;next} /^\\\.$/{f=0} f' "$T/b.sql" | sort -n > "$T/b.tsv"; sort -n "$T/n.tsv" -o "$T/n.tsv"
node -e 'const fs=require("fs");const [c,b,n]=process.argv.slice(1);const cols=c.split(",").map(s=>s.trim());const rd=f=>new Map(fs.readFileSync(f,"utf8").trim().split("\n").map(l=>{const x=l.split("\t");return [x[0],x]}));const B=rd(b),N=rd(n);for(const [id,r] of N){const o=B.get(id);if(!o){console.log("id",id,"NEW");continue}const d=cols.filter((k,i)=>o[i]!==r[i]);if(d.length)console.log("id",id,"changed columns:",d.join(","))}for(const id of B.keys())if(!N.has(id))console.log("id",id,"REMOVED")' "$COLS" "$T/b.tsv" "$T/n.tsv"
rm -rf "$T"
