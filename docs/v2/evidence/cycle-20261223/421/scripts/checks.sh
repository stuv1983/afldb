# Stream P: DB-free gates on Linux, Node 22. Logs to $E/checks.txt.
source /mnt/ssd/afldb-cycle-20261223/P/scripts/env.sh
cd $P/src
O=$E/checks.txt
tag=${1:-r1}
echo "== checks $tag start $(date -u +%FT%TZ) head $(git rev-parse HEAD) node $(node -v) status $(git status --porcelain | wc -l)" >> $O
step checks.txt typecheck-$tag H typecheck npx tsc --noEmit -p tsconfig.json
step checks.txt lintgate-$tag H lintgate npm run lint:gate
tail -3 $E/logs/lintgate-$tag.log >> $O
step checks.txt unit-$tag H unit node node_modules/vitest/vitest.mjs run --exclude "tests/integration/**" --reporter=default --reporter=json --outputFile=$E/reports/unit-$tag.json
tail -8 $E/logs/unit-$tag.log >> $O
echo "== checks $tag done $(date -u +%FT%TZ)" >> $O
