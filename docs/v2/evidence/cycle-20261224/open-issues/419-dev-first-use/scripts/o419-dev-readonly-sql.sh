#!/usr/bin/env bash
# Stream O (cycle 24 Dec 2026), ISSUE-419 DEV first use: run ONE read-only SQL file against the shared DEV database
# afldb_dev as afldb_backup. The session is read-only server-side (PGOPTIONS default_transaction_read_only=on) and every
# file used with it is SELECT-only inside BEGIN READ ONLY ... ROLLBACK. The DSN is read from the DEV checkout's .env inside
# a subshell; the password reaches psql only through PGPASSWORD (environment), never argv, and is never printed.
#   o419-dev-readonly-sql.sh <file.sql> [psql output options]      default options: -At -F ' | '
# <file.sql> may be relative to the CALLER's directory: it is resolved to an absolute path before the cd into the checkout.
# Refuses unless the session reports current_database() = afldb_dev and transaction_read_only = on.
set -u -o pipefail
[ $# -ge 1 ] || { echo "usage: $0 <file.sql> [psql options]" >&2; exit 2; }
SQL=$(readlink -f -- "$1") && [ -f "$SQL" ] || { echo "no such SQL file: $1" >&2; exit 2; }
shift
if [ $# -eq 0 ]; then set -- -At -F ' | '; fi
DEV=${AFLDB_DEV_CHECKOUT:-/home/arm/projects/afldb}
cd "$DEV" || exit 2
( unset AFLDB_BACKUP_DATABASE_URL; set -a && . ./.env && set +a
  re='^(postgres(ql)?://)([^:/@]+):([^@]*)@(.*)$'; d=${AFLDB_BACKUP_DATABASE_URL:-}
  [[ $d =~ $re ]] || { echo "AFLDB_BACKUP_DATABASE_URL missing or not a postgres DSN" >&2; exit 1; }
  printf -v PGPASSWORD '%b' "${BASH_REMATCH[4]//\%/\\x}"; export PGPASSWORD; unset d
  export PGOPTIONS='-c default_transaction_read_only=on'
  U="${BASH_REMATCH[1]}${BASH_REMATCH[3]}@${BASH_REMATCH[5]}"
  id=$(psql -X -q -v ON_ERROR_STOP=1 -d "$U" -At -c "SELECT current_database() || ' ' || current_setting('transaction_read_only')") || exit 1
  [ "$id" = "afldb_dev on" ] || { echo "REFUSED: session is '$id', expected 'afldb_dev on'" >&2; exit 1; }
  echo "== afldb_dev (read-only session), $(date -u +%FT%TZ), $(basename "$SQL")"
  psql -X -q -v ON_ERROR_STOP=1 -d "$U" "$@" -f "$SQL" )
