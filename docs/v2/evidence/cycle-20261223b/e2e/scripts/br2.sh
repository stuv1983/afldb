# Wait for the DEV smoke run to finish with app2, then move app2 to the branch head, build, serve on 3731, run the suite.
source /mnt/ssd/afldb-cycle-20261223b/E/scripts/env.sh
until grep -q "^e2e-dev1 rc=" $E/dev-smoke.txt 2>/dev/null; do sleep 20; done
cd $V/app2 && git fetch -q origin claude/c23b-e2e && git checkout -q --detach fe508ff4be5056f51cd8d430c02f6c6268d8b71e
echo "app2 now $(git rev-parse HEAD) status $(git status --porcelain | wc -l)" >> $E/ui-br.txt
export UI_F=ui-br.txt UI_A=$V/app2 UI_APP=afldb_v2_e23bapp2_test UI_PORT=3731 UI_LABEL=br1
bash $V/scripts/ui.sh build && bash $V/scripts/ui.sh start && bash $V/scripts/ui.sh e2e
echo "BR-CHAIN2-EXIT rc=$?" >> $E/ui-br.txt
node $V/scripts/summ.cjs $E/reports/e2e-br1.json > $E/reports/e2e-br1.summary.txt 2>&1
