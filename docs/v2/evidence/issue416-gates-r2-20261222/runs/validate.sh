#!/usr/bin/env bash
# ISSUE-416 r2 validation on the rebuilt template and bridged base. Disposable copies only; no DSN on any command line.
set -u
LBL=${LBL:?label}
source /mnt/ssd/afldb-i416r2-20261222T0620Z/env.sh
RB=afldb_v2_rb_${LBL}_test BASE=afldb_v2_${LBL}base_test
R=$W/runs/val-$LBL; mkdir -p "$R"
M() { IR run "$1" -- node "$W/measure.mjs" > "$R/measure-$2.json" 2>"$R/measure-$2.err"; echo "-- measure $2"; node -e '
  const m = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8"));
  console.log(JSON.stringify({draft: m.draft, issues: m.backlog_issues, sets: m.backlog_set_violations, res: m.backlog_resolutions,
    dob: m.dob, dob_players: m.dob_issues.map((d) => d.player + ":" + d.dob + ":" + Object.keys(d.details.disputed_by).join("+")),
    spoons: m.spoons, staging: m.staging_team_seasons}));' "$R/measure-$2.json"; }
git pull -q --ff-only && echo "head $(git log -1 --format=%H)"
echo "== 1 positive control: unbridged rebuild (copy of the template, read only)"
copy $RB afldb_v2_i416unb_test >/dev/null; M afldb_v2_i416unb_test unbridged
echo "== 2 bridged base"
M $BASE bridged
echo "== 3 idempotence at the final head: importer + birth dates + ladder compare re-run on a copy"
copy $BASE afldb_v2_i416idem_test >/dev/null
IR run afldb_v2_i416idem_test -- $AFLDB_PYTHON tools/rebuild/draftguru/import_draftguru.py --label annual-html-20260826 \
  --bridge $W/bridge/child-$LBL.json > "$R/idem-import.out" 2>&1; echo "importer rc=$?"; grep -E "backlog issues" "$R/idem-import.out"
IR run afldb_v2_i416idem_test -- $AFLDB_PYTHON tools/migration/enrich_birth_dates_afltables.py --label club-lists-20260905 \
  > "$R/idem-dob.out" 2>&1; echo "birth dates rc=$?"; grep -iE "disagree|issues|filed|unchanged" "$R/idem-dob.out" | tail -4
IR run afldb_v2_i416idem_test -- $AFLDB_PYTHON tools/rebuild/fitzroy/validate_ladder_witness.py --label c2-2026-final-ladder-v1 --compare \
  > "$R/idem-ladder.out" 2>&1; echo "ladder compare rc=$?"; grep -E "spoon|FAIL|passed|failed" "$R/idem-ladder.out" | tail -5
M afldb_v2_i416idem_test idem
IR drop-db afldb_v2_i416idem_test --acknowledge-destroy afldb_v2_i416idem_test >/dev/null
echo "== 4 release-gates, shared, fresh copy of the bridged base"
copy $BASE afldb_v2_i416rg_test >/dev/null
vt afldb_v2_i416rg_test "$R/rg.json" tests/integration/release-gates.test.ts > "$R/rg.log" 2>&1; echo "vitest rc=$?"; summ "$R/rg.json" release-gates
IR drop-db afldb_v2_i416rg_test --acknowledge-destroy afldb_v2_i416rg_test >/dev/null
echo "== 5 F-007: dob-enrichment-issues then release-gates on one copy; the open dob_conflict rows unchanged"
copy $BASE afldb_v2_i416f7_test >/dev/null; M afldb_v2_i416f7_test f7-before
vt afldb_v2_i416f7_test "$R/f7-dob.json" tests/integration/dob-enrichment-issues.test.ts > "$R/f7-dob.log" 2>&1; echo "vitest rc=$?"; summ "$R/f7-dob.json" dob-enrichment-issues
vt afldb_v2_i416f7_test "$R/f7-rg.json" tests/integration/release-gates.test.ts > "$R/f7-rg.log" 2>&1; echo "vitest rc=$?"; summ "$R/f7-rg.json" release-gates-after-dob
M afldb_v2_i416f7_test f7-after
node -e 'const f=(p)=>JSON.stringify(JSON.parse(require("fs").readFileSync(p,"utf8")).dob_issues);console.log("F-007 dob_conflict rows identical:", f(process.argv[1])===f(process.argv[2]))' "$R/measure-f7-before.json" "$R/measure-f7-after.json"
IR drop-db afldb_v2_i416f7_test --acknowledge-destroy afldb_v2_i416f7_test >/dev/null
echo "== 6 F-002: draftguru-import (+ admin-draft, draft-linkage) then release-gates on one copy; backlog issue counts unchanged"
copy $BASE afldb_v2_i416f2_test >/dev/null; M afldb_v2_i416f2_test f2-before
vt afldb_v2_i416f2_test "$R/f2-dg.json" tests/integration/draftguru-import.test.ts tests/integration/admin-draft.test.ts tests/integration/draft-linkage.test.ts > "$R/f2-dg.log" 2>&1; echo "vitest rc=$?"; summ "$R/f2-dg.json" draftguru-import+admin-draft+draft-linkage
vt afldb_v2_i416f2_test "$R/f2-rg.json" tests/integration/release-gates.test.ts > "$R/f2-rg.log" 2>&1; echo "vitest rc=$?"; summ "$R/f2-rg.json" release-gates-after-draft
M afldb_v2_i416f2_test f2-after
node -e 'const f=(p)=>JSON.stringify(JSON.parse(require("fs").readFileSync(p,"utf8")).backlog_issues);console.log("F-002 backlog issue counts identical:", f(process.argv[1])===f(process.argv[2]))' "$R/measure-f2-before.json" "$R/measure-f2-after.json"
IR drop-db afldb_v2_i416f2_test --acknowledge-destroy afldb_v2_i416f2_test >/dev/null
IR drop-db afldb_v2_i416unb_test --acknowledge-destroy afldb_v2_i416unb_test >/dev/null
echo "git status (must be empty):"; git status --porcelain
echo VALIDATE-DONE
