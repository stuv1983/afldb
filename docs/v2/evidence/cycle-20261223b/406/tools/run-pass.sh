#!/usr/bin/env bash
# Stream A: one measurement pass on one isolated build: Chromium and Firefox walks in parallel, then the axe spec.
# usage: run-pass.sh <build> <port> <tag> <widths> [axe|noaxe] [extra probe args...]
set -u
A=/mnt/ssd/afldb-cycle-20261223b/A; b="$1"; port="$2"; tag="$3"; widths="$4"; ax="${5:-axe}"; shift 5 2>/dev/null || shift $#
ROUTES=${ROUTES:-/,/players,/seasons/2026,/seasons/2019,/clubs/footscray,/draft,@match,@player,@records}
export PATH=$HOME/.nvm/versions/node/v22.23.2/bin:$PATH PLAYWRIGHT_BROWSERS_PATH=$A/pw-browsers
$A/build-serve.sh start "$b" "$port" || exit 1
mkdir -p $A/shots/$tag $A/results
for e in chromium firefox; do
  ( s=$(date +%s); timeout 5400 node $A/a-probe.cjs $A/fix/src "http://127.0.0.1:$port" $A/results/$tag-$e.json "$tag-$e" --engine "$e" \
      --widths "$widths" --routes "$ROUTES" --steps 60 --shots $A/shots/$tag "$@" 2>&1 | tail -2; echo "done $tag-$e in $(( $(date +%s) - s ))s" ) &
done
wait
if [ "$ax" = axe ]; then
  mkdir -p $A/axe/$tag; cd $A/fix/src
  AFLDB_E2E_BASE_URL="http://127.0.0.1:$port" AFLDB_E2E_LOOPBACK_ONLY=1 AFLDB_A11Y_EVIDENCE_DIR=$A/axe/$tag \
    timeout 1800 npx playwright test --config playwright.a11y.config.ts --reporter=list > $A/axe/$tag/run.log 2>&1
  echo "axe $tag rc=$? $(grep -E '^\s+[0-9]+ (passed|failed|skipped|flaky|did not run)' $A/axe/$tag/run.log | tr -s ' ' | tr '\n' ' ')"
fi
$A/build-serve.sh stop "$port"
echo RUN-PASS-DONE $tag
