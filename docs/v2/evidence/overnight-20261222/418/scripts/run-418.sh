#!/usr/bin/env bash
# Stream C, ISSUE-418: evidence, baseline reproduction (origin/main 4c39faa9) and the fixed contract, bytes present.
set -uo pipefail
export PATH=$HOME/.nvm/versions/node/v22.23.2/bin:$PATH
unset NODE_OPTIONS NODE_PATH AFLDB_TEST_DATABASE_URL
W=/mnt/ssd/afldb-overnight-20261222/C/418
L=$W/logs
PRED=/mnt/ssd/afldb-close-20261108T061620Z/data/sources/afltables/fitzroy_core/ladder-20260828
cd "$W/src"
PY=$W/src/.venv/bin/python
echo "host=$(hostname) node=$(node --version) python=$($PY -V 2>&1) rev=$(git rev-parse HEAD)"
$PY $W/../scripts/evidence418.py "$PRED" > "$L/evidence418.txt" 2>&1; echo "evidence exit=$?"

# Baseline: the contract as on origin/main 4c39faa9, in a plain extract (no git metadata), same staged bytes.
rm -rf "$W/base"; mkdir -p "$W/base"
git archive 4c39faa9 tests/python tools/migration tools/rebuild/fitzroy data/reference docs/rebuild-manifests/afltables_fitzroy_core | tar -x -C "$W/base"
mkdir -p "$W/base/data/sources/afltables/fitzroy_core"
cp -a data/sources/afltables/fitzroy_core/c2-2026-final-ladder-v1 "$W/base/data/sources/afltables/fitzroy_core/"
(cd "$W/base" && $PY tests/python/ladder_identity_contract.py > "$L/baseline-4c39faa9-with-bytes.txt" 2>&1; echo "baseline (4c39faa9, bytes present) exit=$?")
grep -E "FAIL|SKIP|^FAILED|All checks" "$L/baseline-4c39faa9-with-bytes.txt"

# Fixed contract, bytes present and (in a copy) absent.
$PY tests/python/ladder_identity_contract.py > "$L/fixed-with-bytes.txt" 2>&1; echo "fixed (bytes present) exit=$?"
echo "PASS=$(grep -c '  PASS  ' "$L/fixed-with-bytes.txt") FAIL=$(grep -c '  FAIL  ' "$L/fixed-with-bytes.txt") SKIP=$(grep -c '  SKIP  ' "$L/fixed-with-bytes.txt")"
sed -n '/^8\. acquired witness/,$p' "$L/fixed-with-bytes.txt"
$PY tools/rebuild/fitzroy/validate_ladder_witness.py --label c2-2026-final-ladder-v1 > "$L/validator.txt" 2>&1; echo "validator exit=$?"; tail -1 "$L/validator.txt"

node node_modules/vitest/vitest.mjs run tests/fitzroy-acquisition.test.ts > "$L/vitest-fitzroy-acquisition-with-bytes.txt" 2>&1; echo "vitest fitzroy-acquisition (bytes present) exit=$?"
grep -E "Test Files|Tests " "$L/vitest-fitzroy-acquisition-with-bytes.txt"
git status --porcelain | head
