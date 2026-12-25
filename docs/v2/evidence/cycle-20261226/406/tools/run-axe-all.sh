#!/usr/bin/env bash
# Stream 406 (c1226): the axe-core lane (playwright.a11y.config.ts, spec from gate/src) on the running servers, one after another
# in one heavy slot, each with its own exit code. usage: run-axe-all.sh <tag> <design:port>...
A=/mnt/ssd/afldb-cycle-20261226/406; tag="$1"; shift
for x in "$@"; do until curl -sf -o /dev/null http://127.0.0.1:${x#*:}/api/health; do sleep 10; done; done
exec /mnt/ssd/afldb-cycle-20261226/heavy.sh 406:axe-$tag -- bash -c '
A='$A'; tag="$1"; shift; export PATH=$HOME/.nvm/versions/node/v22.23.2/bin:$PATH PLAYWRIGHT_BROWSERS_PATH=$A/pw-browsers; cd $A/gate/src; r=0; git log --oneline -1
for x in "$@"; do d=${x%:*}; p=${x#*:}; mkdir -p $A/axe/$d-$tag
  AFLDB_E2E_BASE_URL=http://127.0.0.1:$p AFLDB_E2E_LOOPBACK_ONLY=1 AFLDB_A11Y_EVIDENCE_DIR=$A/axe/$d-$tag timeout 2400 npx playwright test --config playwright.a11y.config.ts --reporter=line --output=$A/axe/$d-$tag-out > $A/logs/axe-$d-$tag.log 2>&1; c=$?
  echo "axe $d-$tag exit $c"; [ $c = 0 ] || r=1; tail -n 5 $A/logs/axe-$d-$tag.log; done; echo AXE-ALL-DONE; exit $r' _ "$tag" "$@"
