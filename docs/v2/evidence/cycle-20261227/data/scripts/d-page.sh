# d-page.sh <sha>: the page run and the killed writers of 26 Dec (cycle-20261226/data/scripts), at <sha>, on two private copies of this stream's rebuilt base.
# Changed: ports, names, and ONE expectation. 26 Dec asserted "only the activity row is missing" after a worker was killed at that row. PostgreSQL may still
# finish the INSERT (tests/integration/player-discrepancy-durability.test.ts), so the row may be missing or there once, and must then name A.
source "$(dirname "$0")/d-env.sh"; S=$W/scripts; T=$W/page; mkdir -p $T; cd $W/src; git fetch -q origin claude/c1227-data && git checkout -q --detach "$1" || exit 1; echo "revision $(git rev-parse HEAD)"
O=$W/src/docs/v2/evidence/cycle-20261226/data/scripts
for x in d-ui.cjs d-kill.mts d-app.sh; do sed 's/55920/55750/g; s/c1226d/c1227d/g; s/3810/3701/g' $O/$x > $T/$x; done; cp $S/d-env.sh $T/
python3 -I - $T/d-ui.cjs <<'P'
import sys
p = sys.argv[1]; s = open(p, encoding='utf8').read()
a = "check('INJECT the decision stands and names A; only the activity row is missing', s.open === 0 &&"
b = " && s.activity.length === s0.activity.length, S("
assert s.count(a) == 1 and s.count(b) == 1
s = s.replace(a, "const extra = s.activity.slice(s0.activity.length); check('INJECT the decision stands once and names A; the activity row is missing, or there once naming A', s.open === 0 &&")
s = s.replace(b, " && (extra.length === 0 || S(extra) === S([['data_issue.accepted', ia]])), S(")
open(p, 'w', encoding='utf8').write(s)
P
RB=afldb_v2_rb_c1227d_test; UI=afldb_v2_c1227dui_test; K=afldb_v2_c1227dkill_test
step page-copy IR create-db $UI --template $RB || exit 1
H page-build bash $T/d-app.sh build $UI; tail -2 $L/ui-build.log
bash $T/d-app.sh start $UI
step page-ui H page-ui node --import tsx tools/v2/isolated-pg.ts run $UI -- env NODE_PATH=$W/src/node_modules node $T/d-ui.cjs $W/ui $W/pg/secrets/superuser.pw club-lists-20260905
cat $L/page-ui.log; echo "workers killed and replaced: $(grep -c 'worker .* exited' $L/app.log)"; bash $T/d-app.sh stop; IR drop-db $UI --acknowledge-destroy $UI | tail -1
step kill-copy IR create-db $K --template $RB || exit 1
step kill H kill node --import tsx tools/v2/isolated-pg.ts run $K -- node --conditions=react-server --import tsx $T/d-kill.mts $W/pg/secrets/superuser.pw club-lists-20260905
cat $L/kill.log; IR drop-db $K --acknowledge-destroy $K | tail -1; echo PAGE-DONE
