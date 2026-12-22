# ISSUE-350 — the 16 never-committed logs: relevance, sensitivity and retention recommendation (overnight 22–23 Dec 2026)

Read-only review; nothing moved, renamed, committed or deleted. Location: worktree `D:\dev\afldb-issue-350` (HEAD
`e440dad5`), directory `docs/v2/evidence/issue350-opening-20261221/`. They are git-ignored (`*.log`, plus `g0-step9.sh`
under the ignored `logs/` dir), and the COMMITTED `SHA256SUMS` of that evidence directory lists all 16, so the committed
record cannot be verified from the repository alone.

## Integrity (re-verified 22 Dec 22:40 AEDT)
All 16 present; every sha256 equals its `SHA256SUMS` entry (MATCH 16/16).

| File | Bytes | Relevance |
|---|---|---|
| logs/prepare-20261221.log | 15,045 | capture → restore → sealed evidence assembly (dump sha256 `f9f3cec3…`, restore evidence `e9dc147b…`, backup.json `e6fc4600…`) — **unique primary evidence** of the I350 preparation |
| logs/approve-20261221.log | 1,686 | O-11 approval step output — primary |
| logs/apply-20261221.log | 1,772 | the one production apply — **primary** |
| logs/accept-20261221.log | 813 | acceptance — primary |
| logs/g0-step9-20261221.log + logs/g0-step9.sh | 6,339 + 1,103 | G0 step 9 (2/2 workers) and the exact script run — primary |
| logs/g0b-liveness-20261221.log | 294 | ISSUE-332 G0b liveness 694/698 (4 missing 7 Dec hours) — primary for 332 |
| logs/health-20261221.log | 1,065 | post-apply health — supporting |
| run/prod-logs/{capture,plan-1,apply-1,apply-wrapper,verify-1,state-1..3}.log | 216–4,024 | wrapper-side production stage logs — primary |

## Sensitivity scan
Patterns searched: password/passwd/secret/token/bearer/PGPASSWORD/TOTP/cookie/session/api key/private-key headers and
any `scheme://user:pass@` DSN — **no match**. No e-mail addresses (only the unit name `postgresql@16-main.service`). IPs
only `127.0.0.1`/`0.0.0.0` (loopback listeners). Environment-like lines are only `CAPTURE_DIR=`/`RUN_DIR=` paths. Content
otherwise: production and DEV filesystem paths, unit names, PIDs, loopback ports, disposable database names and sha256
digests — the same class of information already committed (e.g. `tools/v2/gap029-ops/profile.production.env`, the
committed I350 README). Assessment: **not sensitive** beyond what is already in the repository; no sanitisation needed.

## Recommendation (owner decides; nothing done)
- **R-350-L1 (recommended): commit them unchanged** with `git add -f` at their recorded paths on a records branch, so the
  committed `SHA256SUMS` becomes verifiable in the repository (renaming to `.txt` would break the checksum paths). A
  final secret scan on the exact bytes is repeated at commit time. Then the `D:\dev\afldb-issue-350` worktree is no
  longer the only copy, and its removal can follow the 22 Dec cleanup recommendation.
- R-350-L2: archive them outside git (e.g. a tarball with its sha256 recorded in issues.md) and keep the worktree until
  the archive is verified.
- R-350-L3: declare them unnecessary — NOT recommended: they are the only primary logs of a production write.

Do not remove the worktree, the production backup, production lock/outcome files, the capture dump or the DEV restore
workspace until the owner rules (unchanged from the 22 Dec recommendation).
