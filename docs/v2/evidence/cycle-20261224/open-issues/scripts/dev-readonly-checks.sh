#!/usr/bin/env bash
# Stream O (cycle 24 Dec 2026): READ-ONLY checks on the shared DEV database afldb_dev (owner authorisation: read-only DEV
# database investigation). Every statement is a SELECT in a READ ONLY transaction that is rolled back, and the session is
# read-only server-side (PGOPTIONS). The DSN is read from the DEV checkout's .env inside a subshell and split without
# echoing; the password reaches psql only through PGPASSWORD (environment), never argv. Prints counts and dates only
# (no authentication, beta, admin, session or email-bearing table is read).
# Usage: dev-readonly-checks.sh <path to issue419_discrepancy_prechecks.sql>
set -u -o pipefail
PRE=${1:?pre-check sql}
cd /home/arm/projects/afldb || exit 2
( set -a && . ./.env && set +a
  re='^(postgres(ql)?://)([^:/@]+):([^@]*)@(.*)$'; d=$AFLDB_BACKUP_DATABASE_URL
  [[ $d =~ $re ]] || { echo "bad DSN shape" >&2; exit 1; }
  printf -v PGPASSWORD '%b' "${BASH_REMATCH[4]//\%/\\x}"; export PGPASSWORD; unset d
  export PGOPTIONS='-c default_transaction_read_only=on'
  U="${BASH_REMATCH[1]}${BASH_REMATCH[3]}@${BASH_REMATCH[5]}"
  echo "== A. identity and ledger"
  psql -X -q -v ON_ERROR_STOP=1 -d "$U" -At -F ' | ' <<'SQL'
BEGIN READ ONLY;
SELECT 'database=' || current_database(), 'read_only=' || current_setting('transaction_read_only'),
       'latest_migration=' || (SELECT max(name) FROM afldb_meta.schema_migrations),
       'migrations=' || (SELECT count(*) FROM afldb_meta.schema_migrations);
ROLLBACK;
SQL
  echo "== B. ISSUE-332: 2027 season row and fixtures"
  psql -X -q -v ON_ERROR_STOP=1 -d "$U" -At -F ' | ' <<'SQL'
BEGIN READ ONLY;
SELECT 'seasons_2027_rows=' || count(*) FROM seasons WHERE year = 2027;
SELECT 'fixtures_2027=' || count(*), 'first_date=' || coalesce(min(match_date)::text, '-'),
       'last_date=' || coalesce(max(match_date)::text, '-'),
       'round_codes=' || coalesce(string_agg(DISTINCT round_code, ',' ORDER BY round_code), '-')
  FROM fixtures WHERE season = 2027;
SELECT 'earliest_2027_fixture round=' || round_code || ' type=' || round_type || ' date=' || coalesce(match_date::text, '-')
       || ' status=' || status
  FROM fixtures WHERE season = 2027 ORDER BY match_date NULLS LAST, id LIMIT 3;
SELECT 'matches_2027=' || count(*) FROM matches m WHERE m.season = 2027;
ROLLBACK;
SQL
  echo "== C. ISSUE-419/421: discrepancy rows, adjudication ledger and the unledgered (residual-loss) count"
  psql -X -q -v ON_ERROR_STOP=1 -d "$U" -At -F ' | ' <<'SQL'
BEGIN READ ONLY;
SELECT 'data_issues ' || issue_type || ' open=' || count(*) FILTER (WHERE resolved_at IS NULL)
       || ' resolved=' || count(*) FILTER (WHERE resolved_at IS NOT NULL)
  FROM data_issues WHERE issue_type IN ('unlinked_player_with_games', 'dob_conflict', 'dob_internal_conflict')
 GROUP BY issue_type ORDER BY issue_type;
SELECT 'ledger ' || issue_type || ' ' || decision || '=' || count(*) FROM data_issue_adjudications GROUP BY issue_type, decision ORDER BY issue_type, decision;
SELECT 'ledger_rows_total=' || count(*) FROM data_issue_adjudications;
SELECT 'unledgered_resolutions=' || count(*)
  FROM data_issues d
 WHERE d.resolved_at IS NOT NULL
   AND d.issue_type IN ('unlinked_player_with_games', 'dob_conflict')
   AND NOT coalesce(d.details ? 'reopened', false)
   AND (d.details -> 'acceptance' ->> 'adjudication_id') IS NULL
   AND (d.issue_type = 'dob_conflict'
        OR (d.resolution IS NOT NULL AND btrim(d.resolution) <> ''
            AND NOT starts_with(d.resolution, 'linked to player ')
            AND d.resolution NOT IN ('no longer reported as having played a senior game',
                                     'no longer carried by the DraftGuru source',
                                     'superseded by keyed tracking (AFLDB-ISSUE-416)')));
SELECT 'draftguru batches=' || count(*) || ' latest_id=' || coalesce(max(b.id)::text, '-')
       || ' latest_status=' || coalesce((SELECT status::text FROM import_batches x JOIN sources s2 ON s2.id = x.source_id
                                          WHERE s2.key = 'draftguru' ORDER BY x.id DESC LIMIT 1), '-')
  FROM import_batches b JOIN sources s ON s.id = b.source_id WHERE s.key = 'draftguru';
ROLLBACK;
SQL
  echo "== D. ISSUE-419 owner pre-check script (tools/rebuild/draftguru/issue419_discrepancy_prechecks.sql), unchanged"
  psql -X -q -v ON_ERROR_STOP=1 -d "$U" -F ' | ' -A -f "$PRE" | grep -v '^BEGIN$\|^ROLLBACK$'
  echo "psql rc=${PIPESTATUS[0]}"
  echo "== E. ISSUE-409: 2026 coach assignments"
  psql -X -q -v ON_ERROR_STOP=1 -d "$U" -At -F ' | ' <<'SQL'
BEGIN READ ONLY;
SELECT 'match_coaches_2026=' || count(*) FROM match_coaches mc JOIN matches m ON m.id = mc.match_id
  WHERE m.season = 2026;
SELECT 'matches_2026=' || count(*) FROM matches m WHERE m.season = 2026;
ROLLBACK;
SQL
  echo "== F. ISSUE-405: stored design setting"
  psql -X -q -v ON_ERROR_STOP=1 -d "$U" -At <<'SQL'
BEGIN READ ONLY;
SELECT 'site.frontend_design=' || coalesce((SELECT value::text FROM site_settings WHERE key = 'site.frontend_design'), '(no row)');
ROLLBACK;
SQL
)
