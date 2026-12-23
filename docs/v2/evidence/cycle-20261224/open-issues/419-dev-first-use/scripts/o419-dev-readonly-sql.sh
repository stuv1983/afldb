#!/usr/bin/env bash
# Read-only: the Gary Stevens DraftGuru link rows on afldb_dev (backup role, READ ONLY) and on stream O's copy.
set -u -o pipefail
SQL=$1
( cd /home/arm/projects/afldb || exit 2; set -a && . ./.env && set +a
  re='^(postgres(ql)?://)([^:/@]+):([^@]*)@(.*)$'; d=$AFLDB_BACKUP_DATABASE_URL
  [[ $d =~ $re ]] || exit 1
  printf -v PGPASSWORD '%b' "${BASH_REMATCH[4]//\%/\\x}"; export PGPASSWORD; unset d
  export PGOPTIONS='-c default_transaction_read_only=on'
  echo "== afldb_dev"; psql -X -q -v ON_ERROR_STOP=1 -d "${BASH_REMATCH[1]}${BASH_REMATCH[3]}@${BASH_REMATCH[5]}" -At -F ' | ' -f "$SQL" )
