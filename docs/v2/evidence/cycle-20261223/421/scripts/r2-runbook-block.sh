# The subshell reads .env, splits the DSN without echoing it, and gives psql the password through
# PGPASSWORD (environment only) and a password-free DSN: the password never reaches psql's argv.
( set -a && . ./.env && set +a
  re='^(postgres(ql)?://)([^:/@]+):([^@]*)@(.*)$'; d=$AFLDB_BACKUP_DATABASE_URL
  [[ $d =~ $re ]] || { echo "bad DSN shape" >&2; exit 1; }
  printf -v PGPASSWORD '%b' "${BASH_REMATCH[4]//\%/\\x}"; export PGPASSWORD; unset d
  PGOPTIONS='-c default_transaction_read_only=on' \
    psql -X -v ON_ERROR_STOP=1 -d "${BASH_REMATCH[1]}${BASH_REMATCH[3]}@${BASH_REMATCH[5]}" <<'SQL'
BEGIN READ ONLY;
  SELECT d.issue_type, d.id, coalesce(d.issue_key, d.entity_type || ' ' || d.entity_id::text) AS subject,
         left(coalesce(d.resolution, ''), 60) AS resolution_start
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
                                       'superseded by keyed tracking (AFLDB-ISSUE-416)')))
   ORDER BY d.issue_type, d.id;
ROLLBACK;
SQL
)
