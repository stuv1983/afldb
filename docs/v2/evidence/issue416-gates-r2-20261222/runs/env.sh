# ISSUE-416 r2 shared environment (source me). No DSN anywhere: isolated-pg supplies them inside `run`.
W=/mnt/ssd/afldb-i416r2-20261222T0620Z
cd "$W/src"
export PATH=$HOME/.nvm/versions/node/v22.23.2/bin:$PATH
export AFLDB_V2_PG_ROOT=$W-pg AFLDB_V2_PG_PORT=55741 AFLDB_V2_PG_BIN=/usr/lib/postgresql/16/bin
export AFLDB_PYTHON=$W/src/.venv/bin/python AFLDB_REBUILD_CAPTURE_ROOT=$W/capture-root
unset NODE_OPTIONS NODE_PATH AFLDB_TEST_PER_FILE_DB_PREFIX
IR() { node --import tsx tools/v2/isolated-pg.ts "$@"; }
copy() { IR create-db "$2" --template "$1"; }
# vt <db> <report.json> <files...>: shared-mode vitest on <db> with the bridge child, JSON report
vt() { local db=$1 rep=$2; shift 2; IR run "$db" -- env AFLDB_DRAFTGURU_BRIDGE=$W/bridge/child-$LBL.json \
  node node_modules/vitest/vitest.mjs run "$@" --reporter=default --reporter=json --outputFile.json="$rep"; }
summ() { node -e '
  const r = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8"));
  const t = r.testResults.flatMap((f) => f.assertionResults);
  console.log(`${process.argv[2]}: passed ${r.numPassedTests}, failed ${r.numFailedTests}, skipped ${r.numPendingTests}, total ${r.numTotalTests}`);
  for (const a of t.filter((a) => a.status === "failed")) console.log("  FAILED " + a.ancestorTitles.slice(-1)[0] + " > " + a.title + "\n    " + (a.failureMessages[0] || "").split("\n").slice(0, 2).join(" / ").replace(/\x1b\[[0-9;]*m/g, "").slice(0, 360));
  for (const a of t.filter((a) => a.status === "pending" || a.status === "skipped")) console.log("  SKIPPED " + a.title);
' "$1" "$2"; }
