# Open-issue register review, cycle 26 Dec 2026 (owner section 11)

Base `main` `95ccc05f`; 23 open issues. Production was not contacted and shared DEV was not written. For issues another stream
owns ("stream"), the row is the state at the start of the cycle and that stream's own record supersedes it. No issue is
proposed for closing here. After this review began, `main` moved to `1f16c611` (PRs #154 to #161: streams 351, 362, 429, 433,
406, host, data and 436); those rows are the state before the merges, and none of that work is deployed by merging.

**One thing needs an early owner decision:** the ISSUE-332 debutant routine cannot work as written, and it is due from Round 1 on
17 Mar 2027. See [332-DEBUTANT-ROUTINE.md](332-DEBUTANT-ROUTINE.md).

| Issue | Sev | State checked against `main` | Still to be met | Waits on | Evidence still valid? | Smallest owner action |
|---|---|---|---|---|---|---|
| **367** Brownlow year page | High | Fix on `main` and in CAND-M | Rows 3, 4, 11, 14 of the sitting | The CAND-M release | Paths changed since 23 Dec; suites re-run ([tests](#tests)). Card valid | Release go (351) |
| **332** 2027 season operations | Med | G0, G0b, G0c met; G1 routine **defective** | G1 to G7 | Dates from 17 Mar 2027; the owner's choice; a release if option A | Operating record was stale; corrected | Approve B1, or choose A or C, before 17 Mar 2027 |
| **351** Release readiness | Med | CAND-M `3439bb3f` frozen; no migration above 120 on any origin branch | Endpoint, dated C8, reviews, sitting | Production; 1 Jan 2027 (ISSUE-410) | Stream | Stream 351 |
| **352** Backup and off-host copy | Med | Scheduled copy and restore proof in place | D-HO-7; kit on an endpoint | R7, on or after 7 Jan 2027 | Stream | Stream 351 |
| **357** ISR cache limits | Med | Prune timer is still `dry-run`; kit hashes OK | Phase A assessed, then Phase B, then the beta gate | One production journal read | Yes; host half refreshed below | Run the [packet](../../cycle-20261223b/open-issues/357-PHASE-A-ASSESSMENT-PACKET.md); no date stops it |
| **376** Award fan-out | Med | Fix on `main` and in CAND-M | Row 10 check 4 and S9 at the sitting | The CAND-M release | Paths changed; suites re-run | Release go (351) |
| **419** Discrepancy admin path | Med | On `main` and DEV (migration 120) | First DEV acceptance of each kind; production steps | Owner sign-in; production | Stream data | Stream data |
| **428** DEV host reboots | Med | Host gate merged; host change not installed at start | Install, then one gated reboot night | Owner at the host | Stream host | Stream host |
| **429** Cross-round fixture binding | Med | Fix merged (#142, #145, #149, #151) | Parts not yet seen on DEV; production release | A release before the first 2027 fixture settle | Stream | Stream 429 |
| **430** Beta gate query string | Med | Fix merged and on DEV | Entry with a real beta code | Owner's code | Stream host | Enter DEV from a filtered address |
| **432** Withdrawn or replaced fixture | Med | Nothing on `main` or origin (its own migration 121, see 425) | Push, merge, release | ISSUE-351 row N | Not checked: parked by the owner | None now |
| **362** Auth and log hygiene | Low | Prevention merged | Remaining redactions; R5 log disposal | 7 Jan 2027 for the disposal | Stream 362 | Stream 362 |
| **383** Bears best-and-fairest label | Low | Code in CAND-M | Production re-key and reload, then page check | The CAND-M release | Yes: the step's files are unchanged since the 23 Dec rehearsal | OD-9 |
| **384** First-kick-goal round link | Low | Fix on `main` and DEV, **not in CAND-M** | Release, then the reload | A release after CAND-M, before 17 Mar 2027 | Yes, and now tested: see below | Approve that release and the reload (OD-9) |
| **405** Site-design activation | Low | Classic LIVE; three designs READY | A1 to A8 | Separate authorisation | Card needs two updates, below | Whether to authorise A1 |
| **406** Keyboard focus | Low | Fixes on DEV | Owner residuals | Owner | Stream 406 | Stream 406 |
| **408** Historical corrections | Low | Packets 00 to 02 and verify r2 pass `sha256sum -c` | Run the packets on production | The CAND-M release | Yes | Approval and window |
| **409** DEV coach assignments | Low | Coordinator's correction this cycle | See the coordinator's record | None | Coordinator | None |
| **414** Rehearsal guard | Low | Node 22 only; `claude/on-414` unchanged at `2aa0635e` | Requalify before leaving Node 22 | A decision to leave Node 22 | Yes: guard unchanged since `069dcdfc` | None |
| **425** Narrow `afldb_app` reads | Low | (b) merged; (a), (c) on a local branch | Merge migration 121; DEV gate login | After the CAND-M release (B21) | Yes, and now tested: see below | OD-12 |
| **426** Birth-date rows | Low | Hold and procedure merged | Production count, then the type's future | A production read before the first promotion | Stream data | O-426-2, O-426-3 |
| **431** Void a replaced fixture | Low | Not shipped; replaced by 432 | Closes with 432 | ISSUE-432 | n/a | None |
| **436** First VACUUM after a rebuild | Low | Open at start | Test-base steps; promotion-runbook step | Nothing | Stream 436 | Stream 436 |

## Notes on what changed

- **332.** The operating record still said G0 and G0c were in the future. Corrected, with the old header kept as history. The
  C7 observer had five counters that could never fail; fixed here. It had been run over real but empty batches (production, 4 Nov) and
  on an isolated copy (5 Dec), but no test had run it over a settle that applied a match; the new test does.
- **357.** Owner-host log read again on 25 Dec, read-only: 471 of 471 hourly samples OK from 6 Dec 02:23Z to 25 Dec 19:47Z, no
  new gap; 14,428 files and 915 MiB, unchanged since 23 Dec; 37.8 GiB free ([output](results/357-disk-status-20261225.txt)). The journal half
  is a production read and was not done.
- **384.** Proven to work, not only to merge. `94a16c48` cherry-picked onto CAND-M in a scratch tree (never committed or pushed):
  typecheck exit 0 and the DB-free suite as in the table. The delta is still one source file and its test.
- **405.** The [operator card](../../cycle-20261224/open-issues/405-A1-DEV-OPERATOR-CARD.md) commands still match
  `deploy/sync-dev.ps1`, which has not changed since the card. Two updates before anyone uses it: DEV now serves
  `a654b3836a3d-mDnU2GK8vzyCLKgdwG1p2` with `0658beff91a1-Uqttz6oSkEoUN4z-w4g8-` as rollback; and promote and rollback now pass
  the ISSUE-428 host gate, which refuses while a reboot or upgrade falls in the window. Nothing was saved or activated.
- **414.** The ledger still lists an end-to-end policy-v3 rehearsal as next. That was found infeasible on 23 Dec (the runtime
  it needs was removed), so the line should go.
- **425.** `claude/c24-425` (`f8290d19`) merged onto current `main` in a scratch tree: clean; migration 121 and the privileges step
  apply on a seeded copy; the privilege suite passes. It stays unmerged and unpushed. **Before anyone pushes it:** all 11 of its
  commits carry a personal e-mail identity, so they must be remade under the no-reply identity (ISSUE-362).
  **Two migrations are numbered 121:** `121_narrow_app_read_curator_decisions.sql` here and `121_fixture_decisions.sql` for 432.
  Whichever merges second must be renumbered and rehearsed again. The identity problem is also true of
  every commit on `claude/on-414` (5, on origin) and on the local `claude/c24-426` (4) and `claude/c24-426-schema` (12).

## Tests

All on streamanator, Node 22.23.2, private PostgreSQL 16 on seeded copies (rebuild `PASSED: 91 checks`). p / f / s = passed,
failed, skipped.

| What | Revision | p / f / s | Exit |
|---|---|---|---|
| ISSUE-332: `settle-afl-api`, `afl-api-c7-observation` | content of `184910a4` | 80 / 0 / 1 | 0 |
| 367, 376, 383, 384: `brownlow-pending-projection`, `awards-reload-links`, `brownlow-season-attachment`, `admin-awards`, `admin-brownlow`, `admin-special-records`, `special-records-lifecycle` | `95ccc05f` | 282 / 0 / 1 | 0 |
| 384: typecheck | CAND-M + `94a16c48` | | 0 |
| 384: DB-free suite | CAND-M + `94a16c48` | 14,610 / 20 / 24 | **1** |
| 384: the four files that failed, and `player-link-mutations` | CAND-M + `94a16c48` | 575 / 0 / 1 | 0 |
| 425: migration 121; privileges; typecheck | `95ccc05f` + `f8290d19` | | 0; 0; 0 |
| 425: `privileges`, `draftguru-import`, first run | same | 54 / 1 / 3 (26 not run) | **1** |
| 425: same, second run | same | 82 / 0 / 2 | **1** |
| 425: DB-free suite | same | 15,178 / 2 / 25 | **1** |
| 425: the two failed tests alone | same | 2 / 0 / 0 | 0 |
| **After review 2: ISSUE-332**, the same two files, the limits case corrected | `a90bc352` | 82 / 0 / 1 | 0 |
| Control, on purpose: the limits case with the debutant already known | `a90bc352` + that one line | 0 / 1 / 76 | **1**, as intended |
| **After review 2: typecheck; `afl-api-c7-observation` and `afl-api-ingestion-safety`** | `a90bc352` | 252 / 0 / 0 | 0; 0 |
| **After review: ISSUE-332**, the same two files, both attended runs and the two limits | `ec7543cf` | 82 / 0 / 1 (its limits case passed for the wrong reason: the duplicate-fixture guard) | 0 |
| **After review: DB-free suite** | `ec7543cf` | 15,185 / 0 / 25 | 0 |
| **After review: typecheck; lint gate** | `ec7543cf` | | 0; 0 (338 existing errors, none added) |
| **Before review: DB-free suite** | `184910a4` | 15,178 / 0 / 25 | 0 |
| **Before review: typecheck; lint gate** | `184910a4` | | 0; 0 (338 existing errors, none added) |

**The non-zero exits.**

- 384 DB-free, 20 failures, and 425 first run, 1 failure: the git-ignored source snapshots were not staged in those scratch
  trees. My set-up error. With them staged the same files pass.
- 425, both runs: a clean-up `DELETE FROM import_batches` at the end of `draftguru-import` hit the statement timeout, so the file
  is reported failed although every test passed on the second run. The same delete, timed and rolled back, took 31.5 s on the
  untouched base without migration 121, and 0.9 s on a copy already in use. So the branch does not cause it. Cold foreign-key
  scans on a busy host are the likely cause, not proven.
- 425 DB-free, 2 failures: two file-walking tests in `db-test-rebuild` exceeded their 30 s limit while other streams' jobs ran. They
  pass alone in about one second, and passed in this branch's own full run at `184910a4`. Host load is the likely cause, not proven.

**Skips.** 332: the OD-5 reinstate case, which needs its own `afldb_v2_rb_*_test` copy. The others are the suites' own
conditional skips.

**Not run.** The full integration suite, browser suites and a build. Nothing rendered changed on this branch.
