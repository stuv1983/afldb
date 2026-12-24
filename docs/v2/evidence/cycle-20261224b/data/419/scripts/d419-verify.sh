#!/usr/bin/env bash
# Stream data (c24b): (1) undo everything the 419 rehearsal wrote with dev-restore.sh, the packet's rollback; (2) the DraftGuru pair again from that clean state,
# this time followed by the gate `verify` with the pins taken from the plan. Private stand-in only (127.0.0.1:55931).
set -u -o pipefail; umask 077
W=/mnt/ssd/afldb-cycle-20261224b/data; F=$W/hostev/dev-restore; D=$(ls $W/backup-dev/*.dump); H=$(sha256sum $D | cut -d' ' -f1)
export DR_ENV=$W/standin.env DR_APP=$W/co DR_SU="/usr/lib/postgresql/16/bin/psql -h 127.0.0.1 -p 55931 -U afldb_v2_super"
export PGPASSWORD; PGPASSWORD=$(cat $W/standin-pg/secrets/superuser.pw)
bash $W/scripts/dev-restore.sh facts afldb_dev $F/after419.txt; echo "lines changed by the 419 writers and decisions: $(diff $F/expected.txt $F/after419.txt | grep -c '^>')"; diff $F/expected.txt $F/after419.txt | grep '^>' | cut -c1-90
bash $W/scripts/dev-restore.sh candidate $D $H $F/expected.txt | tee $F/cand2.log | tail -1; ST=$(grep -oP 'CANDIDATE-OK \K[0-9t]+' $F/cand2.log) || exit 1
bash $W/scripts/dev-restore.sh swap $ST || exit 1; bash $W/scripts/dev-restore.sh facts afldb_dev $F/after419rollback.txt; cmp $F/expected.txt $F/after419rollback.txt && echo "ROLLBACK OF THE 419 RUN: FINGERPRINT EQUAL to DEV at the dump"
source <(sed -n '/^export PATH/,/^BD()/p' $W/scripts/d419-rehearse.sh | sed 's/^export PATH/CO=$W\/co; export PATH/')
G plan > $W/logs/419/v-plan.txt; pin() { grep -oP "^ *$1: \K[0-9a-f]{64}" $W/logs/419/v-plan.txt | head -1; }
DG --dry-run | tail -1; DG | grep -E 'rows updated|rc='
G verify --expect-batches-before 10 --expect-after-sha256 $(pin after_state_sha256) --expect-picks-after-sha256 $(pin picks_after_sha256) \
  --expect-newly-linked-sha256 $(pin newly_linked_sha256) --expect-baseline-sha256 $(pin baseline_sha256) > $W/logs/419/v-verify.txt; grep -E 'FAIL|WARN|^VERIFY|  - |rc=' $W/logs/419/v-verify.txt
echo "RUN-DONE verify $(date -u +%FT%TZ)"
