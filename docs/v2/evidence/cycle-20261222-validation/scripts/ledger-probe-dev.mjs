// Mirrors deploy/release.mjs checkCandidateLedger inputs (git ls-tree + git show of the profile at the revision) and
// prints the status release.mjs would record for a development build/adopt of this revision. Read-only.
import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";
const [checkout, rev] = process.argv.slice(2);
const m = await import(pathToFileURL(checkout + "/deploy/release.mjs").href);
const ls = execFileSync("git", ["-C", checkout, "ls-tree", "--name-only", "-r", rev, "--", "src/db/migrations"], { encoding: "utf8" });
const names = m.migrationNamesFromPaths(ls.split("\n").filter(Boolean));
const prof = execFileSync("git", ["-C", checkout, "show", `${rev}:${m.LEDGER_PROFILE_PATH}`], { encoding: "utf8" });
const r = m.candidateLedgerProblems(prof, names);
const status = r.problems.length ? "incompatible" : r.legacy ? "legacy" : "ok";
console.log(JSON.stringify({ revision: rev, treeMigrations: names.length, lastTree: names.at(-1), status, problems: r.problems, ledger: r.ledger }, null, 1));
