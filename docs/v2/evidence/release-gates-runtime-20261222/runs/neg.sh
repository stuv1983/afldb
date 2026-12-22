#!/usr/bin/env bash
# Committed negative controls: one disposable copy of the seeded base per corruption, release-gates on it, then drop it.
set -u
source /mnt/ssd/afldb-c1222-gates-20261222T0135Z/in/env.sh
cd "$W/src"
mkdir -p "$W/reports/neg"
summary="$W/reports/neg/summary.txt"; : > "$summary"
for s in "$@"; do
  db=afldb_v2_c1222g_neg_${s}_test
  copy "$db" > "$W/logs/neg-$s.log" 2>&1
  IR run "$db" -- node "$W/in/corrupt.mjs" "$W/src" "$s" >> "$W/logs/neg-$s.log" 2>&1; c=$?
  vt "$db" "$W/reports/neg/$s.json" tests/integration/release-gates.test.ts >> "$W/logs/neg-$s.log" 2>&1; v=$?
  node -e '
    const r = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8"));
    const t = r.testResults.flatMap((f) => f.assertionResults);
    const failed = t.filter((a) => a.status === "failed").map((a) => a.ancestorTitles.slice(-1)[0] + " > " + a.title);
    console.log(`${process.argv[2]}: corrupt exit ${process.argv[3]}, vitest exit ${process.argv[4]}, passed ${r.numPassedTests}, failed ${r.numFailedTests}, skipped ${r.numPendingTests}`);
    for (const f of failed) console.log("  FAILED " + f);
    for (const a of t.filter((a) => a.status === "failed")) console.log("    " + (a.failureMessages[0] || "").split("\n").slice(0, 3).join(" / ").replace(/\x1b\[[0-9;]*m/g, "").slice(0, 400));
  ' "$W/reports/neg/$s.json" "$s" "$c" "$v" >> "$summary"
  IR drop-db "$db" --acknowledge-destroy "$db" >> "$W/logs/neg-$s.log" 2>&1
done
cat "$summary"
