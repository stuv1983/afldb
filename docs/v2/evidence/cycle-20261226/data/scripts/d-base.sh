# isolated cluster 55920 and one complete real rebuild (the "live" side)
source "$(dirname "$0")/d-env.sh"
step ir-init IR init && step ir-start IR start && step ir-roles IR roles || exit 1
RB=afldb_v2_rb_c1226d_test
step rb-create IR create-db $RB
step rb-run H rebuild node --import tsx tools/v2/isolated-pg.ts run $RB -- node node_modules/tsx/dist/cli.mjs tools/db/rebuild-test.ts --target isolated --acknowledge-destroy $RB || exit 1
tail -4 $L/rb-run.log
step rb-analyze IR run $RB -- node -e "const s=require('postgres')(process.env.AFLDB_OWNER_DATABASE_URL,{max:1});s.unsafe('VACUUM (ANALYZE)').then(()=>s.end())"
echo "BASE-DONE $(date -u +%FT%TZ)"
