#!/usr/bin/env bash
# ISSUE-409: the committed 4 Nov fault scenarios (scn.sh, unchanged) on fresh clones of the verified DEV restore (cluster 127.0.0.1:55930).
set -u -o pipefail; umask 077
W=/mnt/ssd/afldb-cycle-20261224b/data; CO=$W/co; S333=$CO/docs/v2/evidence/issue333-o2-20261104/scripts
export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH" AFLDB_V2_PG_ROOT=$W/verify-pg-dev AFLDB_V2_PG_BIN=/usr/lib/postgresql/16/bin AFLDB_V2_PG_PORT=55930
export AFLDB_PYTHON=$CO/.venv/bin/python EVROOT=$W/hostev/scn; mkdir -p "$EVROOT"; cp "$S333"/{rehearsal_helper.py,coach-figures.mts} "$W/in/"
T=$(ls "$W"/backup-dev/*.dump | tr -dc 0-9 | tail -c 14); T=afldb_v2_i409vfy_${T}_test
cd "$CO"; IR() { node --import tsx tools/v2/isolated-pg.ts "$@"; }
for s in i333_conflict i333_drift i333_rollback_commit i333_rollback_surplus i333_rollback_preserve i333_uncertain_killed i333_commit_inflight_long; do
  DB=afldb_v2_${s}_test; IR create-db $DB --template "$T" > /dev/null || { echo "CLONE FAIL $s"; continue; }
  IR run $DB -- env W="$W" bash "$S333/scn.sh" $s > "$W/logs/$s.txt" 2>&1
  grep -E '^(CHECK|OUTCOME|STATE)' "$W/logs/$s.txt"; grep -q "^SCENARIO DONE $s" "$W/logs/$s.txt" && echo "DONE $s" || echo "INCOMPLETE $s"
  IR drop-db $DB --acknowledge-destroy $DB > /dev/null || echo "DROP FAIL $s"
done
git status --porcelain | head -3
