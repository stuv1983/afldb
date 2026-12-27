# old importer (b5fcd051) with the new tests
. /mnt/ssd/afldb-cycle-20261227/439/bin/env.sh
cd $W/src
for f in tests/integration/draftguru-import.test.ts tests/python/draftguru_import_barrier_driver.py tests/python/draftguru_reload_guard_db_driver.py; do cp $W/new/$f $f; done
git status --short; git diff --quiet HEAD -- tools src && echo "importer and page code: b5fcd051"
cd $W; bash bin/it.sh src old red tests/integration/draftguru-import.test.ts -t "AFLDB-ISSUE-439"
