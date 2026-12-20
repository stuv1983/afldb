#!/usr/bin/env bash
# W-VAL item 2b: integration suites against the disposable *_test database (repaired state). usage: bash s6-integ.sh <label> <repo-dir> <db> <suite...>
set -uo pipefail
export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH"
W=/mnt/ssd/afldb-i404-val-20261220T1855
LABEL="${1:?}"; REPO="${2:?}"; DBN="${3:?}"; shift 3
case "$DBN" in *_test) ;; *) echo "REFUSE db $DBN"; exit 4;; esac
PW="$(cat "$W/pgpass.txt")"
cd "$REPO"; test ! -e .env || { echo "REFUSE .env present in $REPO"; exit 4; }
mkdir -p "$W/res/integ-$LABEL"
export AFLDB_TEST_DATABASE_URL="postgresql://afldb_owner:$PW@127.0.0.1:55441/$DBN"
export AFLDB_TEST_IMPORT_DATABASE_URL="postgresql://afldb_import:$PW@127.0.0.1:55441/$DBN"
export AFLDB_TEST_AUTH_DATABASE_URL="postgresql://afldb_auth:$PW@127.0.0.1:55441/$DBN"
export AFLDB_PYTHON=/home/arm/projects/afldb/.venv/bin/python
export AFLDB_SKIP_DOTENV=1 NEXT_TELEMETRY_DISABLED=1
unset DATABASE_URL AFLDB_IMPORT_DATABASE_URL AFLDB_OWNER_DATABASE_URL AFLDB_AUTH_DATABASE_URL
for s in "$@"; do
  n="$(basename "$s" .test.ts)"
  echo "== $s start $(date -u +%T)"
  flock /mnt/ssd/afldb-claude-heavy.lock npx vitest run "$s" --reporter=default --reporter=json --outputFile.json="$W/res/integ-$LABEL/$n.json" > "$W/res/integ-$LABEL/$n.txt" 2>&1
  echo "rc=$? $(sed 's/\x1b\[[0-9;]*m//g' "$W/res/integ-$LABEL/$n.txt" | grep -E "^ +(Test Files|Tests) " | tr -s ' ' | tr '\n' ';')"
done
echo INTEG-DONE
