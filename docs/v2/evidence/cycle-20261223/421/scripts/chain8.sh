# Stream P: review RP MED-1 mutation check. The race test must FAIL on the pre-fix replay (no re-read of the head
# under the subject lock, no superseded guard in RESOLVE_SQL) and pass on the fix. The source is mutated in place,
# the draftguru-import suite runs on a private copy of the base, and the file is restored from git afterwards.
export P421_E=/mnt/ssd/afldb-cycle-20261223/P/evidence-r3
source /mnt/ssd/afldb-cycle-20261223/P/scripts/env.sh
cd $P/src
O=$E/mutation.txt
F=tools/migration/replay_data_issue_adjudications.ts
echo "== chain8 start $(date -u +%FT%TZ) head $(git rev-parse HEAD) status $(git status --porcelain | wc -l)" >> $O
IR start >> $O 2>&1
node -e '
const fs = require("fs"); const f = process.argv[1]; let s = fs.readFileSync(f, "utf8");
const a = "return now !== undefined && now.id === head.id && now.decision === \x27accepted\x27;";
const b = "     AND NOT EXISTS (SELECT 1 FROM data_issue_adjudications n WHERE n.supersedes_id = a.id)\n";
if (!s.includes(a) || !s.includes(b)) { console.error("mutation anchors not found"); process.exit(3); }
s = s.replace(a, "return true; // MUTATION: pre-fix behaviour").replace(b, "");
fs.writeFileSync(f, s); console.log("mutated");' $F >> $O 2>&1
git diff --stat >> $O; git diff >> $E/logs/mutation.diff
C=afldb_v2_p421mut_test
IR drop-db $C --acknowledge-destroy $C >> $O 2>&1 || true
step mutation.txt mut-copy IR create-db $C --template afldb_v2_p421base_test
step mutation.txt mut-run H mut node --import tsx tools/v2/isolated-pg.ts run $C -- env AFLDB_TEST_PER_FILE_DB=all \
  AFLDB_TEST_PER_FILE_ADMIN_USER=afldb_v2_super AFLDB_TEST_PER_FILE_ADMIN_PASSWORD_FILE=$AFLDB_V2_PG_ROOT/secrets/superuser.pw \
  AFLDB_DRAFTGURU_BRIDGE=$P/bridge/child.json \
  node node_modules/vitest/vitest.mjs run tests/integration/draftguru-import.test.ts \
  --reporter=default --reporter=json --outputFile=$E/reports/mutation-draftguru-import.json
sed "s/\x1b\[[0-9;]*m//g" $E/logs/mut-run.log | grep -E "Test Files|Tests |superseded|AssertionError|Expected|Received|✓|×" | head -40 >> $O
git checkout -- $F
echo "restored: status $(git status --porcelain | wc -l) head $(git rev-parse HEAD)" >> $O
step mutation.txt mut-drop IR drop-db $C --acknowledge-destroy $C
IR stop >> $O 2>&1
echo "== chain8 done $(date -u +%FT%TZ)" >> $O
