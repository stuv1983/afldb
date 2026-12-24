# AFLDB-ISSUE-362: security remediation, cycle of 24 Dec 2026 (b)

Owner instruction of 24 Dec 2026 (b), section 3. No file here contains a digest, an address, a credential or a DSN.

| Item | Document | State |
|---|---|---|
| D-362-1 allowlist | [ALLOWLIST-REVIEW.md](ALLOWLIST-REVIEW.md) | documented; no entry added or changed |
| D-362-2 redaction B1, B2, B3 | [REDACTION.md](REDACTION.md) | done on the branch, 13 files beyond Appendix A disclosed. B4 and B5 not touched, and some of the same values remain there |
| D-362-3 ISSUE-408 verify step | [packet r2](../../issue-404-406-20261220/data-repair/r2/README.md), [rehearsal](packet-r2/rehearsal.txt) | written, rehearsed on synthetic data; needs independent review; not run on DEV or production |
| D-362-4 history | [HISTORY-REMEDIATION.md](HISTORY-REMEDIATION.md) | decision packet only; nothing rewritten, no one contacted |
| D-362-5 admin verification | [ADMIN-VERIFICATION.md](ADMIN-VERIFICATION.md) | guidance for the owner; nothing tested, changed or rotated |
| Commit identity | [ADMIN-VERIFICATION.md](ADMIN-VERIFICATION.md), last section | set for this repository by the coordinator |

## Reviewer commands (run at the repository root)

| Check | Command | Expected |
|---|---|---|
| Only the listed lines changed, only by the marker, and no removed value is left undeclared anywhere in the tree | `node docs/v2/evidence/cycle-20261224b/362/redaction/redact.mjs --verify 5ef8bff7` | `VERIFY: PASS`, 144 files, 466 lines, exit 0 |
| Redaction is idempotent | the same script with `--dry-run` | 0 changes |
| Baseline only shrank | `node docs/v2/evidence/cycle-20261224b/362/redaction/baseline-subset.mjs 5ef8bff7 HEAD` | STRICT SUBSET: PASS |
| No new finding | `npm run evidence:check -- --range origin/main..HEAD` | PASS, 0 new (`merge:ready` also WARNs that the baseline changed) |
| Checker and allowlist untouched | `git diff --stat 5ef8bff7 HEAD -- tools/dev/evidence-check.mjs tools/dev/evidence-check-allowlist.json` | empty |
| r2 files are the pinned ones | `cd docs/v2/evidence/issue-404-406-20261220/data-repair/r2 && sha256sum -c SHA256SUMS` | 9 OK |
| r2 SQL keeps the fingerprints | `diff ../01-hof-verify.sql 01-hof-verify-r2.sql` and the coach pair, in the same directory | no change inside an `md5(...)` expression; the HOF file gains three `chk` counts |
| Old verify and apply files untouched | `git diff --stat 5ef8bff7 HEAD -- 'docs/v2/evidence/issue-404-406-20261220/data-repair/*.sql' ':!docs/v2/evidence/issue-404-406-20261220/data-repair/r2/'` | empty |
