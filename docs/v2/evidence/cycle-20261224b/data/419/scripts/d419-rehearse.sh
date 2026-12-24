#!/usr/bin/env bash
# Stream data (c24b): the ISSUE-419 DEV first-use packet, command for command, on the PRIVATE stand-in (a restore of the fresh DEV dump, database named
# afldb_dev, 127.0.0.1:55931), at the code DEV serves. Adds what the packet had not rehearsed: --validate-only, the gate `verify`, ONE acceptance and its reopen
# through the real page, and the backlog kind with ONE SYNTHETIC source figure set by owner SQL on this copy only.
set -u -o pipefail; umask 077
W=/mnt/ssd/afldb-cycle-20261224b/data; CO=$W/co; S419=$CO/docs/v2/evidence/cycle-20261224/open-issues/419-dev-first-use/scripts; U=$W/hostev/419; L=$W/logs/419; install -d -m 700 $U $L
export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH" NODE_PATH=$CO/node_modules; ENVF=$W/standin-dev.env
grep DATABASE_URL $ENVF | grep -vq ':55931/afldb_dev$' && { echo "refused: env names another database"; exit 2; }
strip() { sed 's/\x1b\[[0-9;]*m//g' | grep -viE 'postgres(ql)?://|password='; }
devrun() { ( unset AFLDB_IMPORT_DATABASE_URL AFLDB_DEV_DATABASE_URL AFLDB_BACKUP_DATABASE_URL DATABASE_URL; set -a && . "$ENVF" && set +a; cd $CO && PYTHONDONTWRITEBYTECODE=1 "$@" ) 2>&1 | strip; echo "rc=${PIPESTATUS[0]}"; }
SU() { PGPASSWORD=$(cat $W/standin-pg/secrets/superuser.pw) /usr/lib/postgresql/16/bin/psql -X -q -At -F ' | ' -v ON_ERROR_STOP=1 -h 127.0.0.1 -p 55931 -U afldb_v2_super -d afldb_dev "$@"; }
C() { SU -f $S419/o419-counts.sql | grep -vE '^(BEGIN|ROLLBACK)$'; }
PRE() { SU -f $CO/tools/rebuild/draftguru/issue419_discrepancy_prechecks.sql | grep -vE '^(BEGIN|ROLLBACK)$'; }
T() { local n=$1; shift; echo "## $n"; "$@" | tee $L/$n.txt | grep -E "${KEEP:-.}" | head -${MAX:-60}; }
UI() { NODE_PATH=$CO/node_modules node $W/scripts/d419-ui.cjs "$@"; echo "rc=$?"; }
BRIDGE=data/reference/draftguru-person-bridge-20260918-v3-r20261206.afldb_dev.json; LAB=annual-html-20260826
DG() { devrun .venv/bin/python tools/rebuild/draftguru/import_draftguru.py --link-only --no-seed --label $LAB --bridge $BRIDGE "$@"; }
G() { local m=$1; shift; devrun .venv/bin/python tools/rebuild/draftguru/bridge_import_gate.py $m --target dev --link-only --label $LAB --lineage v3-r20261206 --bridge $BRIDGE "$@"; }
BD() { devrun .venv/bin/python tools/migration/enrich_birth_dates_afltables.py --label club-lists-20260905 "$@"; }
APP=http://127.0.0.1:3816
case "$1" in
writers)
  T 00-pre PRE; T 01-counts C
  KEEP='validate-only|child|ledger|bridge|rc=' T dg-1-validate DG --validate-only
  KEEP='FAIL|WARN|newly_linked:|batches_before|^PLAN|sha256|rc=' T dg-2-gate-plan G plan
  KEEP='target:|persons|picks|updated|backlog|DRY|rc=' T dg-3-dry DG --dry-run
  KEEP='target:|persons|picks|updated|backlog|rc=' T dg-4-real DG
  T dg-5-gary SU -f $S419/o419-gary-stevens.sql; T dg-6-counts C
  KEEP='FAIL|WARN|^VERIFY|^PLAN|batches|rc=' T dg-7-gate-verify G verify --expect-batches-before 9
  KEEP='FAIL|WARN|^PLAN|newly_linked:|rc=' T dg-8-gate-plan-after G plan
  T bd-1-validate BD --validate-only
  KEEP='target:|DRY|verified|resolved|fill|agree|dob_conflict|filed|rc=' T bd-2-dry BD --dry-run
  KEEP='target:|verified|resolved|fill|agree|dob_conflict|filed|rc=' T bd-3-real BD
  T bd-3-pre PRE; T bd-3-counts C
  KEEP='fill|filed|rc=' T bd-4-again BD ;;
page)
  ( . $ENVF; AFLDB_OWNER_DATABASE_URL=$(echo "$AFLDB_OWNER_DATABASE_URL" | sed 's/@localhost:/@127.0.0.1:/') UI seed $U )
  T ui-perms UI perms $U $APP
  T ui-1-accept UI accept $U $APP dob; T acc-counts C; KEEP='fill|filed|rc=' T bd-5-after-accept BD; T acc2-counts C
  T ui-2-reopen UI reopen $U $APP dob; KEEP='fill|filed|rc=' T bd-6-after-reopen BD; T reo-counts C ;;
backlog)
  P=$(SU -c "SELECT id FROM draft_persons WHERE player_id IS NULL AND source_id=(SELECT id FROM sources WHERE key='draftguru') AND link_status='unmatched' AND match_method IS NULL ORDER BY id LIMIT 1")
  set_games() { SU -c "UPDATE draft_persons SET reported_games=$1, is_matching_backlog=true WHERE id=$P RETURNING 'synthetic source figure: person '||id||' reported_games='||reported_games"; }
  K='updated|backlog|rc='
  set_games 7; KEEP=$K T bk-1-open DG; T bk-1-counts C
  T ui-3-accept UI accept $U $APP backlog; T bk-2-counts C; KEEP=$K T bk-3-again DG; T bk-3-counts C
  set_games 8; KEEP=$K T bk-4-changed DG; T bk-4-counts C
  T ui-4-accept UI accept $U $APP backlog; T ui-5-reopen UI reopen $U $APP backlog; KEEP=$K T bk-5-after-reopen DG; T bk-5-counts C ;;
esac
echo "RUN-DONE $1 $(date -u +%FT%TZ)"
