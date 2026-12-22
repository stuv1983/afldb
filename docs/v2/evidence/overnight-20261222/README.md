# Overnight cycle 22–23 Dec 2026 — evidence index

Owner-authorised unattended cycle. Coordinator records and stream evidence; each subdirectory has its own README or
report. Paths written as `D:\tmp\overnight-20261222\…` in stream returns refer to the workstation copy of the cycle
directory; the material relied on by the repository records is committed here.

| Directory | Content |
|---|---|
| `coord/` | `PROD-LEDGER.md` — the one owner-authorised read-only production session (ISSUE-351 §3B, 22 Dec 22:27 AEDT): serving release, `migrationHead`, database identity, ledger and names digest, all MATCH; `PROD-LEDGER-RAW.txt` (redacted output) and `prod-ledger-ro.sh` (the exact script fed on stdin). `CANDM-REVIEW-CONSOLIDATED.md` — consolidated independent CAND-M release review. |
| `review/B1`, `B2`, `B3` | The three independent CAND-M release reviews (tooling/migrations/matrix; application; site designs): `REVIEW.md` and coverage `MATRIX.csv`. |
| `review/RA` | Independent review of the ISSUE-351 release pack: round 1 (`REVIEW.md`, ACCEPT-WITH-FIXES) and round 2 (`REVIEW-R2.md`, ACCEPT). |
| `351/` | ISSUE-351 release preparation pack (checklist, D-R2 options, release pack, schedule, owner decisions). |
| `V/` | Stream V: clean CAND-M `3439bb3f` validation (RETURN, VALIDATION, trimmed logs and reports, lifecycle 45/45). Sitting condition 4. |
| `review/RC`, `RD`, `RE`, `RF`, `R414` | Independent reviews of the overnight implementations: RC ISSUE-417/418, RD ISSUE-411, RE ISSUE-419, RF ISSUE-407/384/420/406 (rounds 1-3), R414 ISSUE-414 Candidate B (rounds 1-2). |
| `384/`, `406/`, `407/`, `411/`, `417/`, `418/`, `419/`, `420/` | Per-issue implementation evidence, merged with each PR (#100-#109). |
| `MORNING-REPORT.md` | The coordinator's consolidated owner report for the cycle (24 sections, owner action checklist first). |
