#!/usr/bin/env bash
# wg-setup.sh WS SRC [PORT] (C8 r7, 30 Dec 2026): on the DEV host, as arm. Makes ONE disposable cluster for the writer-guard rehearsal in the new private directory WS:
# generated passwords, loopback only, a synthetic database built from CAND-M's own migrations 001 to 118. It reads the Git objects of the checkout SRC and the retained
# node_modules, nothing else; no dump, no shared database. It removes nothing. Stop the cluster with: wg-setup.sh stop WS
MODE=make; [ "${1:-}" != stop ] || { MODE=stop; shift; }
WS=${1:?WS}; . "$(dirname "$0")/wg-safe.sh"; ws_ok
NM=/mnt/ssd/afldb/workspaces/cand5-check-20261208/src/node_modules; CAND=3439bb3f3c5ebb369deb05b47315a0f8be7c8310; DB=afldb_v2_wg_test
export PATH="/usr/lib/postgresql/16/bin:$HOME/.nvm/versions/node/v22.23.2/bin:$PATH"
ipg() { (cd "$WS/co" && AFLDB_V2_PG_ROOT=$WS/pg AFLDB_V2_PG_BIN=/usr/lib/postgresql/16/bin AFLDB_V2_PG_PORT=$PORT node --import tsx tools/v2/isolated-pg.ts "$@"); }
if [ $MODE = stop ]; then PORT=$(cat "$WS/port"); db_ok; ipg stop; exit; fi
SRC=${2:?SRC}; PORT=${3:-55948}
[[ $PORT =~ ^559[0-9]{2}$ ]] || die "port $PORT is not in 55900 to 55999"
for d in co pg port .wg-fixture; do [ ! -e "$WS/$d" ] || die "$WS/$d exists: a new workspace is needed"; done
[ -z "$(ss -ltnH "sport = :$PORT")" ] || die "port $PORT is in use"
echo "$PORT" > "$WS/port"
git clone -q --no-checkout "$SRC" "$WS/co" && git -C "$WS/co" checkout -q -B main "$CAND" || die "clone"
printf 'node_modules\n.env\n' >> "$WS/co/.git/info/exclude"; ln -s "$NM" "$WS/co/node_modules"
{ ipg init && printf "fsync = off\nsynchronous_commit = off\nfull_page_writes = off\nshared_buffers = 128MB\nlog_line_prefix = '%%m %%u@%%d/%%a '\n" >> "$WS/pg/data/postgresql.conf" && ipg start && ipg roles && ipg create-db "$DB"; } > "$WS/setup.txt" 2>&1 || { tail -n 5 "$WS/setup.txt"; die "cluster"; }
M=$WS/co/src/db/migrations/119_draftguru_gate_app_read.sql; mv -n -- "$M" "$WS/119.held"
ipg run "$DB" -- bash -c 'AFLDB_TEST_DATABASE_URL=$AFLDB_OWNER_DATABASE_URL node --import tsx tools/db/migrate.ts --target test' > "$WS/migrate.txt" 2>&1; RC=$?
mv -n -- "$WS/119.held" "$M"; tail -n 1 "$WS/migrate.txt"
[ $RC = 0 ] || { tail -n 8 "$WS/migrate.txt"; die "migrations"; }
ipg run "$DB" -- bash -c 'env | grep -E "^(AFLDB_[A-Z]+_DATABASE_URL|DATABASE_URL)=" | grep -v TEST > "$1"' _ "$WS/co/.env" || die ".env"
echo "ENV keys (values not printed): $(cut -d= -f1 "$WS/co/.env" | sort | tr '\n' ' ')"
[ -z "$(git -C "$WS/co" status --porcelain)" ] || die "the clone is not clean"
printf '127.0.0.1:%s:*:*:%s\n' "$PORT" "$(cat "$WS/pg/secrets/superuser.pw")" > "$WS/pgpass"
pg_controldata "$WS/pg/data" | sed -n 's/^Database system identifier: *//p' > "$WS/sysid"
tr -d - < /proc/sys/kernel/random/uuid > "$WS/.wg-fixture"
P() { PGPASSFILE=$WS/pgpass psql -X -q -v ON_ERROR_STOP=1 -h 127.0.0.1 -p "$PORT" -U "$SU" -d postgres "$@"; }
P -c "CREATE TABLE public.wg_fixture (token text)" -c "INSERT INTO public.wg_fixture VALUES ('$(cat "$WS/.wg-fixture")')" -c "CREATE DATABASE afldb_v2_wgtpl_test TEMPLATE $DB" || die "marker or template"
db_ok
echo "SETUP DONE $WS port $PORT database $DB (synthetic, migrations 001 to 118)"
