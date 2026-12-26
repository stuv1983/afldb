# creates and starts the two isolated clusters; P gets stock PostgreSQL settings, T keeps the tool's
set -eu
. "$(dirname "$0")/env.sh"; cd $W/src
useT; IR init; IR start; IR roles
useP; IR init
sed -i -E "s/^(max_connections = 300|shared_buffers = 1GB|work_mem = 32MB|maintenance_work_mem = 512MB)$/# \1 (stock value used, AFLDB-ISSUE-436)/" $AFLDB_V2_PG_ROOT/data/postgresql.conf
taskset -c 10,11 node --import tsx tools/v2/isolated-pg.ts start; IR roles
