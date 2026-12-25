#!/usr/bin/env bash
# ISSUE-352 R7: executes the printed per-database record query (ISSUE-352-R7-PREPARATION.md section 2) and the section 4 filter on a disposable,
# socket-only PostgreSQL 16 cluster. REHEARSAL ONLY, as arm on the DEV host; it contacts no existing server. Production was not contacted.
# Usage: bash r7-sql-rehearsal.sh <ISSUE-352-R7-PREPARATION.md> <workspace parent>       Last line: R7 SQL REHEARSAL PASS|FAIL n/n
set -uo pipefail; export LC_ALL=C; DOC=$1; [ "$(hostname)" != afldb-prod ] || exit 2
B=/usr/lib/postgresql/16/bin; W=$(mktemp -d "$2/r7sql.XXXXXX") || exit 2; P=0; F=0
trap '"$B/pg_ctl" -D "$W/d" -m immediate -w stop > /dev/null 2>&1; rm -rf "$W"; [ -e "$W" ] && echo "CLEANUP NO" || echo "CLEANUP workspace removed; no server left"' EXIT
t() { if "${@:2}"; then P=$((P + 1)); echo "PASS $1"; else F=$((F + 1)); echo "FAIL $1"; fi; }
SQL=$(tr -d '\r' < "$DOC" | awk '/^SELECT d.datname,/{f=1} f{print} f && /pg_tablespace ORDER BY oid;"$/{exit}' | sed '$s/"$//'); echo "query sha256 $(sha256sum <<< "$SQL" | cut -c1-16), $(wc -l <<< "$SQL") lines, from the document"
"$B/initdb" -D "$W/d" -U postgres -A trust > /dev/null && "$B/pg_ctl" -D "$W/d" -w -l "$W/log" -o "-c listen_addresses='' -c unix_socket_directories=$W -p 55960" start > /dev/null || { echo "STOP cluster"; exit 1; }
q() { psql -X -v ON_ERROR_STOP=1 -h "$W" -p 55960 -U postgres -d "${D:-postgres}" -P pager=off "$@"; }; q -Atc 'select version()' | cut -c1-40
FIVE="afldb_prod_auth_recovery afldb_prod_candidate_20260926-213225 afldb_prod_candidate_20260927-142540 afldb_prod_pre_rebuild_20260907-234124 afldb_prod_pre_rebuild_20260928-101642"
for d in $FIVE afldb_prod afldb_restore_test afldbXprod_other; do q -qc "create database \"$d\""; done
O=$(q -c "$SQL"); RC=$?; echo "$O"
t "the printed query runs (exit 0)" [ "$RC" = 0 ]
t "it lists afldb_prod, afldb_restore_test and the five, and no other name" [ "$(grep -cE '^ +afldb' <<< "$O")" = 7 ]
t "afldbXprod_other is not matched by the literal prefix" bash -c "! grep -q afldbX <<< '$O'"
A=$(q -Atc "$SQL"); row() { grep "^$1|" <<< "$A"; }
t "last_file_write_base is filled for all seven" [ "$(awk -F'|' 'NF == 11 && $10 != ""' <<< "$A" | wc -l)" = 7 ]
t "only pg_default and pg_global are listed" [ "$(awk -F'|' 'NF == 3 {print $2}' <<< "$A" | sort | xargs)" = "pg_default pg_global" ]
t "the query itself opens no session in the five" [ "$(for d in $FIVE; do row "$d" | cut -d'|' -f6; done | sort -u)" = 0 ]
t "stats_reset is NULL when statistics were never reset, which section 2 makes a HOLD" [ -z "$(row afldb_prod_auth_recovery | cut -d'|' -f8)" ]
D=afldb_prod_auth_recovery q -Atc 'select 1' > /dev/null; sleep 2; A=$(q -Atc "$SQL")
t "one read-only session in a database is then counted" [ "$(row afldb_prod_auth_recovery | cut -d'|' -f6)" = 1 ]
mkdir "$W/ts"; q -qc "create tablespace other location '$W/ts'"; q -qc 'create database "afldb_prod_moved" tablespace other'; A=$(q -Atc "$SQL")
t "a database in another tablespace: last_file_write_base NULL, and the tablespace is listed (HOLD)" bash -c "[ -z \"\$(grep '^afldb_prod_moved|' <<< '$A' | cut -d'|' -f10)\" ] && grep -q '|other|' <<< '$A'"
q -qc 'drop database "afldb_prod_moved"'; for d in $FIVE; do "$B/dropdb" -h "$W" -p 55960 -U postgres "$d" || F=$((F + 1)); done
t "after the five are dropped by exact name, the section 4 filter lists only afldb_prod and afldb_restore_test" [ "$(q -Atc "select datname from pg_database where left(datname::text, 10) = 'afldb_prod' OR datname = 'afldb_restore_test' order by 1" | xargs)" = "afldb_prod afldb_restore_test" ]
[ "$F" = 0 ] && echo "R7 SQL REHEARSAL PASS $P/$P" || { echo "R7 SQL REHEARSAL FAIL $F failed, $P passed"; exit 1; }
