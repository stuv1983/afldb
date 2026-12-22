#!/usr/bin/env bash
# Stream C, ISSUE-418: the bare-checkout path (witness bytes absent) of the contract and the vitest case.
set -uo pipefail
export PATH=$HOME/.nvm/versions/node/v22.23.2/bin:$PATH
unset NODE_OPTIONS NODE_PATH AFLDB_TEST_DATABASE_URL
W=/mnt/ssd/afldb-overnight-20261222/C/418
D=$W/src/data/sources/afltables/fitzroy_core
cd "$W/src"
mv "$D/c2-2026-final-ladder-v1" "$W/held-c2-2026-final-ladder-v1"
.venv/bin/python tests/python/ladder_identity_contract.py > "$W/logs/fixed-without-bytes.txt" 2>&1; echo "contract (bytes absent) exit=$?"
echo "PASS=$(grep -c '  PASS  ' $W/logs/fixed-without-bytes.txt) FAIL=$(grep -c '  FAIL  ' $W/logs/fixed-without-bytes.txt) SKIP=$(grep -c '  SKIP  ' $W/logs/fixed-without-bytes.txt)"
node node_modules/vitest/vitest.mjs run tests/fitzroy-acquisition.test.ts > "$W/logs/vitest-fitzroy-acquisition-without-bytes.txt" 2>&1; echo "vitest (bytes absent) exit=$?"
grep -E "Test Files|Tests " "$W/logs/vitest-fitzroy-acquisition-without-bytes.txt"
mv "$W/held-c2-2026-final-ladder-v1" "$D/c2-2026-final-ladder-v1"
.venv/bin/python tools/rebuild/fitzroy/validate_ladder_witness.py --label c2-2026-final-ladder-v1 | tail -1
