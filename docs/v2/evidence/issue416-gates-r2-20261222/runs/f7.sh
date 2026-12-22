#!/usr/bin/env bash
# ISSUE-416 r2 validation on the rebuilt template and bridged base. Disposable copies only; no DSN on any command line.
set -u
LBL=${LBL:?label}
source /mnt/ssd/afldb-i416r2-20261222T0620Z/env.sh
RB=afldb_v2_rb_${LBL}_test BASE=afldb_v2_${LBL}base_test
R=$W/runs/f7-$LBL; mkdir -p "$R"
M() { IR run "$1" -- node "$W/measure.mjs" > "$R/measure-$2.json" 2>"$R/measure-$2.err"; echo "-- measure $2"; node -e '
  const m = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8"));
  console.log(JSON.stringify({draft: m.draft, issues: m.backlog_issues, sets: m.backlog_set_violations, res: m.backlog_resolutions,
    dob: m.dob, dob_players: m.dob_issues.map((d) => d.player + ":" + d.dob + ":" + Object.keys(d.details.disputed_by).join("+")),
    spoons: m.spoons, staging: m.staging_team_seasons}));' "$R/measure-$2.json"; }
git pull -q --ff-only && echo "head $(git log -1 --format=%H)"
echo "== 5 F-007: dob-enrichment-issues then release-gates on one copy; the open dob_conflict rows unchanged"
copy $BASE afldb_v2_i416f7_test >/dev/null; M afldb_v2_i416f7_test f7-before
vt afldb_v2_i416f7_test "$R/f7-dob.json" tests/integration/dob-enrichment-issues.test.ts > "$R/f7-dob.log" 2>&1; echo "vitest rc=$?"; summ "$R/f7-dob.json" dob-enrichment-issues
vt afldb_v2_i416f7_test "$R/f7-rg.json" tests/integration/release-gates.test.ts > "$R/f7-rg.log" 2>&1; echo "vitest rc=$?"; summ "$R/f7-rg.json" release-gates-after-dob
M afldb_v2_i416f7_test f7-after
node -e 'const f=(p)=>JSON.stringify(JSON.parse(require("fs").readFileSync(p,"utf8")).dob_issues);console.log("F-007 dob_conflict rows identical:", f(process.argv[1])===f(process.argv[2]))' "$R/measure-f7-before.json" "$R/measure-f7-after.json"
IR drop-db afldb_v2_i416f7_test --acknowledge-destroy afldb_v2_i416f7_test >/dev/null
echo F7-DONE
