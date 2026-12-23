source /mnt/ssd/afldb-cycle-20261223b/E/scripts/env.sh
cd $V
bash scripts/mutate.sh build && bash scripts/mutate.sh start && bash scripts/mutate.sh e2e
echo "MUT-CHAIN-EXIT rc=$?" >> $E/mutate.txt
node $V/scripts/summ.cjs $E/reports/e2e-mut.json > $E/reports/e2e-mut.summary.txt 2>&1
bash scripts/mutate.sh stop
# M3 (data) waits for the branch build (app2) to exist
until grep -q "^BR-CHAIN2-EXIT" $E/ui-br.txt 2>/dev/null; do sleep 20; done
bash scripts/mutdb.sh prep && bash scripts/mutdb.sh start && UI_ARGS='-g "player search state|old advanced-search URL"' bash scripts/mutdb.sh e2e
echo "MUTDB-CHAIN-EXIT rc=$?" >> $E/mutdb.txt
node $V/scripts/summ.cjs $E/reports/e2e-mutdb.json > $E/reports/e2e-mutdb.summary.txt 2>&1
bash scripts/mutdb.sh stop
