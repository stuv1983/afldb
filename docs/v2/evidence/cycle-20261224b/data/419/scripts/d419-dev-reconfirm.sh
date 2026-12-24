#!/usr/bin/env bash
# Stream data (c24b): re-confirm the ISSUE-419 DEV first-use preconditions, read-only. Backup role and default_transaction_read_only=on for every SQL file;
# the DraftGuru gate `plan` opens and asserts its own read-only session. Prints user/host/port/database of the writer DSNs only. Writes nothing on DEV.
set -u -o pipefail; umask 077
W=/mnt/ssd/afldb-cycle-20261224b/data; DEV=/home/arm/projects/afldb; S=$W/co/docs/v2/evidence/cycle-20261224/open-issues/419-dev-first-use/scripts
export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH"
echo "== $(date -u +%FT%TZ) serving $(readlink -f /home/arm/afldb-releases/current | xargs basename)"
echo "DEV checkout: $(git -C $DEV --no-optional-locks rev-parse HEAD) branch $(git -C $DEV rev-parse --abbrev-ref HEAD) tracked-changes $(git -C $DEV --no-optional-locks status --porcelain -uno | wc -l)"
for p in tools src data/reference; do echo "tree $p: DEV checkout $(git -C $DEV rev-parse HEAD:$p | cut -c1-12) main 5ef8bff7 $(git -C $W/co rev-parse 5ef8bff7:$p | cut -c1-12)"; done
"$DEV/.venv/bin/python" -c 'import sys,psycopg;print("python",sys.version.split()[0],"psycopg",psycopg.__version__)'
echo "club-lists-20260905 files: $(find $DEV/data/sources/afltables/club_lists/club-lists-20260905 -type f | wc -l)"
grep -E '^AFLDB_(IMPORT|DEV|BACKUP)_DATABASE_URL=' $DEV/.env | sed -E 's/^([A-Z_]+)="?postgres(ql)?:\/\/([^:]+):[^@]*@([^"?]+).*/\1 -> \3@\4/'
bash $S/o419-dev-readonly-sql.sh $DEV/tools/rebuild/draftguru/issue419_discrepancy_prechecks.sql -A -F ' | '; echo "rc=$?"
bash $S/o419-dev-readonly-sql.sh $S/o419-counts.sql; echo "rc=$?"
bash $S/o419-dev-readonly-sql.sh $S/o419-gary-stevens.sql; echo "rc=$?"
systemctl list-timers 'afldb*' --no-pager | grep afldb; ls -l /var/run/reboot-required 2>&1 | tail -1
( v=$(grep -m1 '^AFLDB_DEV_DATABASE_URL=' $DEV/.env | cut -d= -f2-); v=${v%\"}; v=${v#\"}; export AFLDB_DEV_DATABASE_URL="$v"; unset v; cd $W/co
  .venv/bin/python tools/rebuild/draftguru/bridge_import_gate.py plan --target dev --link-only --label annual-html-20260826 --lineage v3-r20261206 \
    --bridge data/reference/draftguru-person-bridge-20260918-v3-r20261206.afldb_dev.json 2>&1 | grep -viE 'postgres(ql)?://|password=' | grep -E 'FAIL|WARN|newly_linked"?:|import_batches_before|^PLAN|  - '; echo "gate rc=${PIPESTATUS[0]}" )
