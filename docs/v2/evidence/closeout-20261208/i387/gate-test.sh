#!/bin/bash
# exercises install-gate.sh: real state (expect NO-GO now) and a synthetic GO fixture in the rehearsal workspace
W=/mnt/ssd/afldb/workspaces/i387-install-rehearsal-20261208
cp /tmp/install-gate.sh $W/install-gate.sh
echo "### real state, now"; bash $W/install-gate.sh; echo "exit=$?"
F=$W/gate-go; mkdir -p $F/state
cp -p /home/arm/afldb-ops/afldb-settle-check.sh $F/
cp /home/arm/afldb-ops/state/offhost-pull.log /home/arm/afldb-ops/state/alarms.log $F/state/
iso() { date -u -d "@$1" +%Y-%m-%dT%H:%M:%SZ; }
n=$(date -u +%s); t=$(iso $((n-3600))); r="$t-99999"
{ echo "$t START run=$r"; echo "$t VERIFIED run=$r dump=afldb_prod-20261208-022045.dump sha256=0000000000000000"; echo "$t VERIFIED run=$r dump=afldb_prod-20261209-022045.dump sha256=1111111111111111"; echo "$t END run=$r rc=0"; } >> $F/state/offhost-pull.log
echo "$(iso $((n-600))) rc=0 AFLDB_SETTLE_STATUS OK" > $F/state/settle-check.log
echo "### synthetic GO fixture"; AFLDB_OPS_DIR=$F FROM=$(iso $((n-7200))) bash $W/install-gate.sh; echo "exit=$?"
echo "$(iso $((n-1800))) END run=$t-1 rc=3" >> $F/state/offhost-pull.log
echo "### synthetic: a later failed END"; AFLDB_OPS_DIR=$F FROM=$(iso $((n-7200))) bash $W/install-gate.sh | grep -E "G2|VERDICT"
