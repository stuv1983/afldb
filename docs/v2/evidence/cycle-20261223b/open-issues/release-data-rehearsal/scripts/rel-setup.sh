#!/usr/bin/env bash
# Stream O (cycle 23 Dec 2026 b): re-rehearsal of the post-release production data steps (ISSUE-383/384, ISSUE-408) at
# CAND-M 3439bb3f on the latest verified off-host production dump, in a NEW private cluster (127.0.0.1:55881).
# Adapted from docs/v2/evidence/closeout-20261208/release-rehearsal/scripts/setup.sh. Touches no DEV or production
# database, checkout, service or timer. The dump holds production data: workspace mode 700, umask 077, no row output.
set -u -o pipefail
umask 077
O=/mnt/ssd/afldb-cycle-20261223b/O
WS=$O/rel
PIN=3439bb3f
DUMPDIR=/mnt/ssd/afldb-offhost-prod
DUMPNAME=afldb_prod-20261223-022301.dump
DUMP=$DUMPDIR/$DUMPNAME
DB=afldb_v2_orel_test
export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH"
unset NODE_OPTIONS NODE_PATH AFLDB_TEST_DATABASE_URL
export AFLDB_V2_PG_ROOT=$WS/pg AFLDB_V2_PG_BIN=/usr/lib/postgresql/16/bin AFLDB_V2_PG_PORT=55881
die() { echo "SETUP-FAIL: $*" >&2; exit 1; }
strip() { sed 's/\x1b\[[0-9;]*m//g' | grep -viE 'postgres(ql)?://|password='; }
IR() { (cd "$WS/co" && node --import tsx tools/v2/isolated-pg.ts "$@") 2>&1 | strip; return "${PIPESTATUS[0]}"; }
RUNDB() { (cd "$WS/co" && node --import tsx tools/v2/isolated-pg.ts run "$DB" -- "$@") 2>&1 | strip | grep -v '^isolated-pg:'; return "${PIPESTATUS[0]}"; }

[ -e "$WS" ] && die "$WS exists"
install -d -m 700 "$WS" "$WS/co" "$WS/pg" "$WS/ev" "$WS/scripts" || die mkdir
cp "$O/scripts/rel-"*.sh "$O/scripts/snap-standin.sh" "$WS/scripts/" || die "copy scripts"
tar -xf "$O/in/candm-3439bb3f.tar" -C "$WS/co" || die "extract CAND-M"
R=$WS/co/docs/v2/evidence/closeout-20261208/release-rehearsal/scripts
cp "$R/snap.py" "$R/diff.py" "$R/rb384.py" "$WS/scripts/" || die "copy 8 Dec helpers"
cp "$WS/co/docs/v2/evidence/issue350-readiness-20261221/scripts/restore-dump.mjs" "$WS/scripts/" || die "copy restore helper"
echo "pin $PIN (git archive of 3439bb3f from the stream worktree)" > "$WS/ev/00-pin.txt"
( cd "$WS/co" && sha256sum tools/migration/rekey_brisbane_bears_bf.py tools/migration/import_awards.py tools/records/import-first-kick-goal.ts \
    src/lib/ingest/resolve-names.ts docs/v2/evidence/issue-404-406-20261220/data-repair/*-PROD-*.sql docs/v2/evidence/issue-404-406-20261220/data-repair/*-verify.sql ) >> "$WS/ev/00-pin.txt"
cd "$WS/co" || die cd
echo "== npm ci $(date -Is)"; npm ci --no-audit --no-fund --loglevel=error > "$WS/ev/00-npm-ci.txt" 2>&1 || die "npm ci"
echo "== venv $(date -Is)"
python3.12 -m venv .venv && .venv/bin/python -m pip install -q --isolated --require-hashes --no-deps --only-binary=:all: \
  -r tools/rebuild/python-runtime.requirements.txt || die venv
.venv/bin/python -c 'import sys, psycopg; print("python", sys.version.split()[0], "psycopg", psycopg.__version__)' | tee "$WS/ev/00-python.txt"
cp /home/arm/projects/afldb/data/records/first-kick-goal.csv "$WS/co/data/records/first-kick-goal.csv" || die "fkg extract"
echo "fkg extract crlf-normalised sha256: $(sed 's/\r$//' "$WS/co/data/records/first-kick-goal.csv" | sha256sum | cut -d' ' -f1) (pin 8f234f3b76ce...)" | tee "$WS/ev/00-fkg.txt"
(cd "$DUMPDIR" && sha256sum -c "$DUMPNAME.sha256") | tee "$WS/ev/01-dump-sha.txt" || die "dump sha"
SHA=$(sha256sum "$DUMP" | cut -d' ' -f1); echo "dump $DUMPNAME sha256 $SHA" | tee -a "$WS/ev/01-dump-sha.txt"
grep "dump=$DUMPNAME sha256=$SHA" /home/arm/afldb-ops/state/offhost-pull.log | tail -1 | tee -a "$WS/ev/01-dump-sha.txt"
pg_restore --list "$DUMP" > /dev/null && echo "pg_restore --list rc 0" | tee -a "$WS/ev/01-dump-sha.txt"
IR init || die init
IR start || die start
IR roles > "$WS/ev/02-roles.txt" || die roles
IR create-db "$DB" || die create-db
cp "$WS/scripts/restore-dump.mjs" "$WS/co/.rel-restore.mjs"
RUNDB node .rel-restore.mjs "$DUMP" "$SHA" | tee "$WS/ev/03-restore.txt"; [ "${PIPESTATUS[0]}" = 0 ] || die restore
rm -f "$WS/co/.rel-restore.mjs"
RUNDB "$WS/co/.venv/bin/python" "$WS/scripts/snap.py" S0-restored "$WS/ev/S0-restored.json" || die snap
echo "SETUP-DONE $(date -Is)"
