#!/usr/bin/env bash
# Stream 406 (c1226): final checks on the f2 builds: serve all four, queue the axe lane, sweep every public route (four designs)
# and every admin route (Classic), reflow and forced colours, interaction. usage: final.sh <build log>
cd /mnt/ssd/afldb-cycle-20261226/406; . ./env.sh; until grep -q ALL-BUILDS-DONE "$1"; do sleep 10; done; grep -q 'ALL-BUILDS-DONE rc=0' "$1" || { echo BUILDS-FAILED; exit 1; }
for p in 3830 3831 3832 3833 3834; do ./build-serve.sh stop $p; done
./build-serve.sh start fix-classic-f2 3831; ./build-serve.sh start fix-stats-desk-f2 3832; ./build-serve.sh start fix-footy-record-f2 3833; ./build-serve.sh start fix-club-archive-f2 3834
(setsid nohup ./run-axe-all.sh f2 classic:3831 stats-desk:3832 footy-record:3833 club-archive:3834 > logs/axe-all.log 2>&1 </dev/null &)
one() { d=$1; p=$2; B=http://127.0.0.1:$p
  node reflow-forced.cjs base/src $B r/rf2-$d.json r/routes-pub.json > r/rf2-$d.txt 2>&1; echo "reflow $d rc=$?"
  [ $d = classic ] && { node reflow-forced.cjs base/src $B r/rf2-classic-adm.json r/routes-adm.json --only admin --admin-dir admin-cred > r/rf2-classic-adm.txt 2>&1; echo "reflow classic admin rc=$?"; }
  bash semall.sh $p $d-f2 r/routes-pub.json public; [ $d = classic ] && bash semall.sh $p $d-f2 r/routes-adm.json admin
  node int-probe.cjs base/src $B r/int-cr-$d-f2.json r/routes-pub.json --widths 1440 --sem r/sem-$d-f2-public-1440-light.json > r/int-cr-$d-f2.txt 2>&1; echo "int $d rc=$?"
  [ $d = classic ] && { node int-probe.cjs base/src $B r/int-cr-classic-f2-adm.json r/routes-adm.json --parts dialogs,open --admin-dir admin-cred --open-routes /admin,/admin/player-links,/admin/settings > r/int-cr-classic-f2-adm.txt 2>&1; echo "int admin rc=$?"; }; echo "FINAL $d"; }
(one classic 3831; one stats-desk 3832) & (one footy-record 3833; one club-archive 3834) & wait; echo FINAL-ALL-DONE
