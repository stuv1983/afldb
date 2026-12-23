#!/usr/bin/env bash
# Stream R (c23b): run the read-only characterisation on afldb_dev AS afldb_app (the DEV app login in .env).
# The DSN never enters argv: it is parsed from the environment into PG* variables. Output: aggregates only.
set -euo pipefail
ENVF=/home/arm/projects/afldb/.env
[ "$(grep -c '^DATABASE_URL=' "$ENVF")" = 1 ] || { echo "STOP: not exactly one DATABASE_URL line"; exit 1; }
PSQL=$(command -v psql || echo /usr/lib/postgresql/16/bin/psql)
(
  R_DSN=$(sed -n 's/^DATABASE_URL=//p' "$ENVF" | sed 's/^"//; s/"$//')
  export R_DSN
  eval "$(python3 -I -c '
import os, shlex, urllib.parse as u
p = u.urlsplit(os.environ["R_DSN"])
q = dict(u.parse_qsl(p.query))
out = {"PGHOST": p.hostname or "localhost", "PGPORT": str(p.port or 5432), "PGUSER": u.unquote(p.username or ""),
       "PGPASSWORD": u.unquote(p.password or ""), "PGDATABASE": p.path.lstrip("/")}
if "sslmode" in q: out["PGSSLMODE"] = q["sslmode"]
for k, v in out.items(): print(f"export {k}={shlex.quote(v)}")
')"
  unset R_DSN
  [ "$PGDATABASE" = afldb_dev ] || { echo "STOP: database is not afldb_dev"; exit 1; }
  [ "$PGUSER" = afldb_app ] || { echo "STOP: login is not afldb_app"; exit 1; }
  export PGOPTIONS='-c default_transaction_read_only=on -c statement_timeout=60000'
  export PGAPPNAME=c23b-R-readonly-characterise
  "$PSQL" -X -At -v ON_ERROR_STOP=1 -f "${1:-/mnt/ssd/afldb-cycle-20261223b/R/r-dev-characterise.sql}"
)
