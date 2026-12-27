# Open-issue register, cycle 27 Dec 2026 (owner sections 9, 16 and 19)

Base `main` `b5fcd051`; 25 open issues. Production was not contacted. Shared DEV was read only. No issue is proposed for closing or
reopening. "Stream" means another stream of this cycle owns the issue and its record supersedes the row.

**Found this cycle:** ISSUE-367 had one more public page that could show votes before they are accepted
([record](../367/README.md)). It is fixed on this branch. Nothing is exposed on DEV.

| Issue | Sev | State against `b5fcd051` | Done now | Still to be met | Waits on |
|---|---|---|---|---|---|
| **367** Brownlow vote readers | High | Earlier fixes on `main` and in CAND-M. The club comparison was missed | Missed reader fixed; the known raw readers pinned by a test; suites re-run; DEV checked | CAND-M sitting rows 3, 4, 11, 14; then this fix in a later release, before the 2027 count | Production release |
| **332** 2027 season operations | Med | G0 to G0c met | Stream | G1 to G7 | Stream; dates from 17 Mar 2027 |
| **351** Release readiness | Med | CAND-M frozen; migrations on origin end at 120 | Stream | Stream | Owner; production |
| **352** Backup and off-host copy | Med | Scheduled copy and restore proof in place | Stream | D-HO-7 at R7 | On or after 7 Jan 2027 |
| **357** ISR cache limits | Med | Phase A window ended 20 Dec | Owner-host log: 496 of 496 hourly samples OK to 26 Dec 20:47Z, no new gap ([output](357-disk-status-20261227.txt)). The page cache grew from 14,428 to 14,995 files and from 915 to 942 MiB since 25 Dec; 37.8 GiB free | The production journal read, then Phase B | Owner: one read, any time ([packet](../../cycle-20261223b/open-issues/357-PHASE-A-ASSESSMENT-PACKET.md)) |
| **376** Award fan-out | Med | Fix on `main` and in CAND-M; both fix commits are ancestors of both | Suites re-run with 367 | Row 10 check 4 and S9 | The CAND-M release |
| **419** Discrepancy admin path | Med | On `main` and DEV | Stream | First use on DEV; production steps | Stream |
| **428** DEV host reboots | Med | Host gate merged | Stream | One gated reboot night | Stream |
| **429** Cross-round fixture links | Med | Rules on `main` match the owner's decision | Decision recorded and checked; warning names both meetings; comments corrected ([record](../429/README.md)) | Production release | A release before the first 2027 fixture settle there |
| **430** Beta gate query string | Med | On `main` and DEV | Stream | Stream | Stream |
| **432** Withdrawn or replaced fixture | Med | Local branch `claude/c24b-432-schema` only (migration 121) | Trial merge: 3 files conflicted before this cycle, 4 after; merge notes below | Push, merge, release | After the CAND-M release (B21) |
| **439, 440, 441** | see ledger | Opened last cycle | Stream | Stream | Stream |
| **362** Auth and log hygiene | Low | Prevention merged | Stream | R5 log disposal | 7 Jan 2027 |
| **383** Bears best-and-fairest label | Low | Code in CAND-M; the step was rehearsed on 23 Dec | Its import and award suites re-run | The production step, its reload, the page check | The CAND-M release; OD-9 |
| **384** First-kick-goal round link | Low | Fix on `main` and DEV, not in CAND-M; the change is one commit, `94a16c48` | Rehearsed again on CAND-M in a scratch tree (Tests) | That release, then the reload | Live before Wed 17 Mar 2027; OD-9 |
| **405** Site-design activation | Low | Classic LIVE, three designs READY | Operator card brought up to date; stored value read as `classic` | A1 to A8 | Separate authorisation |
| **406** Keyboard focus | Low | Main fixes on DEV | The three LOW review findings fixed, with a new keyboard lane ([record](../406/README.md)) | NVDA with Firefox; Safari on a device | A person |
| **408** Historical corrections | Low | Packets unchanged; verify r2 passes `sha256sum -c` (9 of 9) | Checked | Run on production with a fresh backup | The CAND-M release; approval |
| **414** Rehearsal guard | Low | Node 22 only | Nothing to do | Requalify before leaving Node 22 | That decision |
| **425** Narrow `afldb_app` reads | Low | Local branch only (its own migration 121) | Trial merge with this branch: clean | Merge, DEV gate login | After the CAND-M release (B21); OD-12 |
| **426** Birth-date rows | Low | Procedure merged | Stream | Stream | Stream |
| **431** Void a replaced fixture | Low | Replaced by 432 | None | Closes with 432 | ISSUE-432 |
| **436** First VACUUM after a rebuild | Low | Steps merged | Stream | Stream | Stream |

Not in the open list, checked because the brief names them: **350** is RESOLVED (22 Dec 2026, G0c passed) and nothing found contradicts it.
**410** is RESOLVED; production still owes the release ([record](../410/README.md)). **433** is RESOLVED (25 Dec, merge-scoped), but
`b5fcd051` did not do what the owner has now approved; this branch does ([record](../433/OWNER-DECISION.md)), and production still
owes a release before the first 2027 fixture settle there.

## Notes

- **425 and 432 both carry a migration numbered 121.** Whichever merges second must be renumbered and rehearsed again.
- **432, more for its merge list.** This cycle's ISSUE-433 change adds: a held record has `faults` (a list) instead of `cause`;
  `describeIsolated` returns a list; two new codes, `venue_to_be_confirmed` and `record_malformed`; `feedRefusals` now also refuses a
  snapshot from the future, so the branch's own early refusal block must not repeat it. `src/db/queries/admin-fixtures.ts` now
  conflicts too, because `readSeasonIdentity` also returns the fixtures.
- **384, B-1 (owner's choice, not blocking).** If one of the games of Round 1 in 2027 is postponed, the loaded rounds contradict the
  declared round table, and that season's links stay empty until it is resolved. Keep this (recommended: empty is safe and visible)
  or let the declaration decide.

## Tests

Host `streamanator`, Node 22.23.2. "Skipped" is not a pass.

| What | Revision | Result |
|---|---|---|
| ISSUE-384 on CAND-M: `94a16c48` applied to `3439bb3f` in a scratch tree (2 files), not committed; typecheck | CAND-M + 384 | exit 0 |
| The same; DB-free suite | CAND-M + 384 | 14,630 passed, 0 failed, 24 skipped; exit 0 |

The scratch tree used this branch's installed packages. Its lock file differs from CAND-M only by the development package `@axe-core/playwright`.
The 24 skips: `special-records-replay-parity` 19 (the whole file), `v2-brownlow-production-correction` 2, `db-test-rebuild` 1, `fitzroy-core-import` 1, `external-grids-import` 1. They were not run.

| This branch | Revision | Result |
|---|---|---|
| Typecheck; lint gate | `82a6b6c1` | exit 0; exit 0 (338 known errors, limit 338) |
| DB-free suite | `82a6b6c1` | 15,253 passed, **1 failed**, 25 skipped; exit 1. See below |
| `public-fixtures`, `admin-fixtures`, `settle-afl-api-fixtures`, `v2-fixture-writer` | `82a6b6c1` | 196 passed, **1 failed**; exit 1. See below |
| `v2-fixture-writer` with the corrected test | last code commit | 119 passed, 0 failed, 0 skipped; exit 0 |
| Brownlow, awards, club comparison: 11 files (367, 376, 383) | `82a6b6c1` | 393 passed, 0 failed, 5 skipped; exit 0. The 4 `brownlow-pending-populated` tests and 1 of `special-records-lifecycle` were not run |
| Control: the new 367 test against the reader of `b5fcd051` | `82a6b6c1`, one file changed | 1 failed, 17 passed, as it must |
| `npm run test:admin-components` (Windows, Chromium and Firefox) | same code | 10 passed, 0 failed; exit 0 |

**The two failures.**

- *DB-free:* "the provider/match namespace is absent from every tracked AFL API data file" went over its 30 s limit. It reads every text file under
  `data/`; the workspace had 724 there because the ignored source snapshots were copied in, and 75 are tracked. Alone it timed out again (host load
  about 10); with a 400 s limit it passed in 36 s. The limit in the repository is not changed.
- *Exit status (ISSUE-433 L-5):* a defect of the new test. The command refuses a match id that is not `CD_M` and digits, and the test used the
  suite's marked ids. The test now writes ids of the right form, and its assertions are the same. The product code was not changed.

After `82a6b6c1` only that test file and records changed; typecheck and lint gate were run again (Windows, exit 0), the DB-free suite was not. The database was a
disposable cluster with `fsync`, `synchronous_commit` and `full_page_writes` off. No timing or durability is claimed.

### After review rev-register and the merge of `main` `ecb195e3`

| What | Revision | Result |
|---|---|---|
| Typecheck; lint gate | `103ffb90` | exit 0; exit 0 |
| DB-free suite | `103ffb90` | 15,317 passed, **1 failed**, 25 skipped; exit 1. A 60 s limit in `v2-module-boundaries`; that file alone: 54 passed, exit 0 (the test took 2.4 s) |
| `v2-fixture-writer` | `103ffb90` | 119 passed, 0 failed; exit 0 |
| `public-fixtures`, `admin-fixtures`, `settle-afl-api-fixtures`, `brownlow-pending-projection`, `club-comparison`, `club-comparison-route` | `36c3170b` | 198 passed, 0 failed |

At `36c3170b` the writer suite had 1 failure: the new case for "every remaining game is malformed" left the Grand Final usable. The test data was corrected. An earlier
DB-free run there had 20 failures in 4 files (`draftguru-acquisition`, `draftguru-import`, `fitzroy-core-import`, `coach-reconciliation`), because the source snapshots were not in the workspace. With them, all 20 passed.
`main` was merged again after this (PRs #171 and #172: archive tool and integration runner; the only conflict was in `docs/testing.md`, where both sections are kept).
