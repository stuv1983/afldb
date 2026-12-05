#!/usr/bin/env bash
# followon 5 Dec 2026, ISSUE-352 R7 preparation §2/§4 fixture: run the per-database record query EXACTLY as written in
# ISSUE-352-R7-PREPARATION.md:45-62 (at f66286c3; passed to psql -c as the same single string) against a DISPOSABLE PostgreSQL 16
# cluster owned by arm (no sudo, Unix socket only, listen_addresses='', port 61606), with the seven production database NAMES
# recreated empty. It checks output shape and each HOLD trigger; then the R7 drop form and the §4 acceptance filter. Nothing here
# touches production, the DEV database or the DEV app. Usage: bash r7.sh <workspace> <sql-file>
set -uo pipefail; export LC_ALL=C; umask 077
W=$1; SQLF=$2; B=/usr/lib/postgresql/16/bin; D=$W/data; S=$W/sock; P=61606
[ -e "$D" ] && { echo "STOP $D exists"; exit 2; }
mkdir -p "$S" "$W/ts"
SQL=$(cat "$SQLF"); echo "sql sha256 $(sha256sum < "$SQLF" | cut -d' ' -f1)"
$B/initdb -D "$D" -U arm -A trust --no-sync > "$W/initdb.log" 2>&1 || { echo "initdb failed"; exit 3; }
start() { $B/pg_ctl -D "$D" -w -l "$W/pg.log" -o "-c listen_addresses='' -c unix_socket_directories=$S -p $P" start > /dev/null; }
start || { echo "start failed"; exit 3; }
q() { $B/psql -X -h "$S" -p $P -U arm -v ON_ERROR_STOP=1 "$@"; }
rec() { echo "--- record: $1"; q -d postgres -P pager=off -c "$SQL"; echo "record rc=$?"; }
echo "server: $(q -d postgres -Atc 'SELECT version()')"; echo "client: $($B/psql --version)"
FIVE=(afldb_prod_auth_recovery afldb_prod_candidate_20260926-213225 afldb_prod_candidate_20260927-142540
      afldb_prod_pre_rebuild_20260907-234124 afldb_prod_pre_rebuild_20260928-101642)
for n in afldb_prod "${FIVE[@]}" afldb_restore_test afldbXprod_decoy; do $B/createdb -h "$S" -p $P -U arm "$n" || echo "createdb $n failed"; done
echo "=== S1 fresh databases (no stats reset, no sessions)"; rec S1
echo "=== S2 one read-only session to ${FIVE[0]} (SELECT 1), then the record"; q -d "${FIVE[0]}" -Atc 'SELECT 1' > /dev/null; rec S2
echo "=== S3 a write to ${FIVE[1]} (CREATE TABLE + INSERT), checkpoint, then the record"
q -d "${FIVE[1]}" -c 'CREATE TABLE t(i int); INSERT INTO t VALUES (1);' > /dev/null; q -d postgres -c CHECKPOINT > /dev/null; rec S3
echo "=== S4 a non-default tablespace holding a relation of ${FIVE[2]}"
q -d postgres -c "CREATE TABLESPACE fo5_ts LOCATION '$W/ts'" > /dev/null
q -d "${FIVE[2]}" -c 'CREATE TABLE t2(i int) TABLESPACE fo5_ts' > /dev/null; rec S4
echo "=== S5 pg_stat_reset() inside ${FIVE[3]}"; q -d "${FIVE[3]}" -Atc 'SELECT pg_stat_reset()' > /dev/null; rec S5
echo "=== S6 clean restart (fast shutdown), then the record"
$B/pg_ctl -D "$D" -w -m fast stop > /dev/null; start; rec S6
echo "=== S7 crash-style restart (immediate shutdown), then the record"
$B/pg_ctl -D "$D" -w -m immediate stop > /dev/null; start; rec S7
echo "=== S8 connection held open to ${FIVE[4]} while the record runs"
( q -d "${FIVE[4]}" -Atc 'SELECT pg_sleep(8)' > /dev/null ) & sleep 2; rec S8; wait
echo "=== S9 the packet probe filter vs the literal-prefix filter (decoy afldbXprod_decoy)"
q -d postgres -Atc "SELECT 'LIKE: ' || string_agg(datname, ',' ORDER BY datname) FROM pg_database WHERE datname LIKE 'afldb_prod%'"
q -d postgres -Atc "SELECT 'left: ' || string_agg(datname, ',' ORDER BY datname) FROM pg_database WHERE left(datname::text, 10) = 'afldb_prod' OR datname = 'afldb_restore_test'"
echo "=== S10 the R7 drop form (dropdb --if-exists <exact name>) for the five, then the §4 acceptance query"
q -d "${FIVE[2]}" -c 'DROP TABLE t2' > /dev/null   # the fixture's tablespace relation, so DROP TABLESPACE can follow
for n in "${FIVE[@]}"; do $B/dropdb -h "$S" -p $P -U arm --if-exists "$n"; echo "dropdb $n rc=$?"; done
q -d postgres -P pager=off -c "SELECT datname FROM pg_database WHERE left(datname::text, 10) = 'afldb_prod' OR datname = 'afldb_restore_test' ORDER BY datname"
echo "=== teardown"; q -d postgres -c 'DROP TABLESPACE fo5_ts' > /dev/null
$B/pg_ctl -D "$D" -w -m fast stop > /dev/null && echo "stopped"
grep -c -E 'FATAL|PANIC' "$W/pg.log" | sed 's/^/pg.log FATAL|PANIC lines: /'
echo "R7 FIXTURE DONE"
