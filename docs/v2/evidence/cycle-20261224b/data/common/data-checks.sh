#!/usr/bin/env bash
# Stream data (c24b): checks of one pushed head in a clean checkout: typecheck, lint gate, then a production build (against the private stand-in).
#   data-checks.sh <full sha>
set -u -o pipefail; W=/mnt/ssd/afldb-cycle-20261224b/data; export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH" NEXT_TELEMETRY_DISABLED=1; unset NODE_OPTIONS NODE_PATH
cd $W/co && git fetch -q origin claude/c24b-data && git checkout -q --detach "$1" && [ "$(git rev-parse HEAD)" = "$1" ] && [ -z "$(git status --porcelain)" ] || { echo "checkout not clean at $1"; exit 3; }
echo "== $(date -u +%FT%TZ) head $1 node $(node -v)"; export PATH="$W/co/.venv/bin:$PATH" AFLDB_PYTHON=$W/co/.venv/bin/python
r() { local n=$1; shift; "$@" > $W/logs/chk-$n.txt 2>&1; echo "$n rc=$?"; }
r typecheck npm run -s typecheck; r lint-gate npm run -s lint:gate; tail -2 $W/logs/chk-lint-gate.txt
# the DB-free suite is data-unit.sh (this script's first run called vitest without the integration exclude and without staged snapshots)
( set -a; . $W/standin-dev.env; set +a; unset AFLDB_BACKUP_DATABASE_URL AFLDB_OWNER_DATABASE_URL; AFLDB_SESSION_SECRET=$(head -c 48 /dev/urandom | base64 | tr -d '\n=+/'); export AFLDB_SESSION_SECRET AFLDB_ENV=production AFLDB_BUILD_TYPECHECK=off-host AFLDB_BUILD_WORKERS=1 NODE_OPTIONS=--max-old-space-size=3072
  npm run build > $W/logs/chk-build.txt 2>&1; echo "build rc=$? BUILD_ID $(cat .next/BUILD_ID)" )
git status --porcelain | head -3; echo "CHECKS-DONE $(date -u +%FT%TZ)"
