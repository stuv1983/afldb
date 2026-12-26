#!/usr/bin/env bash
# Stream 406 (c1226): public sweeps, interaction probe on running servers.
# The admin pages use the Classic shell in every design, so their sweep runs once, on Classic. usage: verify-pub.sh <tag> <design:port>...
cd /mnt/ssd/afldb-cycle-20261226/406; . ./env.sh; tag="$1"; shift
for x in "$@"; do d=${x%:*}; port=${x#*:}; b=fix-$d-$tag; n=$d-$tag
  until [ -f out/$b/STATUS ]; do sleep 10; done
  curl -sf -o /dev/null http://127.0.0.1:$port/api/health || ./build-serve.sh start $b $port
  bash semall.sh $port $n r/routes-pub.json public
  node int-probe.cjs base/src http://127.0.0.1:$port r/int-cr-$n.json r/routes-pub.json --widths 1440 --sem r/sem-$n-public-1440-light.json > r/int-cr-$n.txt 2>&1; echo "int $n rc=$?"
  echo "VERIFIED $n"
done; echo VERIFY-PUB-DONE "$@"
