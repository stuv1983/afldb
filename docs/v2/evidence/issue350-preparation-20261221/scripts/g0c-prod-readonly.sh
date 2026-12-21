#!/usr/bin/env bash
# ISSUE-350 G0c (Thu 24 Dec 2026, read from 07:30 AEDT): read-only production check of the first nightly after the opening.
# Run ONCE, fed on stdin from the workstation (one SSH session, nothing written on the host):
#   C:\Windows\System32\OpenSSH\ssh.exe -o BatchMode=yes afldb "bash -s" < g0c-prod-readonly.sh
# Same read-only patterns as the 21 Dec preflight (i350-prod-ro-20261221.sh): credentials parsed into PG* of this shell only,
# never printed; default_transaction_read_only=on. Pair it with g0b-liveness.sh on streamanator (the hourly check OK).
# Prepared 21 Dec 2026; NOT yet exercised against production.
{
exec </dev/null
set -u -o pipefail
export LC_ALL=C
PC=/home/arm/projects/afldb
PGBIN=/usr/lib/postgresql/16/bin
echo "host=$(hostname) user=$(id -un) now=$(date -u +%FT%TZ) local=$(date '+%F %T %Z')"
echo "== settle unit (expect Result=success, ExecMainStatus=0, last run this morning)"
systemctl show -p Result -p ExecMainStatus -p ExecMainStartTimestamp -p ExecMainExitTimestamp afldb-settle-afl-api.service
systemctl list-timers --all --no-pager 2>/dev/null | grep -E 'afldb-settle-afl-api' | sed 's/^/   /'
echo "== failure-status (the ISSUE-332 forced command's own read-only report)"
/bin/sh "$PC/deploy/afldb-settle-failure-status.sh" 2>&1 | head -5
RE='^([a-z]+)://([^:@/]+)(:([^@]*))?@([^/:?]+)(:([0-9]+))?/([^?]+).*$'
v=$(sed -n 's/^AFLDB_BACKUP_DATABASE_URL=//p' "$PC/.env" | tail -1 | sed 's/^"\(.*\)"$/\1/')
if [[ "$v" =~ $RE ]]; then
  export PGUSER=${BASH_REMATCH[2]} PGHOST=${BASH_REMATCH[5]} PGPORT=${BASH_REMATCH[7]:-5432} PGDATABASE=${BASH_REMATCH[8]}
  PGPASSWORD=$(printf '%b' "${BASH_REMATCH[4]//\%/\\x}"); export PGPASSWORD PGCONNECT_TIMEOUT=10
  unset v BASH_REMATCH
  export PGOPTIONS='-c default_transaction_read_only=on -c statement_timeout=60000 -c lock_timeout=2000' PGAPPNAME=afldb-i350-g0c
  echo "== database (expect: the opened 2027 row untouched, a completed settle batch for season 2027 after the opening)"
  "$PGBIN/psql" -X -q -At -F ' | ' -P pager=off <<'SQL'
SELECT 'transaction_read_only', current_setting('transaction_read_only');
SELECT 'identity', current_database(), (SELECT oid::text FROM pg_database WHERE datname=current_database()), (SELECT system_identifier::text FROM pg_control_system());
SELECT 'ledger', count(*), max(name COLLATE "C") FROM afldb_meta.schema_migrations;
SELECT 'season2027', to_jsonb(s) FROM seasons s WHERE year = 2027;
SELECT 'clubs_2027_ids', array_agg(id ORDER BY id) FROM clubs WHERE last_season = 2027;
SELECT 'orgs_2027_ids', array_agg(id ORDER BY id) FROM club_organizations WHERE last_season = 2027;
SELECT 'matches_2027', count(*) FROM matches WHERE season = 2027;
SELECT 'last_batches', id, tool, status, started_at, left(notes, 120) FROM import_batches ORDER BY id DESC LIMIT 4;
SQL
  echo "psql exit=$?"
  unset PGPASSWORD PGUSER PGHOST PGPORT PGDATABASE PGOPTIONS
else
  unset v; echo "AFLDB_BACKUP_DATABASE_URL not parseable (value not printed)"
fi
echo "== END G0c read $(date -u +%FT%TZ)"
}
