#!/usr/bin/env bash
# fx.sh <vitest args>: suites on a fresh copy of the base in my own cluster
A=/mnt/ssd/afldb-cycle-20261227/register; export PATH=$HOME/.nvm/versions/node/v22.23.2/bin:$PATH; unset NODE_OPTIONS NODE_PATH
export AFLDB_V2_PG_ROOT=$A/pg AFLDB_V2_PG_PORT=55815 AFLDB_V2_PG_BIN=/usr/lib/postgresql/16/bin AFLDB_PYTHON=$A/src/.venv/bin/python; cd $A/src; node -v; git log --oneline -1
d=afldb_v2_regfx_test; IR() { node --import tsx tools/v2/isolated-pg.ts "$@"; }
IR drop-db $d --acknowledge-destroy $d >/dev/null 2>&1; IR create-db $d --template afldb_v2_regbase_test | tail -1
IR run $d -- node node_modules/vitest/vitest.mjs run "$@" > $A/logs/fx.log 2>&1; echo "inner exit=$?"
sed 's/\x1b\[[0-9;]*m//g' $A/logs/fx.log | grep -E "Tests |Test Files|×|FAIL|AssertionError" | cut -c1-1500; sed 's/\x1b\[[0-9;]*m//g' $A/logs/fx.log | grep -A12 "^AssertionError" | head -30
