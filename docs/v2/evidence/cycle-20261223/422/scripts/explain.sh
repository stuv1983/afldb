# Stream T: capture the real plans of getClubBrownlowHistory's statements with auto_explain on a disposable copy.
# Superuser credential comes from the 0600 secret file via PGPASSWORD (environment), never argv.
set -uo pipefail
source /mnt/ssd/afldb-cycle-20261223/T/scripts/env.sh
tag=${1:-x1}; DB=afldb_v2_t422ae${tag}_test
ls /usr/lib/postgresql/16/lib/auto_explain.so >> $E/explain.txt 2>&1 || exit 1
step explain.txt create-$tag IR create-db $DB --template afldb_v2_t422base_test || exit 1
export PGPASSWORD="$(cat $T/pg/secrets/superuser.pw)" PGHOST=127.0.0.1 PGPORT=55740 PGUSER=afldb_v2_super
P=$AFLDB_V2_PG_BIN/psql
$P -d $DB -v ON_ERROR_STOP=1 -q <<SQL >> $E/explain.txt 2>&1
ALTER DATABASE $DB SET session_preload_libraries = 'auto_explain';
ALTER DATABASE $DB SET auto_explain.log_min_duration = 40;
ALTER DATABASE $DB SET auto_explain.log_analyze = on;
ALTER DATABASE $DB SET auto_explain.log_buffers = on;
ALTER DATABASE $DB SET auto_explain.log_timing = on;
ALTER DATABASE $DB SET auto_explain.log_nested_statements = on;
ALTER DATABASE $DB SET auto_explain.log_level = 'warning';
SQL
unset PGPASSWORD
L=$(ls -t $T/pg/data/log/* | head -1); before=$(wc -l < $L)
step explain.txt run-$tag IR run $DB -- node node_modules/vitest/vitest.mjs run tests/integration/club-comparison.test.ts -t "keeps every warm H2H query" --reporter=verbose
tail -n +$((before+1)) $L > $E/logs/explain-$tag-server.log
echo "server log lines captured: $(wc -l < $E/logs/explain-$tag-server.log)" >> $E/explain.txt
step explain.txt drop-$tag IR drop-db $DB --acknowledge-destroy $DB
