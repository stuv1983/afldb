# Stream B: negative control. The F-B1 regression case must FAIL against the pre-fix offhost-pull.sh (main 79c755ae bytes).
set -uo pipefail
source /mnt/ssd/afldb-cycle-20261223b/B/val/scripts/env.sh
F=nodb.txt
git show 79c755ae:tools/maintenance/offhost-pull.sh > tools/maintenance/offhost-pull.sh
echo "negative: offhost-pull.sh now $(sha256sum tools/maintenance/offhost-pull.sh | cut -c1-16)" >> $E/$F
step $F negative-prefix node node_modules/vitest/vitest.mjs run tests/deploy-web-unit.test.ts -t "F-B1" --reporter=default
git checkout -q -- tools/maintenance/offhost-pull.sh
echo "negative: restored $(sha256sum tools/maintenance/offhost-pull.sh | cut -c1-16) status $(git status --porcelain | wc -l)" >> $E/$F
