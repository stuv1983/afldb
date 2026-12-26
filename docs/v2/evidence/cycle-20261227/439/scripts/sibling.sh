. /mnt/ssd/afldb-cycle-20261227/439/bin/env.sh
D=afldb_v2_dgsib_test; cd $W/new; IR create-db $D --template afldb_v2_oldbase_test
IR run $D -- $W/new/.venv/bin/python $W/bin/sibling.py; echo rc $?
IR drop-db $D --acknowledge-destroy $D
