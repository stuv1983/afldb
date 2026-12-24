#!/usr/bin/env bash
# Stream G (c24, ISSUE-427): readable plans for the evidence. A fresh copy of the bridged base, the unbridged
# in-transaction state, rolled back. Default planner and nested loops forced: plain EXPLAIN of O and M; EXPLAIN
# (ANALYZE, BUFFERS, SETTINGS) of M only (O under forced nested loops does not finish: measured separately with a cap).
set -uo pipefail
. /mnt/ssd/afldb-cycle-20261224/G/env.sh
D=afldb_v2_g427plans_test
TPL=${TPL:-afldb_v2_g427base_test}
P=$G/plans/${PTAG:-base}; mkdir -p $P
IR drop-db $D --acknowledge-destroy $D > /dev/null 2>&1
IR create-db $D --template $TPL > /dev/null 2>&1
ex() { printf '\\echo %s\nEXPLAIN (%s)\n' "'=== $1'" "$2"; grep -v '^--' "$G/sql/$3.sql"; printf ';\n'; }
{
  printf '\\set ON_ERROR_STOP 1\n\\pset pager off\nBEGIN;\n'
  printf "UPDATE draft_persons SET player_id = NULL, link_status = 'unmatched', is_matching_backlog = true\n"
  printf " WHERE source_id = (SELECT id FROM sources WHERE key = 'draftguru') AND player_id IS NOT NULL AND coalesce(reported_games, 0) > 0;\n"
  printf 'SET LOCAL statement_timeout = 0;\n'
  ex "O (original), default planner, EXPLAIN" "SETTINGS" O
  ex "M (materialized), default planner, EXPLAIN" "SETTINGS" M
  printf 'SAVEPOINT a;\n'
  ex "M (materialized), default planner, EXPLAIN ANALYZE" "ANALYZE, BUFFERS, SETTINGS" M
  printf 'ROLLBACK TO SAVEPOINT a;\nSET LOCAL enable_hashjoin = off;\nSET LOCAL enable_mergejoin = off;\n'
  ex "O (original), nested loops forced, EXPLAIN (the shape that hung)" "SETTINGS" O
  ex "M (materialized), nested loops forced, EXPLAIN ANALYZE" "ANALYZE, BUFFERS, SETTINGS" M
  printf 'ROLLBACK;\n'
} > $P/plans.sql
IR run $D -- bash -c '. /mnt/ssd/afldb-cycle-20261224/G/env.sh; pgenv; psql -X -f '"$P/plans.sql" > $P/plans.txt 2>&1
echo "plans rc=$?"
IR drop-db $D --acknowledge-destroy $D > /dev/null 2>&1
