#!/usr/bin/env bash
# Stream F (c23b): app DB from the tier S base, synthetic fixtures (no network), checks.
set -uo pipefail
source /mnt/ssd/afldb-cycle-20261223b/F/env.sh
A=afldb_v2_f411app_test
B=afldb_v2_f411base_test
cd $W/src
IR drop-db $A >/dev/null 2>&1 || true
IR create-db $A --template $B
echo "select (select count(*)::int from fixtures) fixtures, (select max(year) from seasons) maxyear, (select count(*)::int from matches where season = 2026) m2026" | bash $W/q.sh $A
bash $W/q.sh $A < $W/seed-synthetic.sql | tee $W/logs/seed.out
grep -q '^ERR' $W/logs/seed.out && { echo "seed failed"; exit 1; }
echo STAGE-DONE
