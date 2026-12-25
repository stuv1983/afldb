#!/usr/bin/env bash
# Stream 406 (c1226): full DB-free suite, typecheck and lint gate on one commit, in one heavy slot, each with its own exit code.
# usage: gate.sh <full-sha>
A=/mnt/ssd/afldb-cycle-20261226/406; H="$1"; . $A/env.sh; V=$(ls -d $A/venv $A/base/venv $A/base/src/.venv $A/base/src/venv 2>/dev/null | head -1)
[ -d $A/gate/src ] || git clone -q https://github.com/stuv1983/afldb.git $A/gate/src
cd $A/gate/src && git fetch -q && git checkout -q --detach "$H" || exit 1
[ -d node_modules ] || cp -al $A/base/src/node_modules node_modules
exec /mnt/ssd/afldb-cycle-20261226/heavy.sh 406:gate -- env -u AFLDB_V2_PG_ROOT -u AFLDB_V2_PG_PORT -u AFLDB_V2_PG_BIN -u DATABASE_URL -u AFLDB_TEST_DATABASE_URL PATH="$V/bin:$PATH" bash -c 'git log --oneline -1; date -u; r=0; for s in test:unit typecheck lint:gate; do npm run $s > '$A'/logs/gate-${s/:/-}.log 2>&1; c=$?; echo "$s exit $c"; [ $c = 0 ] || r=1; done; date -u; echo GATE-DONE; exit $r'
