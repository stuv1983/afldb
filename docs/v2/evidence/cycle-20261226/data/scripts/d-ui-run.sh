source "$(dirname "$0")/d-env.sh"; S=$W/scripts; UIDB=afldb_v2_c1226dui_test; mv $L/ui.log $L/ui-run1.log
IR drop-db $UIDB --acknowledge-destroy $UIDB > /dev/null; step ui-copy IR create-db $UIDB --template afldb_v2_rb_c1226d_test; bash $S/d-app.sh start $UIDB
step ui IR run $UIDB -- env NODE_PATH=$W/src/node_modules node $S/d-ui.cjs $W/ui $W/pg/secrets/superuser.pw club-lists-20260905; cat $L/ui.log; grep -E 'worker .* exited' $L/app.log; bash $S/d-app.sh stop; echo "UI-DONE"
