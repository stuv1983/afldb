set -u -o pipefail
export LC_ALL=C
umask 077
R=/home/arm/ops/i348
ENV_FILE=/home/arm/projects/afldb/.env
PGBIN=/usr/lib/postgresql/16/bin
say() { echo "== $* $(date -u +%FT%TZ) local=$(TZ=Australia/Melbourne date +%T)"; }
halt() { unset PGPASSWORD; echo "SITTING STOP: $1"; exit "${2:-30}"; }
[ "$(hostname)" = afldb-prod ] || halt "host is $(hostname)" 3
window() {  # window <latest HHMM exclusive>
  local hm; hm=$(TZ=Australia/Melbourne date +%H%M)
  [ "$hm" -ge 2000 ] && [ "$hm" -lt "$1" ] || halt "outside the approved window (local $hm, limit $1)" 3
  echo "window OK (local $hm < $1)"
}
writers() {
  local u s
  for u in afldb-settle-afl-api.service afldb-settle-afl-api-brownlow.service afldb-backup.service afldb-backup-verify.service afldb-settle-afltables.service afldb-email-intake.service; do
    s=$(systemctl is-active "$u" 2>/dev/null); echo "unit $u ${s:-unknown}"
    case "$s" in active|activating|reloading|deactivating) halt "writer unit $u is $s" 3 ;; esac
  done
}
envval() { sed -n "s/^$1=//p" "$ENV_FILE" | tail -1 | sed 's/^"\(.*\)"$/\1/'; }
RE='^([a-z]+)://([^:@/]+)(:([^@]*))?@([^/:?]+)(:([0-9]+))?/([^?]+).*$'
batches() {  # read-only: running import batches and other active sessions
  local v out
  v=$(envval AFLDB_BACKUP_DATABASE_URL); [[ "$v" =~ $RE ]] || halt "backup DSN unparsable" 3
  [ "${BASH_REMATCH[2]}" = afldb_backup ] && [ "${BASH_REMATCH[8]}" = afldb_prod ] || halt "backup DSN not afldb_backup@afldb_prod" 3
  out=$(PGUSER=${BASH_REMATCH[2]} PGHOST=${BASH_REMATCH[5]} PGPORT=${BASH_REMATCH[7]:-5432} PGDATABASE=${BASH_REMATCH[8]} \
    PGPASSWORD=$(printf '%b' "${BASH_REMATCH[4]//\%/\\x}") PGCONNECT_TIMEOUT=10 PGAPPNAME=afldb-i348-sitting \
    PGOPTIONS='-c default_transaction_read_only=on -c statement_timeout=30000 -c lock_timeout=2000' \
    "$PGBIN/psql" -X -q -At -F '|' -v ON_ERROR_STOP=1 <<'SQL'
BEGIN READ ONLY;
SET LOCAL TIME ZONE 'Australia/Melbourne';
SELECT 'running_batches', count(*) FROM import_batches WHERE status = 'running';
SELECT 'batch', id, tool, coalesce(target_table, ''), status, started_at, completed_at FROM import_batches ORDER BY id DESC LIMIT 3;
SELECT 'session', coalesce(usename, ''), coalesce(application_name, ''), state, count(*) FROM pg_stat_activity
 WHERE datname = current_database() AND pid <> pg_backend_pid() AND state IS DISTINCT FROM 'idle' GROUP BY 2, 3, 4 ORDER BY 2, 3, 4;
ROLLBACK;
SQL
) || { unset v BASH_REMATCH; halt "batch query failed" 4; }
  unset v BASH_REMATCH
  printf '%s\n' "$out"
  printf '%s\n' "$out" | grep -qx 'running_batches|0' || halt "a running import batch exists" 3
}
say "A1 pre-check and staging directories"
window 2230
writers
batches
[ ! -e "$R" ] || halt "$R already exists" 3
mkdir -m 700 "$R" "$R/in" "$R/seal" "$R/upload" || halt "mkdir failed" 3
ls -la "$R"
say "A1 done"
