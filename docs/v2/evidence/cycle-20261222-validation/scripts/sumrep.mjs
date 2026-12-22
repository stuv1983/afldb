import { readFileSync } from "node:fs";
const r = JSON.parse(readFileSync(process.argv[2], "utf8"));
const failedFiles = r.testResults.filter(f => f.status === "failed").map(f => f.name.replace(/.*\/src\//, "") + (f.message ? " :: " + f.message.split("\n")[0].slice(0, 200) : ""));
const skips = {};
for (const f of r.testResults) for (const a of f.assertionResults) if (a.status === "pending" || a.status === "skipped" || a.status === "todo") { const k = f.name.replace(/.*\/src\//, ""); (skips[k] ??= []).push(a.title.slice(0, 140)); }
const failed = [];
for (const f of r.testResults) for (const a of f.assertionResults) if (a.status === "failed") failed.push(f.name.replace(/.*\/src\//, "") + " :: " + a.fullName.slice(0, 160));
console.log(JSON.stringify({ files: r.numTotalTestSuites, fileResults: r.testResults.length, passed: r.numPassedTests, failed: r.numFailedTests, skipped: r.numPendingTests, todo: r.numTodoTests, total: r.numTotalTests, failedFileCount: failedFiles.length, success: r.success, failedFiles, failedTests: failed, skipsByFile: Object.fromEntries(Object.entries(skips).map(([k, v]) => [k, { n: v.length, titles: v }])) }, null, 1));
