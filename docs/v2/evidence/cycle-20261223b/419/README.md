# ISSUE-419 branch validation, cycle 23 Dec 2026 (b), stream Q

Linux (streamanator, Node v22.23.2), isolated PostgreSQL 16 on 127.0.0.1:55810, copies of the stream Q 119+120 base.
Heads are the original claude/c23b-419 commits; on claude/c23b-419b the same trees are 517331bd = 51bb3132 and
a0792de9 = 1d65867c (cherry-picked unchanged; src, tests and tools trees identical). Logs and reports are copied from `/mnt/ssd/afldb-cycle-20261223b/Q/evidence/`.

| Step | Head | Result | Evidence |
|---|---|---|---|
| Focused integration r2 (6 files: draftguru-import, dob-enrichment-issues, admin-draft, draft-linkage, release-gates, privileges), per-file DBs | 517331bd | exit 1: 266 passed, 1 failed, 0 skipped (267); 2 files failed | `logs/pf-run-r2.log`, `reports/integration-r2.json` |
| Focused re-run r3 (dob-enrichment-issues, draftguru-import) after the test fix | a0792de9 | exit 0: 67 passed, 0 failed, 0 skipped | `logs/pf-run-r3.log`, `reports/integration-r3.json` |
| Re-run r4 of dob-enrichment-issues after review RQ LOW-1 (collision test try/finally), branch claude/c23b-419b | 9b524a46 | exit 0: 32 passed, 0 failed, 0 skipped | `logs/pf-run-r4.log`, `reports/integration-r4.json` |
| Typecheck | 517331bd | exit 0 | `checks.txt`, `logs/typecheck-r1.log` |
| lint:gate | 517331bd | exit 0 (ratchet 338 in 43 = baseline) | `logs/lintgate-r1.log` |
| Full DB-free suite | 517331bd | exit 0: 14,793 passed, 0 failed, 24 skipped (14,817); 220 files passed, 1 skipped | `logs/unit-r1.log`, `reports/unit-r1-summary.json` |
| Receipts | 517331bd | exit 0 (7 passed) | `logs/rc-run-r1.log`, `reports/receipts-r1.json` |
| Production build b1 | 517331bd | exit 1: prerender `/clubs/adelaide` statement timeout under host load (unrelated route; build not used) | `logs/br-build.log` |
| Production build b2, after ANALYZE of the copy | a0792de9 | exit 0, 1520/1520 static pages | `logs/br-build-b2.log` |
| UI capture on 127.0.0.1:3711, 1440 and 390 px | a0792de9 | exit 0; console errors 0; off-host requests 0 | `ui/`, `app.txt` |

Failures in r2, both investigated:

- `dob-enrichment-issues.test.ts`, the new NULL-evidence case (added in 517331bd): postgres.js serialises a parameter the
  server infers as `jsonb` with `JSON.stringify`, so the JSON text arrived as a jsonb string and `disputed_by` had no
  assertions. Fixed in the test only (`$1::text::jsonb`), commit a0792de9; product code unchanged; r3 passes.
- `draftguru-import.test.ts`, "DraftGuru reload guard, AFLDB-ISSUE-348": `canceling statement due to statement timeout`
  in the `afterAll` cleanup `DELETE FROM import_batches` while three heavy jobs shared the host. Not touched by this branch;
  it passed 35/35 in r3.

UI capture notes: the whitespace-only reason is refused ("A resolution reason is required. Nothing was changed."); the
birth-date accept leaves the open list, shows ACCEPTED with history, and reopen creates a new open issue naming its origin
(reopened marker and origin text present at both widths; layout fit PASS at both widths). The DraftGuru backlog accept
logged `TIMEOUT` because the capture script's locator was `tbody...first()`, which re-matches the next backlog row once the
accepted one leaves; the copy shows the decision was recorded (adjudication 2 `accepted`, data issue 3 resolved
`accepted: ...`, audit `data_issue.accepted` x2). That is a capture-script defect, not a product defect. `admin.json`
(synthetic fixture credentials) is excluded.
