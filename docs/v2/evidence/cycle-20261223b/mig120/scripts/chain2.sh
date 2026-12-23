# Stream Q chain 2 (background): decoupled from the slow restore2 waiter. a46d8917 compatibility on a copy of the
# rehearsal database (restored DEV dump, migrated to 120), then the branch validation and the branch UI. Progress: $E/chain.txt
source /mnt/ssd/afldb-cycle-20261223b/Q/scripts/env.sh
C=$E/chain.txt
SHA=${1:?branch sha}
log() { echo "$(date -u +%FT%TZ) $*" >> $C; }
log "chain2 start sha $SHA (a46d template ${Q_A46D_TPL:-afldb_v2_q120reh_test})"
bash $Q/scripts/app.sh a46d-prep; log "a46d-prep rc=$?"
bash $Q/scripts/app.sh a46d-run;  log "a46d-run rc=$?"
bash $Q/scripts/itest.sh fetch $SHA; log "fetch rc=$? head $(git -C $Q/src rev-parse HEAD)"
bash $Q/scripts/app.sh br-prep;  log "br-prep rc=$?"
bash $Q/scripts/itest.sh pf r1;       log "pf rc=$?"
bash $Q/scripts/app.sh br-build; log "br-build rc=$?"
bash $Q/scripts/app.sh br-run;   log "br-run rc=$?"
bash $Q/scripts/itest.sh checks r1;   log "checks rc=$?"
bash $Q/scripts/itest.sh receipts r1; log "receipts rc=$?"
log "chain2 done"
