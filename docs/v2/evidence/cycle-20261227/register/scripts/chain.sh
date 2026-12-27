#!/usr/bin/env bash
# chain.sh <sha>: every check of stream register on one clean checkout of the pushed revision. Waits for the base build first.
set -uo pipefail
A=/mnt/ssd/afldb-cycle-20261227/register; H="${HEAVY:-/mnt/ssd/afldb-cycle-20261227/heavy.sh}"; REV=$1
export PATH=$HOME/.nvm/versions/node/v22.23.2/bin:$PATH; unset NODE_OPTIONS NODE_PATH
export AFLDB_V2_PG_ROOT=$A/pg AFLDB_V2_PG_PORT=55815 AFLDB_V2_PG_BIN=/usr/lib/postgresql/16/bin AFLDB_PYTHON=$A/src/.venv/bin/python
L=$A/logs/$REV; mkdir -p $L
until grep -q "DB-BUILD-DONE" $A/logs/setup.log; do sleep 15; done
cd $A/src && git fetch -q origin claude/c1227-register && git checkout -q --detach $REV
echo "rev $(git rev-parse HEAD) node $(node -v) start $(date -u +%FT%TZ)"
IR() { node --import tsx tools/v2/isolated-pg.ts "$@"; }
run() { local l=$1 d=afldb_v2_reg$1_test; shift
  IR drop-db $d --acknowledge-destroy $d >/dev/null 2>&1 || true
  IR create-db $d --template afldb_v2_regbase_test 2>&1 | tail -1
  $H register:$l -- node --import tsx tools/v2/isolated-pg.ts run $d -- node node_modules/vitest/vitest.mjs run "$@" > $L/$l.log 2>&1
  echo "$l exit=$? $(date -u +%TZ)"; grep -aE "Test Files|     Tests|^ FAIL|AssertionError" $L/$l.log | sort -u | head -20; }
case " ${STEPS:-fix bv neg unit} " in *" fix "*) run fix tests/integration/{public-fixtures,admin-fixtures,settle-afl-api-fixtures,v2-fixture-writer}.test.ts;; esac
case " ${STEPS:-fix bv neg unit} " in *" bv "*) run bv tests/integration/{brownlow-pending-projection,brownlow-pending-coverage,brownlow-pending-populated,awards-reload-links,brownlow-season-attachment,admin-awards,admin-brownlow,admin-special-records,special-records-lifecycle,club-comparison,club-comparison-route}.test.ts;; esac
case " ${STEPS:-fix bv neg unit} " in *" neg "*) # control: the new test against the reader as it was at b5fcd051; it must fail
  git show b5fcd051:src/db/queries/club-comparison.ts > src/db/queries/club-comparison.ts
  run neg tests/integration/brownlow-pending-projection.test.ts
  git checkout -q -- src/db/queries/club-comparison.ts;; esac
case " ${STEPS:-fix bv neg unit} " in *" unit "*)
  $H register:tsc -- npm run -s typecheck > $L/tsc.log 2>&1; echo "typecheck exit=$?"
  $H register:lint -- npm run -s lint:gate > $L/lint.log 2>&1; echo "lint:gate exit=$?"; tail -2 $L/lint.log
  $H register:unit -- npm run -s test:unit > $L/unit.log 2>&1; echo "test:unit exit=$?"
  grep -aE "Test Files|     Tests|^ FAIL" $L/unit.log | sort -u | head -30;; esac
echo "porcelain $(git status --porcelain -uno | wc -l) CHAIN-DONE $(date -u +%FT%TZ)"
