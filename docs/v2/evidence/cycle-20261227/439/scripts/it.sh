# it.sh <checkout> <baselabel> <tag> <vitest args...>
. /mnt/ssd/afldb-cycle-20261227/439/bin/env.sh
C=$1; L=$2; T=$3; shift 3
cd $W/$C; export AFLDB_PYTHON=$W/$C/.venv/bin/python; D=afldb_v2_dg${T}_test
echo "rev $(git rev-parse HEAD) dirty $(git status --porcelain | wc -l) db $D from $L"; date -u
IR create-db $D --template afldb_v2_${L}base_test
IR run $D -- env AFLDB_DRAFTGURU_BRIDGE=$W/bridge-$L/child.json node node_modules/vitest/vitest.mjs run --no-color --reporter=verbose "$@"
rc=$?
echo "VITEST_EXIT $rc"; date -u
IR drop-db $D --acknowledge-destroy $D
exit $rc
