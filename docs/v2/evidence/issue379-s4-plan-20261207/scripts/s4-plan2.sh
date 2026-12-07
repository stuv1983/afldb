set -u -o pipefail
export LC_ALL=C
umask 077
R=/home/arm/ops/i379-s4-plan-20261207
ENV_FILE=/home/arm/projects/afldb/.env
PY=/home/arm/projects/afldb/.venv/bin/python
PGBIN=/usr/lib/postgresql/16/bin
TAR_SHA=bc236f287173e788babcd763d5f4fed6e2c5b76e51a3d43b0e22365c5df2f813
say() { echo "== $* $(date -u +%FT%TZ) local=$(TZ=Australia/Melbourne date '+%F %T')"; }
halt() { unset PGPASSWORD AFLDB_IMPORT_DATABASE_URL V; echo "S4-PLAN STOP: $1"; exit "${2:-30}"; }
[ "$(hostname)" = afldb-prod ] || halt "host is $(hostname)" 3
envval() { sed -n "s/^$1=//p" "$ENV_FILE" | tail -1 | sed 's/^"\(.*\)"$/\1/'; }
RE='^([a-z]+)://([^:@/]+)(:([^@]*))?@([^/:?]+)(:([0-9]+))?/([^?]+).*$'
ro_sql() {  # read-only probe as afldb_backup
  local v; v=$(envval AFLDB_BACKUP_DATABASE_URL); [[ "$v" =~ $RE ]] || halt "backup DSN unparsable" 3
  [ "${BASH_REMATCH[2]}" = afldb_backup ] && [ "${BASH_REMATCH[8]}" = afldb_prod ] || halt "backup DSN not afldb_backup@afldb_prod" 3
  PGUSER=${BASH_REMATCH[2]} PGHOST=${BASH_REMATCH[5]} PGPORT=${BASH_REMATCH[7]:-5432} PGDATABASE=${BASH_REMATCH[8]} \
    PGPASSWORD=$(printf '%b' "${BASH_REMATCH[4]//\%/\\x}") PGCONNECT_TIMEOUT=10 PGAPPNAME=afldb-i379-s4-plan \
    PGOPTIONS='-c default_transaction_read_only=on -c statement_timeout=30000 -c lock_timeout=2000' \
    "$PGBIN/psql" -X -q -At -F '|' -v ON_ERROR_STOP=1 <<'SQL'
BEGIN READ ONLY;
SELECT 'max_batch', max(id) FROM import_batches;
SELECT 'running_batches', count(*) FROM import_batches WHERE status = 'running';
SELECT 'last_batch', id, tool, status, completed_at FROM import_batches ORDER BY id DESC LIMIT 1;
SELECT 'brisbane_rows', count(*), count(club_id) FROM draft_picks WHERE club_name_raw = 'Brisbane';
SELECT 'protected', id, draft_year, draft_kind, coalesce(club_id::text, 'NULL') FROM draft_picks WHERE id IN (6823, 6824, 6826) ORDER BY id;
SELECT 'picks_total', count(*) FROM draft_picks;
ROLLBACK;
SQL
}
say "S4 read-only plan: start"
cd "$R" || halt "no staging dir" 3
[ "$(sha256sum c54dc198-tools2.tar | cut -d' ' -f1)" = "$TAR_SHA" ] || halt "tar hash" 3
mkdir -m 0700 code2 && tar -xf c54dc198-tools2.tar -C code2 || halt "extract" 3
check() { [ "$(sha256sum "code2/$1" | cut -d' ' -f1)" = "$2" ] && echo "pin OK $1" || halt "pin $1" 3; }
check tools/rebuild/draftguru/repair_brisbane_clubs.py 2d09dacd199f2d9cddc506741f93d5cd667af5c99ca6d84e1d2f64794426987c
check tools/rebuild/draftguru/import_draftguru.py 261e75e89f3551e324b29a7b690568afba11e3b25ac45bb9d1ad6c5c02d5b764
check tools/rebuild/draftguru/draftguru-contract.json 1d3e38ffe45ee4c648d548f94d837710525843234348c51232a0dbd990269bca
"$PY" -c 'import sys, psycopg; print("python", sys.version.split()[0], "psycopg", psycopg.__version__)' || halt "python" 3
say "probe before"
ro_sql || halt "probe before failed" 4
V=$(envval AFLDB_IMPORT_DATABASE_URL)
[[ "$V" =~ $RE ]] && [ "${BASH_REMATCH[2]}" = afldb_import ] && [ "${BASH_REMATCH[8]}" = afldb_prod ] || halt "import DSN not afldb_import@afldb_prod" 3
unset BASH_REMATCH
say "plan (read-only)"
(cd code2 && AFLDB_IMPORT_DATABASE_URL="$V" PGAPPNAME=afldb-i379-s4-plan PGCONNECT_TIMEOUT=10 \
  PGOPTIONS='-c default_transaction_read_only=on -c statement_timeout=60000 -c lock_timeout=2000' \
  PYTHONDONTWRITEBYTECODE=1 "$PY" tools/rebuild/draftguru/repair_brisbane_clubs.py plan \
  --expect-database afldb_prod --out "$R/plan-20261207.json")
rc=$?
unset V
echo "plan rc=$rc"
[ -f "$R/plan-20261207.json" ] && sha256sum "$R/plan-20261207.json"
say "probe after"
ro_sql || halt "probe after failed" 4
say "S4 read-only plan: done"
