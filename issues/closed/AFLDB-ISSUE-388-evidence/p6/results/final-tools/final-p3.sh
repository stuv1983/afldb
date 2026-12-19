#!/usr/bin/env bash
# ISSUE-388 P6 final checks, phase 3 (19 Dec 2026): G focused gate tests, H full unit suite in two checkouts. Usage: bash final-p3.sh <stamp> g|h
# tests/setup.ts reads <repo>/.env and the .env here holds AFLDB_TEST_DATABASE_URL (afldb_test): an unset or emptied variable would be refilled from the file.
# So the process environment carries an UNREACHABLE _test DSN (closed loopback port 1, no credential): setup keeps it (it only fills falsy variables), the DSN policy
# redirects DATABASE_URL to it and removes every other non-_test DSN variable, so no test can reach any database. Integration files fail the same way in both runs.
set -uo pipefail
export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH"
K=/mnt/ssd/afldb-i388-p6-kit; S="$1"; WHAT="$2"
C=/mnt/ssd/afldb-i388-p6-cand-$S; O=$C/p6/out; DEVCO=/mnt/ssd/afldb-i388-p6-dev-20261218T2005Z/co
export AFLDB_TEST_DATABASE_URL="postgres://fault@127.0.0.1:1/afldb_unreachable_test"
unset PGHOST PGPORT PGUSER PGPASSWORD PGDATABASE DATABASE_URL
log() { echo "$(date -u +%FT%TZ) $*" >> "$O/final-times.txt"; }
if [ "$WHAT" = g ]; then
  cd "$C/repo"
  log "G vitest start"
  npx vitest run tests/deploy-release.test.ts tests/site-design.test.ts tests/site-settings.test.ts tests/admin-settings-actions.test.ts > "$O/final-vitest-focused.txt" 2>&1; log "G vitest rc=$?"
  bash tests/sync-dev-remote.test.sh > "$O/final-sync-dev-remote.txt" 2>&1; log "G sync-dev-remote rc=$?"
else
  for w in cand dev; do
    if [ "$w" = cand ]; then R="$C/repo"; else R="$DEVCO"; fi
    cd "$R"; log "H $w start $(git rev-parse --short HEAD)"
    timeout 3300 npx vitest run --reporter=default --reporter=json --outputFile.json="$O/final-vitest-full-$w.json" > "$O/final-vitest-full-$w.txt" 2>&1; log "H $w rc=$?"
  done
fi
log "P3-$WHAT-DONE"
