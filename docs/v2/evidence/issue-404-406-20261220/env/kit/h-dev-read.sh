#!/usr/bin/env bash
# W-ENV decision H: DEV read-only coaching comparison (psql, read-only session, PG* env only; nothing secret printed)
set -u -o pipefail
export LC_ALL=C
umask 077
W=/mnt/ssd/afldb-i404-env-20261220T1650
CHK=/home/arm/projects/afldb
PGBIN=/usr/lib/postgresql/16/bin
KEY=AFLDB_BACKUP_DATABASE_URL
envf="$CHK/.env"
line=$(sed -n "s/^$KEY=//p" "$envf" | sed 's/^"\(.*\)"$/\1/')
re='^(postgres|postgresql)://([^:@/]+):([^@]*)@([^/:?]+)(:([0-9]+))?/([^?/]+)$'
[[ "$line" =~ $re ]] || { echo "unexpected DSN form (not printed)"; exit 2; }
PGUSER=${BASH_REMATCH[2]}; pwenc=${BASH_REMATCH[3]}; PGHOST=${BASH_REMATCH[4]}; PGPORT=${BASH_REMATCH[6]:-5432}; PGDATABASE=${BASH_REMATCH[7]}
PGPASSWORD=$(printf '%b' "${pwenc//\%/\\x}"); unset pwenc line BASH_REMATCH
[ "$PGDATABASE" = afldb_dev ] || { echo "REFUSE: database is not afldb_dev"; exit 3; }
export PGUSER PGHOST PGPORT PGDATABASE PGPASSWORD PGCONNECT_TIMEOUT=10
RO='-c default_transaction_read_only=on -c statement_timeout=120000 -c lock_timeout=2000 -c idle_in_transaction_session_timeout=120000'
echo "role=$PGUSER db=$PGDATABASE (host/port not printed)"
PGOPTIONS="$RO" PGAPPNAME=afldb-i404-env-read "$PGBIN/psql" -X -q -A -F "$(printf '\t')" -P pager=off -v ON_ERROR_STOP=1 -f "$W/kit/h-dev.sql"
echo "rc=$?"
