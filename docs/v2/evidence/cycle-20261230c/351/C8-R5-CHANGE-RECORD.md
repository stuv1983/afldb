# ISSUE-351: C8 r5, row scripts for backup option 4 (30 December 2026)

**PROPOSAL on the local, unmerged branch `claude/c8r5-option4`. UNDATED. NOT REVIEWED BY ASTRA. NOT INSTALLED. IT APPROVES NOTHING.**
Statements A to F, F1, F2, OD-12 and the sitting are open. CAND-M `3439bb3f`, its tag and the pins in force (`f60ee471`, `f47ad693…`) are unchanged on `main`.
**Engineering of checklist items 6 and 7 is done; nothing here is qualified in operation.**

## 1. Revision

| Role | Value |
|---|---|
| Scripts, wrapper, checker (`SREV4` and `REV`) | `06fcb8f0a419e18ed3d903a4e0c32a64cb906439` |
| Scripts manifest | `132ceea6ad7c5a936d7d4bcac85818568c69564a196c044982c4f750d538f868` |
| `P_VERIFY` | `77e5aa12e242f22b8dd6a02856656e0ba473f0c5fe13f61dcdaa9de440d39d3e` |
| `P_ACCEPT` | `2eba6ac692cf807ff2289ed654c05d51e72694fcc87d3e408a883d700d928b82` |
| Tested commit (RUNBOOK, PINS, OWNER-PROCEDURE, harnesses) | `63b9e0f1815ad1e6ea5ba3e1c13ca0d946780576` |
| Superseded inside this branch, never used | `dc22a006` (first script commit), `47fd7e5a`, `60591128` |

These are **proposed** pins. They replace nothing until the owner approves a merge.

Predecessor, intact: C8 r4 `f60ee471d1fabd71cad41a65f4c558b7566b8de3`, manifest `f47ad693…`. Base of the branch: `main` `70bbb145`. Full difference of the scripts: [C8-r5.diff](C8-r5.diff).
`P_BUNDLE` (what root runs on production) is **unchanged**, so nothing is installed again there. `r1-m119-migrate.sh` (migration, A′ bracket) and P1, P2, P3, P3b, P4, P6 are byte-identical to C8 r4.
The verifier and checker part comes from the reviewed proposal of 27 December (branch `claude/c1227-351-verifier-proposal`; the commits that hold it are not pushed); it applied to `main` unchanged. New on top: `outcome=`.
**One correction to that proposal's text:** its amendment said 35 days for the decryption check of preparation d. The owner's wording says 7. Row 0 uses 7.

## 2. What was where, and what changed

| Script or step | C8 r4 | C8 r5 | Tests |
|---|---|---|---|
| `r1-ready.sh` (row 0), input 5 | only `QUALIFIED-ENDPOINT` | a 4th argument names the class, no default. `qualified-endpoint`: the old checks, unchanged. `owner-held-copy`: policy file, four statements, dates, reviewed bytes, expiry. Both files, or the wrong one: PENDING | B01 to B62; rehearse-d4 R |
| `ws-v7` | export of the pin | also `BCLASS`, `OHC`: the class and the policy digest that row 0 printed | C02 to C05 |
| `ws-gate-g0` | the call | also `LCOPY`; own window only for the new class; earlier transcripts put aside | C01, C06 to C12 |
| `ws-accept` | checker | passes the policy digest; own window only for the new class | C08, C13, C14, D-cases |
| `afldb-verify-call.sh` | asks the endpoint | the new class hashes the owner's own file. Every G0 verdict carries one `outcome=` word | O01 to O68, `outcomes.txt` |
| `afldb-gate-accept.sh` | endpoint pin | `--owner-held-copy <digest>`; label on GO and NO-GO | D01 to D24 |
| `r1-next-morning.sh` (row N) | understood **the words** "no qualified off-host endpoint" as NOT JUDGED; accepted a GO line; did not check which dump it was about | reads `outcome=`, `g0.exit` and the class; requires today's date, a dump other than the sitting's by name and digest, the sitting's class; last line `NEXT-MORNING OUTCOME <WORD>` | N01 to N42; rehearse-d4 N; printed-check |
| `r1-reboot-check.sh` (rows 0r, 7r) | gaps listed in RUNBOOK §4b | closed (section 3) | reboot-check-test |
| `r1-p5-accept.sh`, `r1-rollback.sh` | tool directory by its given path | by its physical path, so that a link cannot make `release.mjs` do nothing with exit 0 | rehearse-d4 |
| RUNBOOK | – | rows 0, 0r, 1, N; §4b, §4c; new §5a | printed-check, succ4-block-test |

**Where the old scripts assumed a qualified endpoint:** row 0 input 5; `ws-v7`'s export; the wrapper's `version` and `g0`; the checker's parts version, verdict and pin; row N's reading of the reason. No other row reads an endpoint.
**The six cases are kept apart:** qualified endpoint; owner-held copy; missing or invalid evidence (`missing-evidence`, `invalid-evidence`); policy not approved (row 0 `PENDING`, wrapper `stop`); approval expired (the same, with the date); infrastructure that is not allowed (streamanator: `stop`; a share, a USB disk, a substituted drive letter: `invalid-evidence`).

Rule by rule, with tests and what stays with the owner: [TRACEABILITY.md](TRACEABILITY.md).

## 3. RUNBOOK §4b and §4c

| Gap | Now |
|---|---|
| restart forms besides `systemctl` (`pg_ctlcluster`, `service`, `init.d`, `init 6`, `telinit 6`) | STOP, in cron and in timers |
| a neutrally named unit that runs at this moment | listed: `RECORD timer units running now` |
| neutrally named cron jobs | listed: `RECORD cron files with jobs`; the operator reads each on the host |
| `/tmp` is a link, or `TMPDIR` is set (checklist item 7) | STOP at rows 0r and 7r, before anything changes |
| other users' crontabs, `at` jobs, the provider's maintenance | **cannot be read by `arm`.** Stays an OWNER line |

§4c is reworded only; its owner decision (OD-16, option A) stands. **B21** passes for this branch and `main` (17 branches on GitHub). **B22 on production is not done:** it needs production. Disk, memory, weekly restore and a fresh look at the cron files stay open there too.
Migration identity, the A′ bracket, repair of an interrupted bracket, lost output and rollback are unchanged and were run again (section 5).

## 4. Together with PR #200 (bounded transfer)

| Item | Implemented | Tested in isolation | Installed | Qualified | Accepted |
|---|---|---|---|---|---|
| 24 GiB filesystem, size, count and free-space limits | yes, PR #200 | yes, **emulated**: 52 of 52 and 38 of 38 on 30 December | no | no | no |
| partial transfer, receipts, daily restore, archive, workstation copy | yes | yes, synthetic keys | no | no | no |
| recovery key | – | – | does not exist | no | no |
| seven nights | – | – | – | no | no |
| option 4 in the release scripts | yes, this branch | yes, synthetic approvals | – | no | no |

**The two meet in one place only: the file that the owner puts on the workstation.** The release scripts read no receipt, log, alarm or directory of the backup programs; so a change there cannot make the gate pass. What would follow from it:

- A pull that hits its limit leaves no new dump. The gate then says `missing-evidence`. A half file is refused by its checksum (O12, N20).
- The workstation copy in the archive is **encrypted**. The gate needs the plain dump of that day under its original name. The owner decrypts or fetches it into a separate folder; a file with another name is refused (O08).
- Healthy archives, copy age and decryption check are preparation d: dates in the owner's statement, not evidence.

## 5. Tests

At the scripts of `06fcb8f0`, on 30 December 2026. "Linux" is a disposable copy on the DEV host's disk: no shared database, no service touched. All data and all approvals are synthetic. The logs are private; the harness's own run files are in the packet's `evidence/`.

| Suite | Covers | Where | Result | Exit |
|---|---|---|---|---|
| `rows-test.sh` | dating, row 0, G0 blocks, row N, both classes | Linux | 125 of 125, 0 skipped | 0 |
| the same, rows 1 and N | the owner's own platform | Git Bash | 65 of 65; 6 skipped (they need a terminal emulator, see below) | 0 |
| `rows-mutation-test.sh` | negative controls: one rule removed each time | Linux | 30 of 30 caught | 0 |
| `verifier-test.sh` | wrapper and checker | Linux and Git Bash | 89, 71 (75 on Git Bash: four more ask real Windows), 100 and 24, all as expected | 0 |
| `verifier-mutation-test.sh` | negative controls | Linux | 27 of 27 caught | 0 |
| r13 acceptance suite | the endpoint route of the checker, unchanged suite | Linux | 133 of 133 (the old checker: the same 133) | 0 |
| `qbs-redate-export-test.sh` | export and pins | Git Bash | 15 of 15 | 0 |
| `reboot-check-test.sh` | rows 0r and 7r | Linux | 231 of 231 | 0 |
| `printed-check.sh`, `succ4-block-test.sh` | the commands as printed | Git Bash | 82 of 82; 13 of 13 | 0 |
| zone rule | Melbourne offsets 2026 to 2030 | Linux | 1,826 days, 0 differences | 0 |
| `test-bounded-pull.sh` | PR #200, file unchanged | Linux | 38 of 38 | 0 |

**Failures on the way, all kept:**
- **A real fault in row 0, found before the first review:** it could never have passed for option 4, because the required last day (sitting + 3) was refused as "in the future". Corrected; B01 covers it.
- Three endpoint cases expected two fields side by side that now have `outcome=` between them. The expectation was extended, not loosened.
- Expectations of mine that were wrong: C08, B61, and the named case of the control `n-outcome` (caught by N12, not N11). In a first run four controls of the wrapper were reported as surviving: the suite had failed as it should, the counter looked for the wrong text.
- Two harness runs that proved nothing: the reboot suite without its arguments (twice), and the first start of the two long rehearsals (a work folder on the host had been cleaned up; no scenario ran).
- **C08 to C13 need a real terminal and ran on Linux only.** On Git Bash they are reported as skipped.

## 6. Rehearsal: what ran where

| Part of the release | Harness | Result | Form |
|---|---|---|---|
| readiness, class, G0, release day, next morning | `rows-test.sh` | above | real scripts, wrapper and checker; stand-ins for ssh, the clock and the disk question |
| P1 to P5, promotion, rollback, browser row, row 0 | `rehearse-d4` | **544 of 544**, exit 0 | native Linux, disposable installation |
| migration 119, A′ bracket, interruption, refs put back, wrong ledger, rollback on ledger 119 | [m119-synthetic.py](rehearsals/m119-synthetic.py) | **180 of 180**, exit 0 (run at `47fd7e5a`; `r1-m119-migrate.sh` and P2 have the same bytes since) | native PostgreSQL 16 on a **synthetic** database built from CAND-M's migrations 001 to 118 |
| Phase 4, access hold, promotion and rollback as root | `d4p4` | **22 of 22** in one run, exit 0 | **emulated machine** |
| sealed backup origin, G0 and G0b of the **endpoint** route over real ssh | `qbs` | **7 of 7**, exit 0 | **emulated machines** |

**The owner-held class has run only with stand-ins:** no rehearsal took it over a real ssh connection. Its production half is the same call that `qbs` made.
**What is not proved by this:** production's real disk, memory, load, sshd and timers; the owner's real keys and files; a real Windows terminal at the owner's desk; a real browser of the owner. The committed `m119` harness restores a production dump. It was **not** run, because this task allows no production data; its last run on such a copy is C8 r4's.
**The 21 of 22 of 26 December** was a fault of the harness, not of a script: it compared whole seconds, and a step fell across a boundary. It was proved and corrected on 28 December ([record](../../cycle-20261228/351/REHEARSALS.md)). This run uses the corrected form.

## 7. Independent review

One independent reviewer, read-only. **It is not Astra's review.**

| | First review, `70bbb145..47fd7e5a` | Second review, corrections up to `60591128` |
|---|---|---|
| Critical, High | 0, 0 | 0, 0 |
| Medium | 2 | 0; both closed |
| Low | 8 | 3; closed since |
| Info | 4 | 4 |

| Finding | Correction |
|---|---|
| **M1** "production's verifier found itself changed" (exit 3) and a missing 03:10 transfer were answered with "repeat" | `stop` with a warning; row N says "possible incident, not to be repaired by hand". O31e, N36, N42 |
| **M2** the procedure said that `ws-accept` runs only in the owner's window; it did not check | it checks now; the wrapper refuses automated sessions too. C13, C14, O65 |
| L1 row 0 could not pass before the sitting day | the sitting's own date may lie ahead, no other. B61, B62 |
| L3 the policy could name any record | must be the statement for its own sitting, in wrapper and checker. O68, D24 |
| L4 `invoke-rc.d`, `pg_ctl` | STOP |
| L5 a substituted drive letter said "repeat" | `invalid-evidence`; checked against real Windows with a temporary letter, removed since |
| L6 off-host exit codes; L7 retiring the policy; L8 missing cases | done |
| Second review: a wrong word in this record; C14 placed where Git Bash skipped it; this record not committed | done; documents and one test only, no script |

**Left as it is, for the dated revision:** the warning at exit 3 says "found its OWN installation changed"; it also appears when the self-check fails for another reason. The advice (stop, owner reads) is right in every case. RUNBOOK §5a has the wider wording.
A real endpoint that misses its 03:10 transfer answers `fail`, not `missing-evidence`; both lead to the owner, neither passes.

## 8. Limits

- **The programs cannot know who wrote an approval, or whether a date in a statement is true.** Preparations b, c, d and conditions 6 and 8 rest on the owner's word.
- The window check stops a mistake, not intent. The workstation can make the gate say PASS (statement F1 names this).
- The volume check was run with a stand-in for PowerShell and, on 27 December, on the owner's Windows by the proposal's own checks. A Thunderbolt or eSATA enclosure may look like an internal disk.
- No real statement, policy, key, dump or production answer was used. Production and the DEV service were not contacted.
- `printed/pc-run.sh` of review rounds r11 to r14 fills in the old `ws-v7` and no longer fits; `rows-test.sh` and `qbs-redate-export-test.sh` run the present blocks.

- **This branch cannot be pushed as it is.** The repository's publication check refuses it (`operational-path`, `internal-endpoint`): example paths in `OWNER-PROCEDURE.md` and the tests, and lines of rehearsal transcripts. It found no secret. The check reads every commit, so a later commit does not cure it. The dated revision needs new commits anyway: make it as a fresh branch from `main` without those lines.

## 9. From here to a dated revision

1. Astra answers part 1 and accepts the rule, or not. A condition may change this revision.
2. The owner decides the proposed sitting statement (RUNBOOK §5a) and sends E and F1, after the seven nights.
3. The owner names date, window, cutoff and restart deadline (OD-2).
4. On a fresh branch from `main` that takes over these files, clean for the publication check: one commit that sets the date in five scripts, the cutoff and restart deadline in P4, and the wrapper's date rule; regenerates three checksum files. [dated-packet.sh](tests/dated-packet.sh) does exactly this in a scratch copy, and every row test runs on its result.
5. A second commit with the new `SREV4`, manifest, `REV`, `P_VERIFY` (RUNBOOK §0, PINS, OWNER-PROCEDURE).
6. Every harness again at that commit, about half a day; internal review of the difference.
7. Astra part 2, on the dated commits. Then F2 with that commit.
8. Merge commit (not squash). The owner's five files, the release approval, the tag; `main` frozen.
9. The day before: B21, B22, disk, memory, weekly restore, `/tmp`. Then the sitting.

**If the class is not accepted,** the scripts still work for a qualified endpoint; row 0 simply needs the word `qualified-endpoint`.
