#!/usr/bin/env bash
# Closeout 2026-12-08: disposable release rehearsal workspace on streamanator.
# Builds a pin checkout of origin/main 0fed73d1 (git archive from the DEV clone; read-only there), a NEW isolated cluster,
# and restores the 7 Dec 22:00 pre-S4 production dump (sha256 8f2743d7...) into a fresh marked _test database.
# Touches no DEV or production database, checkout, service or timer.
set -u -o pipefail
umask 077
WS=/mnt/ssd/afldb/workspaces/closeout-rel-20261208
PIN=0fed73d17e1283675751c162d1f31ee872113543
DUMPDIR=/mnt/ssd/afldb-i379-s4-pre-20261207T110016Z
DUMP=$DUMPDIR/afldb_prod-20261207-220016.dump
DB=afldb_v2_rel20261208_test
export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH"
export AFLDB_V2_PG_ROOT=$WS/pg AFLDB_V2_PG_BIN=/usr/lib/postgresql/16/bin AFLDB_V2_PG_PORT=55811
die() { echo "SETUP-FAIL: $*" >&2; exit 1; }
strip() { sed 's/\x1b\[[0-9;]*m//g' | grep -viE 'postgres(ql)?://|password='; }
IR() { (cd "$WS/co" && node --import tsx tools/v2/isolated-pg.ts "$@") 2>&1 | strip; return "${PIPESTATUS[0]}"; }
RUNDB() { (cd "$WS/co" && node --import tsx tools/v2/isolated-pg.ts run "$DB" -- "$@") 2>&1 | strip | grep -v '^isolated-pg:'; return "${PIPESTATUS[0]}"; }

[ -e "$WS" ] && die "$WS exists"
install -d -m 700 "$WS" "$WS/co" "$WS/pg" "$WS/ev" "$WS/scripts" || die mkdir
cp "$(dirname "$0")"/*.py "$(dirname "$0")"/*.sh "$WS/scripts/" || die "copy scripts"
git -C /home/arm/projects/afldb cat-file -e "$PIN^{commit}" || die "pin missing in DEV clone"
git -C /home/arm/projects/afldb archive "$PIN" | tar -x -C "$WS/co" || die archive
ln -s /home/arm/projects/afldb/node_modules "$WS/co/node_modules"
cp /home/arm/projects/afldb/data/records/first-kick-goal.csv "$WS/co/data/records/first-kick-goal.csv" || die "fkg extract"
echo "fkg extract crlf-normalised sha256: $(sed 's/\r$//' "$WS/co/data/records/first-kick-goal.csv" | sha256sum | cut -d' ' -f1) (pin 8f234f3b76ce...)"
echo "pin $PIN" > "$WS/ev/00-pin.txt"
(cd "$DUMPDIR" && sha256sum -c afldb_prod-20261207-220016.dump.sha256) | tee "$WS/ev/01-dump-sha.txt" || die "dump sha"
SHA=$(sha256sum "$DUMP" | cut -d' ' -f1); echo "dump sha256 $SHA" | tee -a "$WS/ev/01-dump-sha.txt"
pg_restore --list "$DUMP" > /dev/null && echo "pg_restore --list rc 0" | tee -a "$WS/ev/01-dump-sha.txt"
IR init || die init
IR start || die start
IR roles > "$WS/ev/02-roles.txt" || die roles
IR create-db "$DB" || die create-db
cp /mnt/ssd/afldb/workspaces/i385-dev-deploy-20261208/scripts/restore.mjs "$WS/co/.rel-restore.mjs"
RUNDB node .rel-restore.mjs "$DUMP" "$SHA" | tee "$WS/ev/03-restore.txt"; [ "${PIPESTATUS[0]}" = 0 ] || die restore
rm -f "$WS/co/.rel-restore.mjs"
RUNDB /home/arm/projects/afldb/.venv/bin/python "$WS/scripts/snap.py" S0-restored "$WS/ev/S0.json" || die snap
echo SETUP-DONE
