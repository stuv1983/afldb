#!/usr/bin/env bash
# W-VAL item 2: typecheck, lint gate, full unit vitest (no integration, no DB env, no .env)
set -uo pipefail
export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH"
export NEXT_TELEMETRY_DISABLED=1
W=/mnt/ssd/afldb-i404-val-20261220T1855
cd "$W/repo"; mkdir -p "$W/res/gates"
test ! -e .env || { echo "REFUSE: .env present"; exit 4; }
echo "HEAD $(git rev-parse HEAD)"
echo "== typecheck start $(date -u +%T)"
flock /mnt/ssd/afldb-claude-heavy.lock npm run typecheck > "$W/res/gates/typecheck.txt" 2>&1; echo "typecheck rc=$?"; tail -5 "$W/res/gates/typecheck.txt"
echo "== lint:gate start $(date -u +%T)"
flock /mnt/ssd/afldb-claude-heavy.lock npm run lint:gate > "$W/res/gates/lint-gate.txt" 2>&1; echo "lint:gate rc=$?"; tail -4 "$W/res/gates/lint-gate.txt"
echo "== unit vitest start $(date -u +%T)"
flock /mnt/ssd/afldb-claude-heavy.lock env -u AFLDB_TEST_DATABASE_URL -u DATABASE_URL npx vitest run --exclude 'tests/integration/**' --exclude 'node_modules/**' --reporter=default --reporter=json --outputFile.json="$W/res/gates/vitest-unit.json" > "$W/res/gates/vitest-unit.txt" 2>&1
echo "vitest unit rc=$? end $(date -u +%T)"
grep -E "Test Files|Tests |Duration" "$W/res/gates/vitest-unit.txt" | tail -4
echo GATES-DONE
