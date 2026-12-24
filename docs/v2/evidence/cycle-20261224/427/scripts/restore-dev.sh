#!/usr/bin/env bash
# Stream G (c24, ISSUE-427): a DEV-shaped copy for representative volumes. READS the latest verified DEV backup (never
# writes /home/arm/backups) and restores it into the G cluster only, WITHOUT the data of authentication, beta, admin,
# search-log, submission and adjudication tables (their DDL only). Then ANALYZE, as a restored DEV would be.
set -uo pipefail
. /mnt/ssd/afldb-cycle-20261224/G/env.sh
DUMP=/home/arm/backups/afldb-c23b-devdeploy-20261223T1552Z/afldb_dev-20261223T155409Z.dump
D=afldb_v2_g427dev_test
L=$G/logs
umask 077
/usr/lib/postgresql/16/bin/pg_restore -l "$DUMP" > $G/devdump.toc
grep -v -E "TABLE DATA [a-z_]+ (admin_invites|auth_[a-z_]+|beta_[a-z_]+|nl_search_[a-z_]+|app_health_events|data_submissions|data_submission_rows|data_edits|data_issue_adjudications) " \
  $G/devdump.toc > $G/devdump.list
echo "toc $(grep -c 'TABLE DATA' $G/devdump.toc) table-data entries; restoring $(grep -c 'TABLE DATA' $G/devdump.list)"
grep "TABLE DATA" $G/devdump.toc | grep -v -F -f <(grep "TABLE DATA" $G/devdump.list) | awk '{print "excluded data:", $6"."$7}'
IR drop-db $D --acknowledge-destroy $D > /dev/null 2>&1
IR create-db $D > $L/create-dev.log 2>&1 || { echo "create failed"; exit 1; }
s=$(date +%s)
IR run $D -- bash -c '. /mnt/ssd/afldb-cycle-20261224/G/env.sh; pgenv; /usr/lib/postgresql/16/bin/pg_restore --no-owner --no-privileges -L '"$G/devdump.list"' -d "$PGDATABASE" '"$DUMP" \
  > $L/restore-dev.log 2>&1
echo "pg_restore rc=$? $(( $(date +%s) - s ))s; errors: $(grep -c 'error:' $L/restore-dev.log)"
grep "error:" $L/restore-dev.log | sed -E 's/[0-9]{4,}//g' | sort | uniq -c | head -20
IR run $D -- node -e "const s=require('postgres')(process.env.AFLDB_TEST_DATABASE_URL,{max:1});s.unsafe('ANALYZE').then(()=>s.end())" > $L/analyze-dev.log 2>&1
echo "analyze rc=$?"
