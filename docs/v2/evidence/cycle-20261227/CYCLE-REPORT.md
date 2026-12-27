# AFLDB development cycle, 27 December 2026 (c1227): report

Cycle under the owner's two instructions of 27 December 2026. **Production was not contacted.** CAND-M `3439bb3f` (the ISSUE-351 release candidate) is
unchanged, and nothing merged in this cycle is in it. Sources: the stream returns and reviews, checked against the merged repository. Times are UTC;
dates of owner decisions are Melbourne dates.

**Status: DRAFT.** The consolidated validation (TODO-V) and the DEV deployment (TODO-D) have no result yet. Nothing below claims one.

## 1. Summary

- **Fifteen PRs** (#164 to #178), each independently reviewed. No migration merged; `main` ends at 120. No package lock change.
- **ISSUE-439 and ISSUE-440 are resolved,** merge-scoped. **ISSUE-441 is fixed and merged,** open until DEV shows it. Four new issues: 442 (Medium), 443, 444 and 445 (Low). Open issues: 25 to 27.
- **ISSUE-332:** the 2026 season needs 79 manual steps with the new workflow, against a computed 231. Owner acceptance and a production release are still needed before 17 March 2027.
- **ISSUE-351 is still NOT READY.** The owner buys nothing for backups. No backup policy is adopted and no additional risk is accepted.
- **ISSUE-367 (High):** one more public page could have shown Brownlow votes before their count is accepted. Fixed on `main`; not in CAND-M.
- **Tests:** one integration command for all 11 database profiles, and the browser suite passes in all four site designs.

## 2. Revisions

| | Start | End |
|---|---|---|
| `origin/main` | `b5fcd0516cd7d2d546c6a18b120346289f832865` (PR #163) | `8a308a86a2b865201e0c41f4aee976ed4db3b8f5` (PR #178), before the records PR; the validation candidate |
| DEV release | `ef78be21cfed-269cml85JbJifzk4IrNIR` (rollback `a654b3836a3d-mDnU2GK8vzyCLKgdwG1p2`) | TODO-D |
| DEV migration ledger; design | 120; Classic | TODO-D |
| CAND-M | `3439bb3f` | `3439bb3f` |

`b5fcd051..8a308a86` changes 309 files. Under `deploy/`: the new `afldb-archive*` units, the new production log patch (neither installed) and `afldb-settle-afl-api.sh`.

## 3. Pull requests

The merged head is the merge's second parent. Counts are CRIT / HIGH / MED / LOW, INFO left out. "MWF" is MERGE-WITH-FIXES. Reviews are internal; none is Astra's.

| PR | Issue and scope | Merged head | Merge | Review, last round |
|---|---|---|---|---|
| #164 | 351, 352, 428: backup options, one host plan | `2f03988dee61441112fcfbb947e51d1f52a0bda4` | `e60728bb` | round 3 MERGE, 0/0/0/0 |
| #165 | 351, 352: decision paper without purchases | `70cf1616140eac6c3f8788795299b4e19833b1b9` | `c574f235` | round 2 MERGE, 0/0/0/4 (round 1 had 2 HIGH) |
| #166 | 351: correction of that paper | `f44e25a8c8bc49f57dd8bf8e69d5f7cd9207d96f` | `93ed8955` | MERGE, 0/0/0/0 |
| #167 | 440; 436 runbook section | `d6158a19730831f34324960d742cccb420d290ca` | `64011110` | MWF, 0/0/0/5, text (a) |
| #168 | 441 | `a7c1adc07685ca22febe6f3714e0d691cc92d02a` | `3aaf9302` | MERGE, 0/0/0/1 |
| #169 | 332 | `d5528a29f08b003938d961430a5ce5e5677019b3` | `38cc768f` | round 2 MERGE, 0/0/0/1 |
| #170 | 351 readiness, rehearsals, OD-11 | `276a7efd1a1b203c9e91a5a102a939f3ad8c4b73` | `ecb195e3` | round 3 MERGE, 0/0/0/0 |
| #171 | 352 archive tool | `cdd439f403f5f5dd3cd3967ceac6e766c3ae4f6d` | `997d3dea` | round 2 MERGE, 0/0/0/1 (round 1 had 1 HIGH) |
| #172 | one integration command | `bd925c6de49de933d73dd72c23b5483ddb8e4028` | `0d25c92c` | round 2 MERGE, 0/0/0/1 |
| #173 | 352 workstation copy | `b547a2dbff073fc3b308d2e34e8ee0512dd41a9f` | `049f73e0` | round 2 MWF, 0/0/0/2 (a) (round 1 had 1 HIGH) |
| #174 | 367, 406, 429, 433, register | `7f1c1e9ad200abc78eb87e1d014e935bfa1f5d19` | `e023bab6` | round 2 MERGE, 0/0/0/2 |
| #175 | browser suite, four designs | `da43bb33a2c69025d01ba0a9e05e4812a01a7777` | `65d01edf` | MERGE, 0/0/0/4 |
| #176 | 419, 426 | `ecc245f836bd0dffe388fc27b3fd0dd69f4978c1` | `9edcf430` | round 2 MERGE, 0/0/0/1 |
| #177 | 362, 430 | `fa4d1efd7794f85930cbe9ca100fb4a5f62ae747` | `74217c2f` | round 2 MERGE, 0/0/0/1 |
| #178 | 439 | `88b77717ac377a2fdcc4a60f3a0c8bfa29438fd7` | `8a308a86` | MWF, 0/0/1/2, wording (a) |

**(a) The merged head is later than the reviewed one:** #167 (reviewed at `294cf0f0`), #173 (`d8ff273d`) and #178 (`649ac781`). The fixes were read by the coordinator, not by the reviewer.

**Review findings left open:** ISSUE-444 (#169) and ISSUE-445 (#174, #175). Smaller ones, no issue opened: in `minimal` light the stronger rules are more visible than
the theme intends (#168); a database name used again under one label is not noticed by the integration command, which its documentation warns about (#172); a browser navigation of 5 to 15 s passes without a
message, and one production-parity check still expects Classic's dash (#175). When every game still to be played is malformed, even a single last one, the fixture settle
ends with exit 1 and leaves no entry in Admin > Fixtures (#174).

## 4. Owner decisions of 27 December 2026

| Decision | Owner's words | Record |
|---|---|---|
| ISSUE-429 | "Keep genuinely ambiguous same-home results unlinked." "Continue linking opposite-home results only where the existing verified identity rules establish a unique match." "Never guess between unresolved competing fixtures." | [429](429/OWNER-DECISION.md) |
| ISSUE-433 | "Hold only the affected fixture when its venue is explicitly To Be Confirmed." "Retain the current reviewed safety limits." Then, for the wider reading: "yes, hold back only the affected game", and for three more cases: "yes, hold back only the affected game in those too" | [433](433/OWNER-DECISION.md) |
| OD-11 (ISSUE-410) | "I accept the temporary production display behaviour from 1 January 2027 until a safely qualified production release containing ISSUE-410 is deployed." | [OD-11](351/OD-11-RECORD.md) |
| Backups | no purchase. "I have not yet accepted additional backup risk." | [readiness](351/RELEASE-READINESS.md) |

None of them authorises a production release.

## 5. Validation of the streams

Totals are passed / failed / skipped. "DB-free" is the full `npm run test:unit` on Linux, Node 22.23.2. Failed runs are included.

| PR | Check | Revision | Result | Exit |
|---|---|---|---|---|
| #167 | DB-free | `6ab7ada0` | 15,249 / 0 / 23 | 0 |
| #168 | DB-free (an earlier run was void: wrong Node version) | `0c38d388` | 15,258 / 0 / 26 | 0 |
| | field contrast, before; after, each of four designs | | 0 / **16**; 16 / 0 / 0 | **1**; 0 |
| #169 | DB-free, before the review fixes | `dafa8740` | 15,280 / 0 / 26 | 0 |
| | list confirmation, integration, after them | `b19629ac` | 9 / 0 / 0 | 0 |
| #170 | `d4p4`, ordinary containers; emulated machines | undated revision | 17 of 22, **FAIL**; 21 of 22, **FAIL** | see (b) |
| | `qbs-run`, emulated: first try; second | undated revision | **failed in the set-up**; 7 of 7 | not captured (b) |
| #171 | archive harness; PostgreSQL harness | `4169c191`; `7dba70ee` | 95 / 0 / 0; 15 / 0 / 0 | 0; 0 |
| #172 | `test:integration:all`, 11 of 11 profiles | `6378c801` | 8,069 / 0 / 13 | 0 |
| | DB-free | `bd925c6d` | 15,347 / **1** / 25 (c) | **1** |
| #173 | DB-free | `38258dd4` | 15,416 / **2** / 26 (c) | **1** |
| | `db-test-rebuild` alone; then the two tests alone, limit raised to 90 s | `38258dd4` | 1,220 / **1** / 1; 2 / 0 | **1**; 0 |
| #174 | DB-free | `82a6b6c1` | 15,253 / **1** / 25 (c) | **1** |
| | DB-free, after the review | `103ffb90` | 15,317 / **1** / 25 (c) | **1** |
| | four fixture suites; the corrected one again | `82a6b6c1`; `103ffb90` | 196 / **1** / 0, a fault of the new test; 119 / 0 / 0 | **1**; 0 |
| #175 | browser suite before: Classic; Footy Record; Stats Desk; Club Archive | `b5fcd051` | failed **1; 58; 56; 54** | **1** |
| | `test:e2e:designs --with-a11y`, each design | `bd2c5398` | 191 / 0 / 3, and accessibility 83 / 0 | 0 |
| | DB-free | `bd2c5398` | 15,272 / 0 / 25 | 0 |
| #176 | DB-free | `568b8e38` | 15,245 / **2** / 25: the checkout held links for snapshot files; the two test files with real files 208 / 0 | **1**; 0 |
| | `player-discrepancy-durability` | `75173717` | 34 / 0 / 0 | 0 |
| #177 | DB-free, before the review fixes | `bb980118` | 15,261 / 0 / 23 | 0 |
| | affected tests | `fa4d1efd` | 1,504 / 0 / 1 | 0 |
| #178 | DB-free | `2138d0da` | 15,243 / **3** / 25 (c) | **1** |
| | `draftguru-import`, whole file | `88b77717` | 44 / 0 / 0 | 0 |
| | race tests with the old importer | `b5fcd051` | 2 / **6** / 0, as intended | **1** |

- **(b)** Neither rehearsal is a pass of its committed form. Each `d4p4` scenario passed once, no run passed all 22. The one failure in emulated machines was a wait of 1 s instead of 0; a slow machine is the likely cause, not proven. Both are owed again at the dated revision.
- **(c)** Time limits of 30 or 60 s in tests that walk many files (`db-test-rebuild`, `v2-module-boundaries`), under load. Load is the likely cause, not proven. No limit was raised in the repository (ISSUE-445).
- **No clean full DB-free run exists** for the final heads of #169, #171, #172, #173, #174, #176, #177 and #178. The consolidated run has to supply it.
- **Never run before the merge:** the integration command on the merged code, and the new durability suite inside it.

## 6. Consolidated validation

**TODO-V.** Candidate `8a308a86a2b865201e0c41f4aee976ed4db3b8f5`. No result yet. To fill in: verdict; every lane with totals and its own exit code; every skip and refusal; what was not run.
Must include: DB-free on a quiet host, with and without the optional source root; `test:integration:all` on a new base; promotion survival (ISSUE-439 was not rehearsed through one); the four designs with accessibility; the new-player page in dark mode (ISSUE-332, ISSUE-441).

## 7. DEV deployment and rollback

**TODO-D.** Not deployed. To fill in: release id and rollback release; backup and restore check; exit codes and times; ledger and design; after-checks; then:

- ISSUE-441: the home search field and the admin note fields in dark mode on DEV; then resolve the issue.
- ISSUE-419: the release id for the first use. ISSUE-332, 367, 406, 430, 433 and 439: replace "On DEV: TODO-D" in `issues.md`, `IssuesIndex.md` and `CHANGELOG.md`.

## 8. Prepared, but not installed or activated

| Item | State |
|---|---|
| Backup archive tool and units; workstation copy (352) | not installed; the owner has not approved an installation |
| Gate amendment proposal (351) | unmerged branch, for review only; needs the owner's explicit approval |
| DEV host policy (428) | not installed |
| Proxy log patches for DEV and production (430) | not installed |
| Repository hooks for the commit-identity check (362) | not installed in the owner's clone |
| New-player list rule (332) | merged; the owner has not yet accepted it for use |
| ISSUE-419 first use | not done; DEV holds no decision |
| Site designs other than Classic (405) | not activated |

## 9. Open gates and production releases still owed

**Gates of the release (ISSUE-351):** **D-R2** (which rule applies to the off-host copy), **OD-1** (which backup policy the owner adopts) and **G0** (the gate's answer on the day) are all open.
OD-12, the dated revision, Astra's review and the sitting date are open too ([readiness](351/RELEASE-READINESS.md)). There is no release date.

| Issue | Owed to production | By |
|---|---|---|
| 410 | the release with the career display, then the check on a player page (OD-11-F1). It is in CAND-M | ends the acceptance of OD-11 |
| 429, 433 | PRs #142, #145, #149, #151, #156, #157 and #174, in a release after CAND-M | the first 2027 fixture settle there |
| 332 | PR #169, in a release after CAND-M | 17 March 2027 |
| 384 | its correction, in a release after CAND-M | 17 March 2027 |
| 367 | the CAND-M sitting; then PR #174 in a later release | the 2027 count, September 2027 |

## 10. Issues

**Resolved:** 439, 440. **Pending DEV deployment:** 441. **New:** 442 to 445. **Decision recorded, state unchanged:** 410 and 433 (resolved), 429 (open). The rest is in `issues.md`; the check of every open issue is in the [register](register/README.md).

**Open by severity:** High 1 (367); Medium 12 (332, 351, 352, 357, 376, 419, 428, 429, 430, 432, 441, 442); Low 14 (362, 383, 384, 405, 406, 408, 414, 425, 426, 431, 436, 443, 444, 445). Total 27.

## 11. Owner decisions still open, by urgency

| When | Issue | Decision |
|---|---|---|
| Now | 351, 352 | the backup policy ([paper](backup-zero/OWNER-DECISION-PAPER.md)); whether a spare computer exists; send Astra part 1; OD-12 |
| Now | 430, 428, 362 | the proxy packets; the attended DEV host installation; the hooks and the e-mail settings |
| Before 17 Mar 2027 | 332 | accept the list rule and the kept evidence (both recommended) |
| Before 17 Mar 2027 | 384 | the release with the correction; the reload |
| After the DEV deployment | 419 | two answers, then the first use |
| Before the first promotion | 436, 426 | runbook option A (recommended), B or C; the production count and export |
| When convenient | 430, 406, 357, 405 | one sign-in on DEV with a real code; the NVDA and Safari checks; the production journal read; A1 |

## 12. Deviations

- **#169:** the author once stopped a process selected by a name pattern, which the cycle's rules forbid. It could match only children of the author's own script.
- **#170:** the emulated rehearsals ran outside the shared job queue, at low priority and at most two at once, on the coordinator's instruction.
- **#176 and #178:** some focused runs were outside the queue. **#167:** two planned measurements were not run, to reduce usage.
- **DEV host:** 17 old DEV releases were deleted with the owner's approval. Four were kept, and the service stayed healthy.
- The cycle paused at a usage limit from 23:35Z on 26 December to 01:21Z on 27 December. Work that was running was resumed or repeated.

## 13. Clean-up

**TODO-D.** To fill in after the deployment: worktrees, branches, host folder, processes.
