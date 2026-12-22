#!/usr/bin/env bash
# AFLDB-ISSUE-410 Linux validation (Node 22, streamanator): focused unit, typecheck, lint gate, the integration case on a
# copy of the seeded base, the production build (app role) and the full DB-free suite. Exit codes go to logs/rc.txt.
set -u
W=/mnt/ssd/afldb-c1222-410-20261222T013014Z
TAG=${1:?tag}
export PATH=$HOME/.nvm/versions/node/v22.23.2/bin:$PATH
unset NODE_OPTIONS NODE_PATH AFLDB_TEST_DATABASE_URL DATABASE_URL AFLDB_BROWNLOW_REHEARSAL_SOURCE_ROOT
export AFLDB_V2_PG_ROOT=$W-pg AFLDB_V2_PG_PORT=55510 AFLDB_V2_PG_BIN=/usr/lib/postgresql/16/bin
export AFLDB_PYTHON=$W/src/.venv/bin/python AFLDB_REBUILD_CAPTURE_ROOT=$W/capture-root
L=$W/logs/$TAG
mkdir -p "$L"
cd "$W/src"
IR() { node --import tsx tools/v2/isolated-pg.ts "$@"; }
rc() { local name=$1; shift; local t0=$(date +%s); "$@" > "$L/$name.log" 2>&1; local r=$?; echo "$name exit=$r secs=$(( $(date +%s) - t0 ))" >> "$L/rc.txt"; return 0; }

echo "head $(git rev-parse HEAD) node $(node --version)" > "$L/rc.txt"
rc preflight npm run test:preflight
rc unit-focused node node_modules/vitest/vitest.mjs run tests/format.test.ts tests/site-design-parity.test.ts \
  tests/coach-profile-route.test.ts tests/seo.test.ts tests/site-design.test.ts
rc typecheck npm run typecheck
rc lint-gate npm run lint:gate

IR drop-db afldb_v2_c410it_test --acknowledge-destroy afldb_v2_c410it_test > /dev/null 2>&1 || true
IR create-db afldb_v2_c410it_test --template afldb_v2_c410base_test >> "$L/rc.txt" 2>&1
rc preflight-seeded IR run afldb_v2_c410it_test -- npm run test:preflight -- --expect-base seeded
rc integ-season-lists IR run afldb_v2_c410it_test -- node node_modules/vitest/vitest.mjs run \
  tests/integration/admin-season-lists.test.ts
IR drop-db afldb_v2_c410it_test --acknowledge-destroy afldb_v2_c410it_test >> "$L/rc.txt" 2>&1

IR drop-db afldb_v2_c410build_test --acknowledge-destroy afldb_v2_c410build_test > /dev/null 2>&1 || true
IR create-db afldb_v2_c410build_test --template afldb_v2_c410base_test >> "$L/rc.txt" 2>&1
rc build IR run afldb_v2_c410build_test -- env AFLDB_BASE_URL=http://127.0.0.1:3410 npm run build

rc unit-full npm run test:unit
echo "DONE $(date -u +%FT%TZ)" >> "$L/rc.txt"
