# Seeded lane formal re-run at the final head, after gs2 has stopped its server.
export V_E=/mnt/ssd/afldb-cycle-20261223b/E/evidence-r2
source /mnt/ssd/afldb-cycle-20261223b/E/scripts/env.sh
REV=${1:?rev}; F=br3.txt; APP=afldb_v2_e23bapp2_test; A=$V/app2
until [ "$(grep -c '^stopped pgid' $E/gs.txt)" -ge 2 ]; do sleep 20; done
until grep -q "^NODB-EXIT" $E/nodb.txt 2>/dev/null; do sleep 20; done
cd $A && git fetch -q origin claude/c23b-e2e && git checkout -q --detach $REV || exit 3
echo "app2 tests at $(git rev-parse HEAD) status $(git status --porcelain | wc -l); src/packages diff vs build fe508ff4: $(git diff --stat fe508ff4be5056f51cd8d430c02f6c6268d8b71e -- src packages | wc -l) lines" >> $E/$F
cd $V/src && ss -ltnH "sport = :55840" | grep -q . || step $F start-cluster IR start
UI_F=$F UI_A=$A UI_APP=$APP UI_PORT=3731 V_E=$E bash $V/scripts/ui.sh start || exit 4
UI_F=$F UI_A=$A UI_APP=$APP UI_PORT=3731 UI_LABEL=br3 V_E=$E bash $V/scripts/ui.sh e2e
node $V/scripts/summ.cjs $E/reports/e2e-br3.json > $E/reports/e2e-br3.summary.txt 2>&1
grep "\[e2e\]" $E/logs/e2e-br3.log >> $E/$F
grep -c "timed out" $E/logs/server-3731.log | sed 's/^/server cell timeouts: /' >> $E/$F
cp $E/logs/server-3731.log $E/logs/server-3731-br3.log
mkdir -p $V/br3-results && cp -r $A/test-results/. $V/br3-results/ 2>/dev/null
UI_F=$F UI_PORT=3731 V_E=$E bash $V/scripts/ui.sh stop
cd $V/src && step $F stop-cluster IR stop
echo "BR3-EXIT $(date -u +%FT%TZ)" >> $E/$F
