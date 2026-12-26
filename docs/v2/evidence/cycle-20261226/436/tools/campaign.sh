# campaign.sh <p1|t1> ... : one heavy slot per named block, in order; a failed block is logged and the rest still run
. "$(dirname "$0")/env.sh"; cd $W/src; T=docs/v2/evidence/cycle-20261226/436/tools; mkdir -p $W/bridge
DUMP=/home/arm/backups/afldb-c24b-devdeploy-20261225T0826Z/afldb_dev-20261225T082926Z.dump
for b in "$@"; do
  n=${b#?}
  case $b in
    p*) useP; export B436_PIN=10,11; $W/../heavy.sh 436:$b -- node --import tsx $T/bench.ts p $n $DUMP ;;
    t*) useT; unset B436_PIN; $W/../heavy.sh 436:$b -- node --import tsx $T/bench.ts t $n $W/bridge/child-$n.json ;;
    r*) useP; export B436_PIN=10,11; $W/../heavy.sh 436:$b -- node --import tsx $T/bench.ts r $n $DUMP ;;
    w*) useT; unset B436_PIN; $W/../heavy.sh 436:$b -- node --import tsx $T/bench.ts w $n $W/bridge/child-$n.json ;;
  esac > $W/out/$b.console 2>&1
  echo "$(date -u +%FT%TZ) $b rc=$?" >> $W/out/campaign.log
done
