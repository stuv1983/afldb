# Stream Q: read-only per-relation owner + ACL listing of DEV and of two isolated copies, to explain the ACL digests.
source /mnt/ssd/afldb-cycle-20261223b/Q/scripts/env.sh
cd $Q/co
O=$E/acl; mkdir -p $O
SQL="SELECT n.nspname||'.'||c.relname||'|'||c.relkind::text||'|'||pg_get_userbyid(c.relowner)||'|'||coalesce(c.relacl::text,'-') FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname NOT IN ('pg_catalog','information_schema') AND n.nspname NOT LIKE 'pg_toast%' AND n.nspname NOT LIKE 'pg_temp%' ORDER BY 1"
mk() { printf '#!/bin/bash\nsource <(sed -n "/^pgown() {/,/^}/p" %s/scripts/devro.sh); Q=%s; LIVE=/home/arm/projects/afldb; pgown; /usr/lib/postgresql/16/bin/psql -X -At -v ON_ERROR_STOP=1 -c "%s"\n' "$Q" "$Q" "$SQL" > $O/.q.sh; }
mk
bash $O/.q.sh > $O/dev.txt
node --import tsx tools/v2/isolated-pg.ts run afldb_v2_q120reh_test -- env Q_ISO=1 bash $O/.q.sh > $O/reh-after-privileges.txt 2>/dev/null
node --import tsx tools/v2/isolated-pg.ts run afldb_v2_devbk20261223065906_test -- env Q_ISO=1 bash $O/.q.sh > $O/verify-copy.txt 2>/dev/null
rm -f $O/.q.sh
for f in reh-after-privileges verify-copy; do echo "== DEV vs $f: $(wc -l < $O/dev.txt)/$(wc -l < $O/$f.txt) lines; differing: $(diff $O/dev.txt $O/$f.txt | grep -c '^>')"; done
diff $O/dev.txt $O/reh-after-privileges.txt | grep -v data_issue_adjudications | head -12 | cut -c1-230
