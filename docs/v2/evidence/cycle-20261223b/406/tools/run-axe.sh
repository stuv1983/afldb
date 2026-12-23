#!/usr/bin/env bash
# Stream A: the axe spec (playwright.a11y.config.ts, from the fix workspace) against one isolated loopback build.
# usage: run-axe.sh <build> <port> <tag>
set -u
A=/mnt/ssd/afldb-cycle-20261223b/A; b="$1"; port="$2"; tag="$3"
export PATH=$HOME/.nvm/versions/node/v22.23.2/bin:$PATH PLAYWRIGHT_BROWSERS_PATH=$A/pw-browsers
$A/build-serve.sh start "$b" "$port" || exit 1
mkdir -p $A/axe/$tag
cd $A/fix/src
AFLDB_E2E_BASE_URL="http://127.0.0.1:$port" AFLDB_E2E_LOOPBACK_ONLY=1 AFLDB_A11Y_EVIDENCE_DIR=$A/axe/$tag \
  timeout 1800 npx playwright test --config playwright.a11y.config.ts --reporter=list > $A/axe/$tag/run.log 2>&1
rc=$?
echo "axe $tag rc=$rc $(grep -E '^\s+[0-9]+ (passed|failed|skipped|flaky)' $A/axe/$tag/run.log | tr -s ' ' | tr '\n' ' ')"
$A/build-serve.sh stop "$port"
echo RUN-AXE-DONE
