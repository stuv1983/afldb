. /mnt/ssd/afldb-cycle-20261227/439/bin/env.sh
C=$1; L=$2; D=afldb_v2_dgms${C}_test; cd $W/$C; export AFLDB_PYTHON=$W/$C/.venv/bin/python
IR create-db $D --template afldb_v2_${L}base_test
cat /proc/pressure/io | head -1
for i in 1; do
 IR run $D -- $AFLDB_PYTHON $W/bin/measure.py "$C link-only" -- --quiet --link-only --no-seed --label annual-html-20260826 --bridge $W/bridge-$L/child.json 2>&1 | tail -n 4
 IR run $D -- $AFLDB_PYTHON $W/bin/measure.py "$C full" -- --quiet --bridge $W/bridge-$L/child.json 2>&1 | tail -n 4
done
IR drop-db $D --acknowledge-destroy $D
