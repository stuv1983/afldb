#!/usr/bin/env bash
# Stream C: Linux validation of the RC review fixes (Node 22, heavy.sh). ISSUE-417: focused suites, typecheck,
# lint gate. ISSUE-418: fitzroy-acquisition vitest and the contract, with the witness bytes staged and not staged.
set -uo pipefail
export PATH=$HOME/.nvm/versions/node/v22.23.2/bin:$PATH
unset NODE_OPTIONS NODE_PATH
C=/mnt/ssd/afldb-overnight-20261222/C
H=/mnt/ssd/afldb-overnight-20261222/heavy.sh
L=$C/review-logs; mkdir -p "$L"
echo "host=$(hostname) node=$(node --version) $(date -Is)"

# ---- 417 ----
cd $C/417/src
git fetch -q origin claude/on-417 && git merge -q --ff-only origin/claude/on-417
echo "417 rev=$(git rev-parse HEAD)"
$H C:417r-focused -- node node_modules/vitest/vitest.mjs run tests/admin-settings-actions.test.ts tests/auth.test.ts tests/site-design.test.ts > "$L/417-focused.txt" 2>&1
echo "417 focused exit=$?"; grep -E "Test Files|Tests " "$L/417-focused.txt"
$H C:417r-typecheck -- npm run typecheck > "$L/417-typecheck.txt" 2>&1; echo "417 typecheck exit=$?"; tail -2 "$L/417-typecheck.txt"
$H C:417r-lint -- npm run lint:gate > "$L/417-lint-gate.txt" 2>&1; echo "417 lint:gate exit=$?"; tail -2 "$L/417-lint-gate.txt"
git status --porcelain

# ---- 418 ----
cd $C/418/src
git fetch -q origin claude/on-418 && git merge -q --ff-only origin/claude/on-418
echo "418 rev=$(git rev-parse HEAD)"
W=data/sources/afltables/fitzroy_core/c2-2026-final-ladder-v1
PARK=$C/418/parked-witness
[ -d "$W" ] || { echo "witness bytes missing at start"; exit 2; }
.venv/bin/python tests/python/ladder_identity_contract.py > "$L/418-contract-with-bytes.txt" 2>&1
echo "418 contract with bytes exit=$? PASS=$(grep -c '^  PASS' "$L/418-contract-with-bytes.txt") FAIL=$(grep -c '^  FAIL' "$L/418-contract-with-bytes.txt") SKIP=$(grep -c '^  SKIP' "$L/418-contract-with-bytes.txt")"
$H C:418r-vitest-bytes -- node node_modules/vitest/vitest.mjs run tests/fitzroy-acquisition.test.ts > "$L/418-vitest-with-bytes.txt" 2>&1
echo "418 vitest with bytes exit=$?"; grep -E "Test Files|Tests |↓|skipped" "$L/418-vitest-with-bytes.txt" | head -5
# Park MY copy of the bytes (created by this stream), run without them, restore.
mv "$W" "$PARK"
.venv/bin/python tests/python/ladder_identity_contract.py > "$L/418-contract-without-bytes.txt" 2>&1
echo "418 contract without bytes exit=$? PASS=$(grep -c '^  PASS' "$L/418-contract-without-bytes.txt") FAIL=$(grep -c '^  FAIL' "$L/418-contract-without-bytes.txt") SKIP=$(grep -c '^  SKIP' "$L/418-contract-without-bytes.txt")"
$H C:418r-vitest-nobytes -- node node_modules/vitest/vitest.mjs run tests/fitzroy-acquisition.test.ts > "$L/418-vitest-without-bytes.txt" 2>&1
echo "418 vitest without bytes exit=$?"; grep -E "Test Files|Tests " "$L/418-vitest-without-bytes.txt"
node node_modules/vitest/vitest.mjs run tests/fitzroy-acquisition.test.ts -t "ladder label contract" --reporter=verbose > "$L/418-vitest-without-bytes-verbose.txt" 2>&1
grep -E "ladder label contract|↓|skipped|✓" "$L/418-vitest-without-bytes-verbose.txt" | grep -i "ladder\|section\|bytes-free" | head -4
mv "$PARK" "$W"
[ -d "$W" ] && echo "bytes restored: $(ls "$W" | wc -l) entries"
node node_modules/vitest/vitest.mjs run tests/fitzroy-acquisition.test.ts -t "ladder label contract" --reporter=verbose > "$L/418-vitest-with-bytes-verbose.txt" 2>&1
grep -E "✓|↓" "$L/418-vitest-with-bytes-verbose.txt" | grep -i "section\|bytes-free" | head -4
git status --porcelain
echo REVIEW-FIXES-DONE
