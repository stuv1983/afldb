#!/usr/bin/env bash
# Stream O (cycle 23 Dec 2026 b): rehearsal steps on the isolated restore of the 23 Dec off-host production dump, CAND-M tools.
# Adapted from docs/v2/evidence/closeout-20261208/release-rehearsal/scripts/steps.sh (same commands, same snapshots).
# Usage: rel-steps.sh <stage>
#   mig   migration 118 -> 119 + privileges + no-op rerun          (S1)
#   r383  ISSUE-383 step: check, wrong-db refusal, dry run, apply, verify, re-apply; club_bf reload x2  (S2a..S2d)
#   f384  ISSUE-384 first-kick-goal import: dry run, apply, re-apply  (S3, S3b)
#   rb    rollbacks on template clones: 383 step rollback; 384 targeted match_id restore  (R383, R384)
#   i408  ISSUE-408 PRODUCTION files, unmodified, on a stand-in named afldb_prod (a copy of S3b in THIS private cluster,
#         NOT production): gate refusal, pre-checks, 00/01/02 apply, verify, repeat, full rollback  (P0..P4)
set -u -o pipefail
umask 077
O=/mnt/ssd/afldb-cycle-20261223b/O
WS=$O/rel
DB=afldb_v2_orel_test
PY=$WS/co/.venv/bin/python
export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH"
unset NODE_OPTIONS NODE_PATH AFLDB_TEST_DATABASE_URL
export AFLDB_V2_PG_ROOT=$WS/pg AFLDB_V2_PG_BIN=/usr/lib/postgresql/16/bin AFLDB_V2_PG_PORT=55881
EV=$WS/ev
die() { echo "STEP-FAIL: $*" >&2; exit 1; }
strip() { sed 's/\x1b\[[0-9;]*m//g' | grep -viE 'postgres(ql)?://|password='; }
IR() { (cd "$WS/co" && node --import tsx tools/v2/isolated-pg.ts "$@") 2>&1 | strip; return "${PIPESTATUS[0]}"; }
RUN() { local d=$1; shift; (cd "$WS/co" && node --import tsx tools/v2/isolated-pg.ts run "$d" -- "$@") 2>&1 | strip | grep -v '^isolated-pg:'; return "${PIPESTATUS[0]}"; }
SNAP() { RUN "$1" "$PY" "$WS/scripts/snap.py" "$2" "$EV/$2.json" || die "snap $2"; }
DIFF() { "$PY" "$WS/scripts/diff.py" "$EV/$1.json" "$EV/$2.json" | tee "$EV/diff-$1-$2.txt"; }
rc() { echo "rc=$1"; }
pw() { node -e 'process.stdout.write(JSON.parse(require("fs").readFileSync(process.argv[1]))[process.argv[2]])' "$AFLDB_V2_PG_ROOT/secrets/$1" "$2"; }
SUPER() { PGPASSWORD="$(cat "$AFLDB_V2_PG_ROOT/secrets/superuser.pw")" "$AFLDB_V2_PG_BIN/psql" -X -q -v ON_ERROR_STOP=1 -h 127.0.0.1 -p 55881 -U afldb_v2_super -d postgres "$@"; }
# psql as afldb_owner on the stand-in: PG* environment, never a DSN on argv (packet rule)
PSQLP() { PGHOST=127.0.0.1 PGPORT=55881 PGUSER=afldb_owner PGDATABASE=afldb_prod PGPASSWORD="$(pw roles.json afldb_owner)" "$AFLDB_V2_PG_BIN/psql" -X "$@"; }
SNAPP() { bash "$WS/scripts/snap-standin.sh" "$1" "$EV/$1.json" || die "snap $1"; }
P=$WS/co/docs/v2/evidence/issue-404-406-20261220/data-repair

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
  C1=afldb_v2_orelrb383_test; C2=afldb_v2_orelrb384_test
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
i408)
  # The stand-in: a copy of the post-release, post-383/384 state (S3b), named afldb_prod, in THIS private cluster only.
  SUPER -c "CREATE DATABASE afldb_prod OWNER afldb_owner TEMPLATE $DB" || die "stand-in"
  SNAPP P0-standin
  { echo "## gate: 00 without production_packet_approved (must quit, nothing written)"; PSQLP -v ON_ERROR_STOP=1 -f "$P/00-actor-PROD-apply.sql"; rc $?
    echo "## gate: 01 with production_packet_approved=no (must quit)"; PSQLP -v ON_ERROR_STOP=1 -v production_packet_approved=no -f "$P/01-hof-PROD-apply.sql"; rc $?
    echo "## pre-check 01-hof-verify (read-only)"; PSQLP -v expected_db=afldb_prod -f "$P/01-hof-verify.sql"; rc $?
    echo "## pre-check 02-coach-verify (read-only)"; PSQLP -v expected_db=afldb_prod -f "$P/02-coach-verify.sql"; rc $?
  } 2>&1 | tee "$EV/50-i408-pre.txt"
  SNAPP P0b-gates; DIFF P0-standin P0b-gates
  { echo "## 00 actor"; PSQLP -v ON_ERROR_STOP=1 -v production_packet_approved=yes -f "$P/00-actor-PROD-apply.sql"; rc $?
    echo "## 01 HoF"; PSQLP -v ON_ERROR_STOP=1 -v production_packet_approved=yes -f "$P/01-hof-PROD-apply.sql"; rc $?
    echo "## 01 verify"; PSQLP -v expected_db=afldb_prod -f "$P/01-hof-verify.sql"; rc $?
  } 2>&1 | tee "$EV/51-i408-00-01.txt"
  SNAPP P1-hof; DIFF P0b-gates P1-hof
  { echo "## 02 coach"; PSQLP -v ON_ERROR_STOP=1 -v production_packet_approved=yes -f "$P/02-coach-PROD-apply.sql"; rc $?
    echo "## 02 verify"; PSQLP -v expected_db=afldb_prod -f "$P/02-coach-verify.sql"; rc $?
  } 2>&1 | tee "$EV/52-i408-02.txt"
  SNAPP P2-coach; DIFF P1-hof P2-coach
  { echo "## repeat 00, 01, 02 (must be no-ops)"
    PSQLP -v ON_ERROR_STOP=1 -v production_packet_approved=yes -f "$P/00-actor-PROD-apply.sql"; rc $?
    PSQLP -v ON_ERROR_STOP=1 -v production_packet_approved=yes -f "$P/01-hof-PROD-apply.sql"; rc $?
    PSQLP -v ON_ERROR_STOP=1 -v production_packet_approved=yes -f "$P/02-coach-PROD-apply.sql"; rc $?
  } 2>&1 | tee "$EV/53-i408-repeat.txt"
  SNAPP P2b-repeat; DIFF P2-coach P2b-repeat
  { echo "## rollback 02, 01, 00"
    PSQLP -v ON_ERROR_STOP=1 -v production_packet_approved=yes -f "$P/02-coach-PROD-rollback.sql"; rc $?
    PSQLP -v ON_ERROR_STOP=1 -v production_packet_approved=yes -f "$P/01-hof-PROD-rollback.sql"; rc $?
    PSQLP -v ON_ERROR_STOP=1 -v production_packet_approved=yes -f "$P/00-actor-PROD-rollback.sql"; rc $?
    echo "## rollback repeat 02 (must write nothing)"
    PSQLP -v ON_ERROR_STOP=1 -v production_packet_approved=yes -f "$P/02-coach-PROD-rollback.sql"; rc $?
  } 2>&1 | tee "$EV/54-i408-rollback.txt"
  SNAPP P3-rolledback; DIFF P0-standin P3-rolledback ;;
*) echo "usage: $0 mig|r383|f384|rb|i408" >&2; exit 2 ;;
esac
