set -u -o pipefail
export LC_ALL=C
umask 077
R=/home/arm/ops/i379-s4-plan-20261207
C=$R/code2
W=$R/s4x
ENV_FILE=/home/arm/projects/afldb/.env
PY=/home/arm/projects/afldb/.venv/bin/python
PGBIN=/usr/lib/postgresql/16/bin
SEAL=/home/arm/ops/i348/seal
EXP=f3f120ef6d1d6a0b3fcecb740c36c76adeecc0a100bfa295fea6bd46a007a7c0
say() { echo "== $* $(date -u +%FT%TZ) local=$(TZ=Australia/Melbourne date +%T)"; }
halt() { unset PGPASSWORD AFLDB_IMPORT_DATABASE_URL V 2>/dev/null; echo "SITTING STOP: $1"; exit "${2:-30}"; }
[ "$(hostname)" = afldb-prod ] || halt "host is $(hostname)" 3
window() {  # window <latest HHMM exclusive>; window opens 22:00
  local hm; hm=$(TZ=Australia/Melbourne date +%H%M)
  [ "$(TZ=Australia/Melbourne date +%F)" = 2026-12-07 ] && [ "$hm" -ge 2200 ] && [ "$hm" -lt "$1" ] \
    || halt "outside the approved window (local $(TZ=Australia/Melbourne date '+%F %H%M'), limit $1)" 3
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
ro() {  # ro: run stdin SQL read-only as afldb_backup@afldb_prod
  local v; v=$(envval AFLDB_BACKUP_DATABASE_URL); [[ "$v" =~ $RE ]] || halt "backup DSN unparsable" 3
  [ "${BASH_REMATCH[2]}" = afldb_backup ] && [ "${BASH_REMATCH[8]}" = afldb_prod ] || halt "backup DSN not afldb_backup@afldb_prod" 3
  PGUSER=${BASH_REMATCH[2]} PGHOST=${BASH_REMATCH[5]} PGPORT=${BASH_REMATCH[7]:-5432} PGDATABASE=${BASH_REMATCH[8]} \
    PGPASSWORD=$(printf '%b' "${BASH_REMATCH[4]//\%/\\x}") PGCONNECT_TIMEOUT=10 PGAPPNAME=afldb-i379-s4-sitting \
    PGOPTIONS='-c default_transaction_read_only=on -c statement_timeout=120000 -c lock_timeout=2000' \
    "$PGBIN/psql" -X -q -At -F '|' -v ON_ERROR_STOP=1 "$@"
}
batches() {
  local out
  out=$(ro <<'SQL'
BEGIN READ ONLY;
SET LOCAL TIME ZONE 'Australia/Melbourne';
SELECT 'running_batches', count(*) FROM import_batches WHERE status = 'running';
SELECT 'max_batch', max(id) FROM import_batches;
SELECT 'batch', id, tool, coalesce(target_table, ''), status, started_at, completed_at FROM import_batches ORDER BY id DESC LIMIT 2;
ROLLBACK;
SQL
) || halt "batch query failed" 4
  printf '%s\n' "$out"
  printf '%s\n' "$out" | grep -qx 'running_batches|0' || halt "a running import batch exists" 3
  MAXB=$(printf '%s\n' "$out" | sed -n 's/^max_batch|//p')
}
pins() {
  cd "$R" || halt "no staging dir" 3
  sha256sum -c - <<'EOF' || halt "staged archive or pin mismatch" 3
bc236f287173e788babcd763d5f4fed6e2c5b76e51a3d43b0e22365c5df2f813  c54dc198-tools2.tar
2d09dacd199f2d9cddc506741f93d5cd667af5c99ca6d84e1d2f64794426987c  code2/tools/rebuild/draftguru/repair_brisbane_clubs.py
261e75e89f3551e324b29a7b690568afba11e3b25ac45bb9d1ad6c5c02d5b764  code2/tools/rebuild/draftguru/import_draftguru.py
1d3e38ffe45ee4c648d548f94d837710525843234348c51232a0dbd990269bca  code2/tools/rebuild/draftguru/draftguru-contract.json
EOF
  # the extracted tree must equal the archive (no file added or altered since extraction)
  local tmp; tmp=$(mktemp -d "$R/verify.XXXXXX") && tar -xf c54dc198-tools2.tar -C "$tmp" && diff -r "$tmp" code2 >/dev/null \
    || { rm -rf "$tmp"; halt "code2 differs from the archive" 3; }
  rm -rf "$tmp"; echo "code2 == archive"
}
repair() {  # repair <subcommand args...>: as afldb_import; DSN in the child environment only
  local V rc
  V=$(envval AFLDB_IMPORT_DATABASE_URL)
  [[ "$V" =~ $RE ]] && [ "${BASH_REMATCH[2]}" = afldb_import ] && [ "${BASH_REMATCH[8]}" = afldb_prod ] || halt "import DSN not afldb_import@afldb_prod" 3
  unset BASH_REMATCH
  (cd "$C" && AFLDB_IMPORT_DATABASE_URL="$V" PGAPPNAME=afldb-i379-s4-sitting PGCONNECT_TIMEOUT=10 \
    PGOPTIONS='-c statement_timeout=120000 -c lock_timeout=5000' PYTHONDONTWRITEBYTECODE=1 \
    "$PY" tools/rebuild/draftguru/repair_brisbane_clubs.py "$@")
  rc=$?; unset V; return $rc
}
