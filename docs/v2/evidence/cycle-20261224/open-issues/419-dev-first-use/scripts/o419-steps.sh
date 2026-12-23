#!/usr/bin/env bash
# Stream O (cycle 24 Dec 2026): ISSUE-419 DEV first-use REHEARSAL steps, on the PRIVATE restore of the 23 Dec DEV backup
# (afldb_v2_o419dev_test, 127.0.0.1:55975). The owner's DEV procedure (DEV-FIRST-USE-PACKET.md) is rehearsed here in the
# same order with the same entry points; nothing touches shared DEV.
# Usage: o419-steps.sh <stage>
#   b0     pre-check script + ledger/residual counts before any writer (the owner's step 2)
#   w1     DraftGuru link-only: validate-only, dry run, real run (the backlog writer runs inside it)
#   w2     birth-date stage: dry run, real run
#   b1     pre-check + counts after the first runs
#   w3     both writers again, unchanged (idempotence)
#   acc    synthetic admin; accept up to 2 dob_conflict and up to 2 backlog rows; counts
#   w4     both writers again after the acceptances; counts (nothing refiled for an accepted row)
#   reo    reopen one dob acceptance; birth-date stage again; counts
set -u -o pipefail
umask 077
O=/mnt/ssd/afldb-cycle-20261224/O
WS=$O/w
DB=afldb_v2_o419dev_test
PY=$WS/co/.venv/bin/python
export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH"
unset NODE_OPTIONS NODE_PATH AFLDB_TEST_DATABASE_URL
export AFLDB_V2_PG_ROOT=$WS/pg AFLDB_V2_PG_BIN=/usr/lib/postgresql/16/bin AFLDB_V2_PG_PORT=55975
EV=$WS/ev
CHILD=data/reference/draftguru-person-bridge-20260918-v3-r20261206.afldb_dev.json
LABEL=annual-html-20260826
strip() { sed 's/\x1b\[[0-9;]*m//g' | grep -viE 'postgres(ql)?://|password='; }
RUN() { (cd "$WS/co" && node --import tsx tools/v2/isolated-pg.ts run "$DB" -- "$@") 2>&1 | strip | grep -v '^isolated-pg:'; return "${PIPESTATUS[0]}"; }
rc() { echo "rc=$1"; }
# psql as the copy's owner role; the password goes through PGPASSWORD (environment), never argv
PSQLO() { RUN bash "$O/scripts/o419-psql-owner.sh" "$@"; }
COUNTS() { PSQLO -At -F ' | ' -f "$O/scripts/o419-counts.sql"; }
PRE() { PSQLO -A -F ' | ' -f tools/rebuild/draftguru/issue419_discrepancy_prechecks.sql | grep -v '^BEGIN$\|^ROLLBACK$'; }
DG() { RUN "$PY" tools/rebuild/draftguru/import_draftguru.py --link-only --no-seed --label "$LABEL" --bridge "$CHILD" "$@"; }
BD() { RUN "$PY" tools/migration/enrich_birth_dates_afltables.py --label club-lists-20260905 "$@"; }
ACC() { cp "$O/scripts/o419-accept.mts" "$WS/co/.o419-accept.mts"; RUN node --import tsx --conditions=react-server .o419-accept.mts "$@"; local r=$?; rm -f "$WS/co/.o419-accept.mts"; return $r; }

case "${1:-}" in
b0) { echo "## B0 pre-check (copy of the DEV backup, before any writer)"; PRE; rc $?; echo "## B0 counts"; COUNTS; rc $?; } 2>&1 | tee "$EV/10-b0.txt" ;;
w1) { echo "## W1a link-only validate-only"; DG --validate-only; rc $?
      echo "## W1b link-only dry run"; DG --dry-run; rc $?
      echo "## W1c link-only (real, on the copy)"; DG; rc $?; } 2>&1 | tee "$EV/20-w1-draftguru.txt" ;;
w2) { echo "## W2a birth-date stage dry run"; BD --dry-run; rc $?
      echo "## W2b birth-date stage (real, on the copy)"; BD; rc $?; } 2>&1 | tee "$EV/21-w2-birthdate.txt" ;;
b1) { echo "## B1 pre-check after the first runs"; PRE; rc $?; echo "## B1 counts"; COUNTS; rc $?; } 2>&1 | tee "$EV/30-b1.txt" ;;
w3) { echo "## W3a link-only again, unchanged"; DG; rc $?
      echo "## W3b birth-date stage again, unchanged"; BD; rc $?
      echo "## W3 pre-check"; PRE; rc $?; echo "## W3 counts"; COUNTS; rc $?; } 2>&1 | tee "$EV/40-w3-idempotence.txt" ;;
acc) { echo "## ACC synthetic admin (copy only)"; ACC admin; rc $?
      A=$(grep -o 'ADMIN synthetic fixture id=[0-9]*' "$EV/50-acc.txt" 2>/dev/null | tail -1 | cut -d= -f2)
      [ -n "$A" ] || A=$(ACC admin | grep -o 'id=[0-9]*' | cut -d= -f2)
      echo "## ACC accept up to 2 dob_conflict (admin $A)"; ACC accept-dob "$A" 2; rc $?
      echo "## ACC accept up to 2 backlog (admin $A)"; ACC accept-backlog "$A" 2; rc $?
      echo "## ACC counts"; COUNTS; rc $?; } 2>&1 | tee "$EV/50-acc.txt" ;;
w4) { echo "## W4a link-only after the acceptances"; DG; rc $?
      echo "## W4b birth-date stage after the acceptances"; BD; rc $?
      echo "## W4 pre-check"; PRE; rc $?; echo "## W4 counts"; COUNTS; rc $?; } 2>&1 | tee "$EV/60-w4-after-accept.txt" ;;
reo) { A=$(grep -o 'ADMIN synthetic fixture id=[0-9]*' "$EV/50-acc.txt" | tail -1 | cut -d= -f2)
      I=$(grep -o 'ACCEPT-DOB issue [0-9]*: {"ok":true' "$EV/50-acc.txt" | head -1 | awk '{print $3}' | tr -d ':')
      [ -n "$I" ] || { echo "no accepted dob row to reopen"; exit 0; }
      echo "## REO reopen dob_conflict issue $I (admin $A)"; ACC reopen "$A" dob_conflict "$I"; rc $?
      echo "## REO birth-date stage after the reopen"; BD; rc $?
      echo "## REO counts"; COUNTS; rc $?; } 2>&1 | tee "$EV/70-reopen.txt" ;;
*) echo "usage: o419-steps.sh b0|w1|w2|b1|w3|acc|w4|reo"; exit 2 ;;
esac
