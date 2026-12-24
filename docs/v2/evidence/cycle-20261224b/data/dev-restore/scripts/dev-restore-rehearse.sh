#!/usr/bin/env bash
# Rehearsal of dev-restore.sh on the PRIVATE stand-in (127.0.0.1:55931, database named afldb_dev), never shared DEV. The stand-in first carries the 409 rows,
# so the restore of the fresh DEV dump must bring back the pre-correction state exactly.
set -u -o pipefail; umask 077
W=/mnt/ssd/afldb-cycle-20261224b/data; S=$W/scripts; export DR_ENV=$W/standin.env DR_APP=$W/co PGPASSWORD; PGPASSWORD=$(cat $W/standin-pg/secrets/superuser.pw)
export DR_SU="/usr/lib/postgresql/16/bin/psql -h 127.0.0.1 -p 55931 -U afldb_v2_super"
grep -qE '@(localhost|127\.0\.0\.1):55931/afldb_dev$' $DR_ENV && ! grep -q ':5432/' $DR_ENV || exit 9
D=$(ls $W/backup-dev/*.dump); H=$(sha256sum $D | cut -d' ' -f1); F=$W/hostev/dev-restore; install -d -m 700 $F
R() { echo "\$ dev-restore.sh $1"; bash $S/dev-restore.sh "$@"; echo "exit=$?"; }
Q() { $DR_SU -X -At -d afldb_dev -c "SELECT 'state: 2026 coach rows '||count(*) FROM match_coaches mc JOIN matches m ON m.id=mc.match_id WHERE m.season=2026"; }
R facts afldb_dev $F/with409.txt; sed "s/^db afldb_owner UTF8 en_US.UTF-8 en_US.UTF-8$/db afldb_owner UTF8 C C/" "$1" > $F/expected.txt   # the stand-in cluster's locale; nothing else is changed
Q
R candidate $D 0000 $F/expected.txt
R candidate $D $H $F/expected.txt | tee $F/cand.log; ST=$(grep -oP 'CANDIDATE-(OK|DIFFERS) \K[0-9t]+' $F/cand.log)
$DR_SU -X -q -d afldb_dev -c 'SELECT pg_sleep(8)' > /dev/null & sleep 1; R swap $ST; wait
R swap $ST; Q; R facts afldb_dev $F/afterswap.txt; cmp $F/expected.txt $F/afterswap.txt && echo "FINGERPRINT EQUAL after swap"
R unswap $ST; Q; R facts afldb_dev $F/afterunswap.txt; cmp $F/with409.txt $F/afterunswap.txt && echo "FINGERPRINT EQUAL after unswap"
R swap $ST; Q
$DR_SU -X -At -d postgres -c "SELECT datname FROM pg_database WHERE datname LIKE 'afldb_dev%' ORDER BY 1"
