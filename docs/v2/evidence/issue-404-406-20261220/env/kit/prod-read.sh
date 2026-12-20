:
{
# W-ENV decision H: the single OB section 3 production read (READ ONLY). Source/replicated from docs/v2/evidence/block-c-package-20261102/c-prod.sh:
# hs_parse_dsn, q and backup_identity only (plus step/stop). One psql call after the identity pin. No credentials are printed.
set -u -o pipefail
export LC_ALL=C
umask 077
step() { echo "== $* $(date -u +%FT%TZ)"; }
stop() { unset PGPASSWORD HS_DSN; echo "STOP: $1"; exit "${2:-1}"; }
CHK=/home/arm/projects/afldb
PGBIN=/usr/lib/postgresql/16/bin
EXPECT_DB=afldb_prod; EXPECT_DSN_HOST=localhost; EXPECT_DSN_PORT=5432
EXPECT_SYSID=7674454702926115004; EXPECT_OID=66668
step "host $(hostname) user $(id -un)"
[ "$(hostname)" = afldb-prod ] && [ "$(id -un)" = arm ] || stop "unexpected host/user" 3

hs_parse_dsn() { # key role ; PG* for this process only, identity checked, value never printed
  local key=$1 role=$2 envf="$CHK/.env" line pwenc
  [ -r "$envf" ] || stop "env file unreadable" 2
  [ "$(grep -c "^$key=" "$envf")" = 1 ] || stop "$key must appear exactly once in .env" 2
  line=$(sed -n "s/^$key=//p" "$envf" | sed 's/^"\(.*\)"$/\1/'); [ -n "$line" ] || stop "$key empty" 2
  local re='^(postgres|postgresql)://([^:@/]+):([^@]*)@([^/:?]+)(:([0-9]+))?/([^?/]+)$'
  [[ "$line" =~ $re ]] || { unset line; stop "$key has an unexpected form (value not printed)" 2; }
  PGUSER=${BASH_REMATCH[2]}; pwenc=${BASH_REMATCH[3]}; PGHOST=${BASH_REMATCH[4]}; PGPORT=${BASH_REMATCH[6]:-5432}; PGDATABASE=${BASH_REMATCH[7]}
  [ -n "$pwenc" ] || stop "$key has no password (value not printed)" 2
  PGPASSWORD=$(printf '%b' "${pwenc//\%/\\x}"); unset pwenc line BASH_REMATCH
  [ "$PGUSER" = "$role" ] && [ "$PGDATABASE" = "$EXPECT_DB" ] && [ "$PGHOST" = "$EXPECT_DSN_HOST" ] && [ "$PGPORT" = "$EXPECT_DSN_PORT" ] \
    || stop "$key is not $role@$EXPECT_DSN_HOST:$EXPECT_DSN_PORT/$EXPECT_DB" 2
  export PGUSER PGHOST PGPORT PGDATABASE PGPASSWORD PGCONNECT_TIMEOUT=10
}
RO='-c default_transaction_read_only=on -c statement_timeout=120000 -c lock_timeout=2000 -c idle_in_transaction_session_timeout=120000'
q() { PGOPTIONS="$RO" PGAPPNAME=afldb-blockc-read "$PGBIN/psql" -X -q -At -F "$(printf '\t')" -P pager=off -v ON_ERROR_STOP=1 "$@"; }
backup_identity() {
  hs_parse_dsn AFLDB_BACKUP_DATABASE_URL afldb_backup
  local ident; ident=$(q -c "SELECT current_database(), (SELECT oid FROM pg_database WHERE datname=current_database()), (SELECT system_identifier::text FROM pg_control_system()), current_setting('transaction_read_only')" < /dev/null) || stop "identity query failed" 5
  [ "$ident" = "$(printf '%s\t%s\t%s\ton' "$EXPECT_DB" "$EXPECT_OID" "$EXPECT_SYSID")" ] || stop "identity differs from the reviewed target: $ident" 5
  echo "identity ok (afldb_prod, OID $EXPECT_OID, read-only session)"
}
step "identity pin"
backup_identity
step "ONE read-only psql call (BEGIN TRANSACTION READ ONLY ... COMMIT)"
PGOPTIONS="$RO" PGAPPNAME=afldb-i404-env-read "$PGBIN/psql" -X -q -A -F "$(printf '\t')" -P pager=off -v ON_ERROR_STOP=1 -f - <<'SQL' 2>&1 | grep -viE 'postgres(ql)?://|password'
BEGIN TRANSACTION READ ONLY;
SELECT 'transaction_read_only' AS k, current_setting('transaction_read_only') AS v;
SELECT 'coach' AS k, c.id, c.display_name, c.afltables_coach_path, c.source_games_coached
  FROM coaches c
 WHERE c.afltables_coach_path IN ('coaches/Josh_Carr.html', 'coaches/Josh_Fraser.html')
 ORDER BY c.afltables_coach_path;
SELECT 'mc2026_by_club_finals' AS k, c.afltables_coach_path, cl.short_name AS club, m.is_final, count(*)::int AS match_coaches_rows
  FROM match_coaches mc
  JOIN coaches c ON c.id = mc.coach_id
  JOIN matches m ON m.id = mc.match_id
  JOIN clubs cl ON cl.id = mc.club_id
 WHERE c.afltables_coach_path IN ('coaches/Josh_Carr.html', 'coaches/Josh_Fraser.html')
   AND m.season = 2026
 GROUP BY c.afltables_coach_path, cl.short_name, m.is_final
 ORDER BY c.afltables_coach_path, cl.short_name, m.is_final;
SELECT 'rounds2026' AS k, c.afltables_coach_path, m.round_code, m.round_number, m.is_final
  FROM match_coaches mc
  JOIN coaches c ON c.id = mc.coach_id
  JOIN matches m ON m.id = mc.match_id
 WHERE c.afltables_coach_path IN ('coaches/Josh_Carr.html', 'coaches/Josh_Fraser.html')
   AND m.season = 2026
 ORDER BY c.afltables_coach_path, m.is_final, m.round_number NULLS LAST, m.round_code;
COMMIT;
SQL
step "done"
unset PGPASSWORD PGUSER PGHOST PGPORT PGDATABASE
exit 0
}
