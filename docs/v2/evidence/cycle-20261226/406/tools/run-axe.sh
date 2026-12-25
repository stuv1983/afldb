#!/usr/bin/env bash
# Stream 406 (c1226): axe-core lane (playwright.a11y.config.ts) on one isolated build. usage: run-axe.sh <build> <port> <tag>
set -u
A=/mnt/ssd/afldb-cycle-20261226/406; b="$1"; port="$2"; tag="$3"
export PATH=$HOME/.nvm/versions/node/v22.23.2/bin:$PATH PLAYWRIGHT_BROWSERS_PATH=$A/pw-browsers
$A/build-serve.sh start "$b" "$port" || exit 1
mkdir -p $A/axe/$tag
cd $A/fix/src && AFLDB_E2E_BASE_URL=http://127.0.0.1:$port AFLDB_E2E_LOOPBACK_ONLY=1 AFLDB_A11Y_EVIDENCE_DIR=$A/axe/$tag \
  timeout 1500 npx playwright test --config playwright.a11y.config.ts --reporter=line --output=$A/axe/$tag-out > $A/logs/axe-$tag.log 2>&1
echo "axe $tag rc=$?"; tail -n 4 $A/logs/axe-$tag.log
$A/build-serve.sh stop "$port"
