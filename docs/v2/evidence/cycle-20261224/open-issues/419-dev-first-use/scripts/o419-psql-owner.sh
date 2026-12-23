#!/usr/bin/env bash
# Inside `isolated-pg.ts run <copy> --` only: psql as the copy's owner DSN ($AFLDB_TEST_DATABASE_URL). The DSN is split
# without echoing; the password is given to psql through PGPASSWORD (environment), never on argv. Session read-write
# (the private copy); the caller's SQL decides what it does.
set -u
[ "${AFLDB_V2_ISOLATED_PG:-}" = 1 ] || { echo "refused: isolated launcher required" >&2; exit 2; }
re='^postgres(ql)?://([^:/@]+):([^@]*)@([^:/]+):([0-9]+)/([^?]+)'
[[ ${AFLDB_TEST_DATABASE_URL:-} =~ $re ]] || { echo "bad DSN shape" >&2; exit 1; }
dec() { local s=${1//+/ }; printf '%b' "${s//%/\\x}"; }
export PGUSER=$(dec "${BASH_REMATCH[2]}") PGPASSWORD=$(dec "${BASH_REMATCH[3]}") PGHOST=${BASH_REMATCH[4]} PGPORT=${BASH_REMATCH[5]}
export PGDATABASE=$(dec "${BASH_REMATCH[6]}")
[[ $PGHOST == 127.0.0.1 && $PGDATABASE =~ ^afldb_v2_[a-z0-9_]+_test$ ]] || { echo "refused: not an isolated copy" >&2; exit 2; }
exec "$AFLDB_V2_PG_BIN/psql" -X -q -v ON_ERROR_STOP=1 "$@"
