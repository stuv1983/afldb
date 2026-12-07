#!/usr/bin/env bash
# Closeout 2026-12-08 release rehearsal steps on the isolated restore. Usage: steps.sh <stage>
#   mig   migration 118 -> 119 + privileges + no-op rerun          (S1)
#   r383  ISSUE-383 step: check, wrong-db refusal, dry run, apply, verify, re-apply; club_bf reload x2  (S2a..S2d)
#   f384  ISSUE-384 first-kick-goal import: dry run, apply, re-apply  (S3, S3b)
#   rb    rollbacks on template clones: 383 step rollback; 384 targeted match_id restore  (R383, R384)
set -u -o pipefail
umask 077
WS=/mnt/ssd/afldb/workspaces/closeout-rel-20261208
DB=afldb_v2_rel20261208_test
PY=/home/arm/projects/afldb/.venv/bin/python
export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH"
export AFLDB_V2_PG_ROOT=$WS/pg AFLDB_V2_PG_BIN=/usr/lib/postgresql/16/bin AFLDB_V2_PG_PORT=55811
EV=$WS/ev
die() { echo "STEP-FAIL: $*" >&2; exit 1; }
strip() { sed 's/\x1b\[[0-9;]*m//g' | grep -viE 'postgres(ql)?://|password='; }
IR() { (cd "$WS/co" && node --import tsx tools/v2/isolated-pg.ts "$@") 2>&1 | strip; return "${PIPESTATUS[0]}"; }
RUN() { local d=$1; shift; (cd "$WS/co" && node --import tsx tools/v2/isolated-pg.ts run "$d" -- "$@") 2>&1 | strip | grep -v '^isolated-pg:'; return "${PIPESTATUS[0]}"; }
SNAP() { RUN "$1" "$PY" "$WS/scripts/snap.py" "$2" "$EV/$2.json" || die "snap $2"; }
DIFF() { "$PY" "$WS/scripts/diff.py" "$EV/$1.json" "$EV/$2.json" | tee "$EV/diff-$1-$2.txt"; }
rc() { echo "rc=$1"; }

case "${1:-}" in
mig)
  { RUN $DB node --import tsx tools/db/migrate.ts --target test --status | tail -4
    RUN $DB node --import tsx tools/db/migrate.ts --target test; rc $?
    RUN $DB node --import tsx tools/db/privileges.ts --target test > "$EV/10-privileges.txt"; rc $?
    RUN $DB node --import tsx tools/db/migrate.ts --target test | tail -2; rc $?
  } 2>&1 | tee "$EV/10-migrate.txt"
  SNAP $DB S1-migrated; DIFF S0-restored S1-migrated ;;
r383)
  T=tools/migration/rekey_brisbane_bears_bf.py
  { echo "## check"; RUN $DB "$PY" $T check --expect-database $DB; rc $?
    echo "## apply, wrong database (must refuse, exit 2)"; RUN $DB "$PY" $T apply --expect-database afldb_prod; rc $?
    echo "## apply --dry-run"; RUN $DB "$PY" $T apply --expect-database $DB --dry-run; rc $?
  } 2>&1 | tee "$EV/20-r383-pre.txt"
  SNAP $DB S2a-dryrun; DIFF S1-migrated S2a-dryrun
  { echo "## apply"; RUN $DB "$PY" $T apply --expect-database $DB; rc $?
    echo "## verify"; RUN $DB "$PY" $T verify --expect-database $DB; rc $?
    echo "## re-apply (must be a no-op)"; RUN $DB "$PY" $T apply --expect-database $DB; rc $?
  } 2>&1 | tee "$EV/21-r383-apply.txt"
  SNAP $DB S2b-stepped; DIFF S1-migrated S2b-stepped
  { echo "## club_bf --dry-run"; RUN $DB "$PY" tools/migration/import_awards.py --groups club_bf --dry-run; rc $?
    echo "## club_bf"; RUN $DB "$PY" tools/migration/import_awards.py --groups club_bf; rc $?
  } 2>&1 | tee "$EV/22-r383-reload.txt"
  SNAP $DB S2c-reloaded; DIFF S2b-stepped S2c-reloaded
  { echo "## club_bf again"; RUN $DB "$PY" tools/migration/import_awards.py --groups club_bf; rc $?
    echo "## verify after reload"; RUN $DB "$PY" $T verify --expect-database $DB; rc $?
  } 2>&1 | tee "$EV/23-r383-reload2.txt"
  SNAP $DB S2d-reloaded2; DIFF S2c-reloaded S2d-reloaded2 ;;
f384)
  F="node --import tsx --conditions=react-server tools/records/import-first-kick-goal.ts --provenance data/records/first-kick-goal.source.json"
  { echo "## dry run"; RUN $DB $F; rc $?; } 2>&1 | tee "$EV/30-f384-dry.txt"
  SNAP $DB S3pre-dry; DIFF S2d-reloaded2 S3pre-dry
  { echo "## apply"; RUN $DB $F --apply; rc $?; } 2>&1 | tee "$EV/31-f384-apply.txt"
  SNAP $DB S3-fkg; DIFF S2d-reloaded2 S3-fkg
  { echo "## apply again"; RUN $DB $F --apply; rc $?; } 2>&1 | tee "$EV/32-f384-apply2.txt"
  SNAP $DB S3b-fkg2; DIFF S3-fkg S3b-fkg2 ;;
rb)
  C1=afldb_v2_relrb383_test; C2=afldb_v2_relrb384_test
  IR create-db $C1 --template $DB || die clone1
  T=tools/migration/rekey_brisbane_bears_bf.py
  { echo "## rollback --dry-run"; RUN $C1 "$PY" $T rollback --expect-database $C1 --dry-run; rc $?
    echo "## rollback"; RUN $C1 "$PY" $T rollback --expect-database $C1; rc $?
    echo "## rollback again (must be a no-op)"; RUN $C1 "$PY" $T rollback --expect-database $C1; rc $?
    echo "## check after rollback"; RUN $C1 "$PY" $T check --expect-database $C1; rc $?
  } 2>&1 | tee "$EV/40-rb383.txt"
  SNAP $C1 R383; DIFF S1-migrated R383
  IR create-db $C2 --template $DB || die clone2
  { echo "## 384 targeted rollback"; RUN $C2 "$PY" "$WS/scripts/rb384.py" "$EV/S2d-reloaded2.json" "$EV/S3b-fkg2.json"; rc $?; } 2>&1 | tee "$EV/41-rb384.txt"
  SNAP $C2 R384; DIFF S2d-reloaded2 R384 ;;
*) echo "usage: $0 mig|r383|f384|rb" >&2; exit 2 ;;
esac
