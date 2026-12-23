# Stream P: list the private cluster's databases (owner env, no DSN in argv).
source /mnt/ssd/afldb-cycle-20261223/P/scripts/env.sh >/dev/null 2>&1
cd $P/src
IR run afldb_v2_rb_p421_test -- bash -c 'eval "$(node '"$P"'/scripts/pgenv.cjs)"; psql -X -At -c "SELECT datname, pg_size_pretty(pg_database_size(datname)) FROM pg_database WHERE datname NOT IN ('"'"'postgres'"'"','"'"'template0'"'"','"'"'template1'"'"') ORDER BY 1"'
