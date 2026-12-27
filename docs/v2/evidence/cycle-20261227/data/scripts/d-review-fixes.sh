# r2.sh <sha>: affected checks after the review fixes; own workspace, every heavy part through heavy.sh, CPU-only parts through light.sh
S=$(cd "$(dirname "$0")" && pwd); bash $S/d-setup.sh "$1" || exit 1; source $S/d-env.sh; [ "$(git rev-parse HEAD)" = "$1" ] || exit 1
ln -sfn $W/src/docs/v2/evidence $W/ev; LT=/mnt/ssd/afldb-cycle-20261227/light.sh; export XDG_RUNTIME_DIR=/run/user/$(id -u) HEADSHA=$1
step typecheck $LT data:typecheck -- npm run -s typecheck; step lintgate $LT data:lintgate -- npm run -s lint:gate
step playerlink $LT data:playerlink -- node node_modules/vitest/vitest.mjs run tests/player-link-mutations.test.ts --no-color; grep -E '  Tests ' $L/playerlink.log
step standin H standin bash $S/d-standin.sh all; bash $S/d-standin.sh down | tail -1
step ir-init IR init; printf "fsync=off\nsynchronous_commit=off\nfull_page_writes=off\n" >> $W/pg/data/postgresql.conf; step ir-start IR start; step ir-roles IR roles; RB=afldb_v2_rb_c1227d_test; step rb-create IR create-db $RB
step rb-run H rebuild node --import tsx tools/v2/isolated-pg.ts run $RB -- node node_modules/tsx/dist/cli.mjs tools/db/rebuild-test.ts --target isolated --acknowledge-destroy $RB || { tail -5 $L/rb-run.log; exit 1; }
T() { local n=$1 f=$2; shift 2; step $n H $n node --import tsx tools/v2/isolated-pg.ts run $RB -- node node_modules/vitest/vitest.mjs run tests/integration/$f.test.ts --no-color "$@"; sed 's/\x1b\[[0-9;]*m//g' $L/$n.log | grep -E '×|  Tests |AssertionError' | cut -c1-220; }
seq() { IR run $RB -- node -e "const s=require('postgres')(process.env.AFLDB_OWNER_DATABASE_URL,{max:1});s.unsafe('SELECT last_value::text AS last, is_called, (SELECT count(*)::int FROM data_issue_adjudications) AS rows FROM data_issue_adjudications_id_seq').then(r=>{console.log('ledger sequence',JSON.stringify(r[0]));return s.end()})" | grep ledger; }
seq; T dur1 player-discrepancy-durability; seq; T dur2 player-discrepancy-durability; seq
T dob dob-enrichment-issues
echo "== control: reconcile_current_disagreements without its lock"; python3 -I - tools/migration/enrich_birth_dates_afltables.py <<'P'
import sys
p=sys.argv[1]; s=open(p,encoding='utf8').read(); i=s.index('def reconcile_current_disagreements'); a='ORDER BY id FOR UPDATE'; j=s.index(a,i); open(p,'w',encoding='utf8').write(s[:j]+'ORDER BY id'+s[j+len(a):])
P
git diff --stat | tail -1; T nolock dob-enrichment-issues -t 'the stage judges the date stored'; git checkout -q -- tools/migration/enrich_birth_dates_afltables.py; git status --porcelain -uno; echo R2-DONE
