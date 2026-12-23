#!/usr/bin/env bash
# Stream O (cycle 24 Dec 2026): ISSUE-419 DEV first-use REHEARSAL, setup. Restores a COPY of the verified DEV backup
# taken 23 Dec 2026 15:54Z (/home/arm/backups/afldb-c23b-devdeploy-20261223T1552Z, ledger 120) into a NEW private
# cluster (127.0.0.1:55975) at main 4930000b (code identical to DEV's 1dd26324). It never connects to the shared DEV
# database, service or checkout; it reads the backup file and two snapshot directories, copying them. Mode 700.
set -u -o pipefail
umask 077
O=/mnt/ssd/afldb-cycle-20261224/O
WS=$O/w
DB=afldb_v2_o419dev_test
BK=/home/arm/backups/afldb-c23b-devdeploy-20261223T1552Z
DUMPNAME=afldb_dev-20261223T155409Z.dump
SNAPSRC=/mnt/ssd/afldb-rem3-rebuild-20261114/cand/data/sources/afltables/club_lists/club-lists-20260905
export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH"
unset NODE_OPTIONS NODE_PATH AFLDB_TEST_DATABASE_URL
export AFLDB_V2_PG_ROOT=$WS/pg AFLDB_V2_PG_BIN=/usr/lib/postgresql/16/bin AFLDB_V2_PG_PORT=55975
EV=$WS/ev
die() { echo "SETUP-FAIL: $*" >&2; exit 1; }
strip() { sed 's/\x1b\[[0-9;]*m//g' | grep -viE 'postgres(ql)?://|password='; }
IR() { (cd "$WS/co" && node --import tsx tools/v2/isolated-pg.ts "$@") 2>&1 | strip; return "${PIPESTATUS[0]}"; }
RUNDB() { (cd "$WS/co" && node --import tsx tools/v2/isolated-pg.ts run "$DB" -- "$@") 2>&1 | strip | grep -v '^isolated-pg:'; return "${PIPESTATUS[0]}"; }

[ -e "$WS" ] && die "$WS exists"
install -d -m 700 "$WS" "$WS/co" "$WS/pg" "$WS/ev" "$WS/in" || die mkdir
tar -xf "$O/in/main-4930000b.tar" -C "$WS/co" || die "extract main"
cd "$WS/co" || die cd
echo "== npm ci $(date -Is)"; npm ci --no-audit --no-fund --loglevel=error > "$EV/00-npm-ci.txt" 2>&1 || die "npm ci"
echo "== venv $(date -Is)"
python3.12 -m venv .venv && .venv/bin/python -m pip install -q --isolated --require-hashes --no-deps --only-binary=:all: \
  -r tools/rebuild/python-runtime.requirements.txt || die venv
.venv/bin/python -c 'import sys, psycopg; print("python", sys.version.split()[0], "psycopg", psycopg.__version__)' | tee "$EV/00-python.txt"
node --version | tee -a "$EV/00-python.txt"
install -d "$WS/co/data/sources/afltables/club_lists" && cp -a "$SNAPSRC" "$WS/co/data/sources/afltables/club_lists/" || die snapshot
echo "club-lists-20260905 files: $(find "$WS/co/data/sources/afltables/club_lists/club-lists-20260905" -type f | wc -l)" | tee "$EV/00-snapshot.txt"
cp "$BK/$DUMPNAME" "$WS/in/$DUMPNAME" || die "copy dump"
( cd "$BK" && grep " $DUMPNAME\$" SHA256SUMS ) > "$WS/in/dump.sha256" || die "sum line"
( cd "$WS/in" && sha256sum -c dump.sha256 ) | tee "$EV/01-dump-sha.txt" || die "dump sha"
SHA=$(cut -d' ' -f1 "$WS/in/dump.sha256")
"$AFLDB_V2_PG_BIN/pg_restore" --list "$WS/in/$DUMPNAME" > /dev/null && echo "pg_restore --list rc 0" | tee -a "$EV/01-dump-sha.txt"
IR init || die init
IR start || die start
IR roles > "$EV/02-roles.txt" || die roles
IR create-db "$DB" || die create-db
cp "$WS/co/docs/v2/evidence/issue350-readiness-20261221/scripts/restore-dump.mjs" "$WS/co/.o419-restore.mjs"
RUNDB node .o419-restore.mjs "$WS/in/$DUMPNAME" "$SHA" | tee "$EV/03-restore.txt"; [ "${PIPESTATUS[0]}" = 0 ] || die restore
rm -f "$WS/co/.o419-restore.mjs"
{ RUNDB node --import tsx tools/db/migrate.ts --target test --status | tail -4
  RUNDB node --import tsx tools/db/privileges.ts --target test > "$EV/04-privileges.txt"; echo "privileges rc=$?"
} 2>&1 | tee "$EV/04-migrate-status.txt"
echo "SETUP-DONE $(date -Is)"
