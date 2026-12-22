# AFLDB overnight cycle 22–23 December 2026: morning report

Coordinator: Claude (Opus 5.5), with streams A–G, V and reviewers B1–B3, RA, RC, RD, RE, RF, R414.
Window: 22 Dec 22:20 AEDT to 23 Dec 04:42 AEDT. Timeline: `D:\tmp\overnight-20261222\OVERNIGHT-RECORD.md`.

## Owner action checklist (in order)

1. **Release path, today (Wed 23 Dec).** Read `docs/v2/evidence/overnight-20261222/351/OWNER-DECISIONS.md` and decide
   **OD-1 (D-R2)**: the recommendation is Option 2, a new independent VPS started today. Ask Astra to start **item 8b on `bb6bcb24`** today (OD-6).
2. **Record OD-12** (accept migration 119's production `afldb_app` SELECT grant on `player_link_resolutions` and
   `data_overrides`). This is a sitting condition from the CAND-M review.
3. **Plan your production Phases 0–3 and the E1 pull switch by Sat 26 Dec evening**, for a Wed 30 Dec 19:30 sitting.
   The latest date that still meets 1 Jan is Mon 28 Dec evening (Thu 31 13:30). Choose OD-2 (date), OD-3 (Phase 4 day), OD-4 (Recovery Console route) and OD-15 (freeze `main` from the tag move).
4. **If C2 + C3 cannot be done by Mon 28 evening:** accept OD-11 (ISSUE-410 display change until a January release)
   rather than weakening the endpoint independence.
5. **Do not accept any player discrepancy on production** with the new ISSUE-419 page until you decide ISSUE-421 (acceptances do not survive a rebuild and promotion).
6. **Optional decisions, no deadline:** OD-N4 (414 requalification, recommend not yet), R-350-L1 (commit the 16 ISSUE-350 logs, recommended), D-411-1..12, 419 Q1–Q5, 422 (a/b/c), 384 B-1.
7. **Eyeball checks at the next DEV deploy** (DEV still serves CAND-M; nothing was deployed overnight):
   - `/search?q=` in Firefox (407 scrollbar);
   - an admin page at 1440 on Windows (406 menu scrollbar and wheel);
   - the 411 fixtures page after the Caddy reload;
   - OWNER-BROWSER-350.

## 1. Executive summary

- **CAND-M `3439bb3f` stays the release candidate, unchanged.**
  - An independent three-reviewer release review found 0 CRIT/HIGH/MED and 11 LOW: READY-WITH-CONDITIONS.
  - A clean validation passed every documented suite. The ISSUE-351 stream's earlier 119 failures were environmental.
  - The release rehearsal on a private restore of the 22 Dec production dump passed 45/45 and built RELEASE READY on Classic.
- **The release itself still depends on you:** D-R2 (recommended: a new independent endpoint, started today), your production Phases 0–4 and Astra's review.
  - The earliest sitting is **Wed 30 Dec 19:30 AEDT**, with zero slips.
  - The last route that still meets 1 Jan needs Phases 0–3 and the endpoint by Mon 28 Dec evening.
- **Ten PRs merged (#100–#109), plus the records PR.** `main` went from `4c39faa9` to `32b5dbbd`.
  - ISSUE-407, 417, 418 and 420 are resolved.
  - 384, 406, 411, 414 and 419 are merged but still open, each for your decision or a later step.
  - Every merge was reviewed, pinned to its reviewed head, and byte-identical in code to a build that passed the full DB-free suite (last: 14,767 / 0 / 24).
- **Nothing was deployed to DEV or production.**
  - No production write, migration, service or configuration change.
  - No design saved or activated.
  - No admin, credential or permission change.
  - Production was contacted once: the authorised read-only ledger check (118, MATCH).
- **New issues:** 421 (Medium, data integrity: discrepancy acceptances are lost on rebuild and promotion) and 422 (Low, a test timing ceiling).
- **All temporary workspaces were cleaned up.** streamanator is back to its starting free space; the production data copy was deleted by its exact path.

## 2. Starting and finishing main revisions

- Start: `origin/main` `4c39faa9` (PR #99), verified at 22:20.
- Finish: `origin/main` `32b5dbbd (PR #109); the records PR follows as the last merge`.
- CAND-M `3439bb3f` (tree `2a75e8b5`) is unchanged and frozen; nothing was re-pinned.
- DEV still serves `210ebdc6e781-5U-E3z1ZQ8rxgktERSecF` (Classic, CAND-M's application tree); nothing was deployed to DEV or production.

## 3. Completed workstreams

| Stream | Scope | Outcome |
|---|---|---|
| A | ISSUE-351 release preparation, D-R2 analysis, schedules, owner decisions | Merged PR #100. Review RA ACCEPT-WITH-FIXES (2 HIGH, 11 MED, 5 LOW), all applied |
| B1–B3 | Independent CAND-M release review (3 Fable reviewers) | READY-WITH-CONDITIONS, 0 CRIT/HIGH/MED, 11 LOW |
| V | Clean CAND-M validation | PASS; no CAND-M defect |
| C | ISSUE-417, ISSUE-418 | Both resolved; PRs #103 and #102 |
| D | ISSUE-411 public fixtures, four designs | Merged PR #105; stays open for your decisions and the deploy |
| E | ISSUE-416 admin workflow, filed as ISSUE-419 | Merged PR #104; stays open; ISSUE-421 opened |
| F | 407, 384 (A-01 residual / B2-006), 420 (B3-001/002), 406 admin residual | All four merged: PRs #106 (407), #107 (384), #108 (420), #109 (406 admin). 407 and 420 are resolved |
| G | ISSUE-414 Candidate B guard hardening | Merged PR #101 (Node 22 only); requalification held for OD-N4 |
| coord | Production ledger check, ISSUE-350 retention, Playwright artefacts, records, integration, merges | Done; records PR #110 (`claude/on-records`) |

## 4. Issue-by-issue before and after

Open at start (18): 332, 351, 352, 357, 362, 367, 376, 383, 384, 405, 406, 407, 408, 409, 411, 414, 417, 418.

| Issue | Before | After |
|---|---|---|
| 351 | Open; release preparation | Open. Pack merged (#100); production ledger re-checked read-only (118, MATCH); clean validation recorded; waiting on your decisions OD-1..OD-15 |
| 384 | Open; production reload pending | Open. The B2-006 / A-01 residual fix is merged (#107): declared Opening Round, 334 completed-season links identical. Your production first-kick-goal reload and B-1 follow-up remain |
| 405 | Open; activation preparation | Open. Prerequisites recorded (B2-001, B2-002, 417 fixed, 420 fixed); preparation only, nothing switched |
| 406 | Open; residuals | Open. The admin residual is merged (#109): off-screen and header-covered admin rail focus go from 50–54 steps to 0 at 1024/1440. Firefox 390 tab-bar cover on admin pages and your Windows eyeball remain |
| 407 | Open | **Resolved** (PR #106) |
| 411 | Open; scope proposal only | Open. Implemented, reviewed (RD MERGE) and merged (#105); not deployed; your decisions D-411-1..12 and a Caddy reload are pending |
| 414 | Open; Node 22 only | Open. Candidate B hardening merged (#101), lists unchanged at `[22]`; requalification `8c6ae2f1` not taken (OD-N4); N-1 follow-up |
| 417 | Open | **Resolved** (PR #103) |
| 418 | Open | **Resolved** (PR #102) |
| 419 | new | Open. Merged (#104); not deployed; your Q1–Q5 |
| 420 | new | **Resolved** (PR #108) |
| 421 | new | Open (Medium) |
| 422 | new | Open (Low) |
| 332, 352, 357, 362, 367, 376, 383, 408, 409 | Open | Unchanged: each needs production access, a later date or your decision (triage in OVERNIGHT-RECORD) |

## 5. PRs, links and merge revisions

| PR | Branch | Head | Merge commit | What |
|---|---|---|---|---|
| [#100](https://github.com/stuv1983/afldb/pull/100) | claude/on-351 | | `84662707` | ISSUE-351 pack, consolidated CAND-M review, production ledger check |
| [#101](https://github.com/stuv1983/afldb/pull/101) | claude/on-414-hardening | `adc553a3` | `601c20fd` | ISSUE-414 Candidate B |
| [#102](https://github.com/stuv1983/afldb/pull/102) | claude/on-418 | `e68e336a` | `921feecd` | ISSUE-418 |
| [#103](https://github.com/stuv1983/afldb/pull/103) | claude/on-417 | `8bca8c65` | `5c1ac3b8` | ISSUE-417 |
| [#104](https://github.com/stuv1983/afldb/pull/104) | claude/on-419 | `c9e59b82` | `3774da43` | ISSUE-419 (+ ISSUE-421 recorded) |
| [#105](https://github.com/stuv1983/afldb/pull/105) | claude/on-411 | `24a75a99` | `dd1afa11` | ISSUE-411 |
| [#106](https://github.com/stuv1983/afldb/pull/106) | claude/on-407 | `fc33e8ae` | `a4dcb87e` | ISSUE-407 |
| [#107](https://github.com/stuv1983/afldb/pull/107) | claude/on-384 | `c5dd16e1` | `bcc49760` | ISSUE-384 B2-006 |
| [#108](https://github.com/stuv1983/afldb/pull/108) | claude/on-420 | `c5d9239c` | `30ed96ca` | ISSUE-420 |
| [#109](https://github.com/stuv1983/afldb/pull/109) | claude/on-406-admin | `09a9289d` | `32b5dbbd` | ISSUE-406 admin residual |
| [#110](https://github.com/stuv1983/afldb/pull/110) | claude/on-records | | (see GitHub) | Overnight records, Stream V evidence, ledger for 384/406/407/420, ISSUE-422, reviews, this report |

Every merge was pinned to the reviewed head SHA. Before each merge, `main`'s `src/`, `tests/`, `tools/`, `deploy/` and `packages/` were confirmed byte-identical to the build that passed the full suite.

## 6. CAND-M review coverage and findings

- **Scope:** the full release delta `7d92042f..3439bb3f`: 8,191 files, of which 729 are outside docs/issues/documentation (724 code-side). That is a superset of the runbook's "692" (`a21eeb05..`), which was reconciled.
- **Reviewers:** B1 covered tooling, deploy, migrations, dependencies, tests and the full file matrix; B2 the application; B3 the designs and styles.
- **Coverage, stated honestly:** B2 deep-read 118 of 183 files, B3 deep-read 36 files and partly read 18 of 301, and B1 swept 210. PNG evidence was not viewed.
- **Confirmed:**
  - No dependency change.
  - Exactly one migration (119) added and none modified; ledger digests equal the production pins.
  - No secrets or unexpected binaries.
  - Classic cannot be activated by accident.
  - Middleware is unchanged.
  - New SQL is parameterised.
- **Verdict:** READY-WITH-CONDITIONS, 0 CRIT/HIGH/MED, 11 LOW: B1-001..006, B2-001/002/006, B3-001/002.
  - B2-006 is fixed on `main` (#107).
  - B3-001 and B3-002 are fixed as ISSUE-420 (#108).
  - B1-004 was closed by Stream V.
- **Sitting conditions:**
  1. Classic proof chain at build and promote.
  2. Read free disk first; the OD-14 floor is 10 GB / 2,400 MB.
  3. OD-12 grant acceptance (yours).
  4. Clean validation: **satisfied**.
  5. Watch the first settle.
- Record: `docs/v2/evidence/overnight-20261222/coord/CANDM-REVIEW-CONSOLIDATED.md`.

## 7. CAND-M validation results

Clean workspace on streamanator, per `docs/testing.md` at CAND-M (Node 22.23.2, Python 3.12.3 `.venv`, read-only snapshots, private PostgreSQL 16):

| Run | Passed / failed / skipped | Exit |
|---|---|---|
| typecheck | clean | 0 |
| lint gate | 338 in 43 files = baseline | 0 |
| ledger suites | 235 / 0 / 0 | 0 |
| DB-free, source root set | 14,624 / 0 / 22 | 0 |
| DB-free, no root | 14,622 / 0 / 24 | 0 |
| integration per-file, tier P copy | 3,828 / 0 / 87 | 1 (only the by-design Coleman refusal) |
| integration per-file, seeded copy | 3,824 / 4 / 87 | 1 (G-a, G-b, N7 by design without tier P; club-comparison timing under load, ISSUE-422) |
| release-gates | 79 / 0 / 3 | 0 |
| Phase B | 11 / 11 | 0 |
| seeded rebuild | 91 checks | 0 |
| release/rollback lifecycle on the 22 Dec production dump (private) | 45 / 45 | `RELEASE READY 3439bb3f3c5e-3yHXVY4qahV8noIaOIuDX`, classic |

- **Dedicated suites, all VERIFIED:** OD-5 74; Brownlow pending 4; Gridley 1,223; Brownlow strict 8 and 3; Coleman 28; match-lock 1; receipts 7; populated lifecycle 17.
- **The 351 stream's 14,464 / 119:** fully environmental. All 119 pass in the clean workspace, plus 39 tests that never loaded there: 14,464 + 119 + 39 = 14,622.
- **ISSUE-418 on CAND-M:** reproduces as expected (fixed on `main` only).
- Evidence: `docs/v2/evidence/overnight-20261222/V/`.

## 8. D-R2 backup recommendations and residual risks

- **No streamanator-based option meets Q1–Q5.** Q1, Q2 and Q4 require independence from streamanator itself, and permissions cannot protect backups from unrestricted root on the same host. Every streamanator control is compensating only.
- **Recommendation: Option 2,** a new, fully independent VPS on a separate provider account, qualified by the unchanged QUALIFY-OFFHOST, started today. It is not slower than any streamanator route, because every route waits on your production Phases 0–4.
- **Two new facts:**
  - streamanator still runs the r9 pull (no RECEIPT lines), so G0 would STOP there as "possession only" anyway.
  - G0 acceptance needs production **Phase 4**, not only Phases 0–3.
- **Residual risks under Option 2:**
  - The endpoint's own root.
  - Provider maintenance on the 03:10 night.
  - No off-host copy between Phase 3 and the endpoint's first night, unless the E1 switch is done in the Phase 3 session (review RA H-1).
- Option 3 (time-boxed streamanator risk acceptance) is documented, but not recommended under deadline pressure.
- Nothing was executed: no HomePi access, no infrastructure change, and the verifier was not touched.
- Detail: `351/D-R2-OPTIONS.md` §0, §6, §7.

## 9. Earliest realistic production release date

- **Wed 30 Dec 2026, 19:30–22:00 AEDT** (cutoff 21:00), with zero slips. It needs your Phases 0–3, the E1 switch and the new endpoint installed by **Sat 26 Dec evening**, then a genuine 03:10 night on Sun 27, Astra's dated diff on Tue 29 and Phase 4 by Tue 29.
- **Last date that still meets 11:00 AEDT 1 Jan:** C2 + C3 by Mon 28 evening, for Thu 31 13:30–16:00.
- Otherwise defer to January and accept the ISSUE-410 display change (OD-11).
- The first risk on every schedule row is Phase 0 (OD-4).

## 10. Remaining release prerequisites, in execution order

From `351/SCHEDULE.md` §3–§4 and `CHECKLIST.md`:

1. Decisions OD-1, OD-2, OD-3, OD-4, OD-12, OD-15; Astra starts 8b on `bb6bcb24`.
2. Production Phases 0–3 (yours, root console), with the E1 forced-command pull switch in the Phase 3 session (C2).
3. Endpoint M provisioned and installed from the reviewed revision (C3).
4. First genuine 03:10 night (C4), then q-vc / q-enrol / q-candidate (C5).
5. Qualification record, second reader, pin (C6).
6. Packet re-dating for the chosen window (C8).
7. Phase 4 on production (C7).
8. Astra reviews the dated diff and the pin (C10).
9. Move the `afldb-gate-reviewed` tag; freeze `main` (C11).
10. The sitting, with the five review conditions; then the D+1 acceptance (row N).
11. After the release: the 383/384/408 data steps, each in its own window (OD-9).

## 11. ISSUE-417 outcome

- **Resolved** (PR #103).
- **Cause:** React resets a form's uncontrolled fields to their defaults after every action, and the site-design radios took their default from a server render that the save (correctly) never refreshes. So after a save they snapped back to the stale stored value.
- **Fix:**
  - `saveSiteDesign` now returns the stored selection.
  - It runs its read, write and audit row in one transaction, under a transaction advisory lock with the row locked.
  - Saving the design already stored is a no-op.
  - The form posts the selection it showed; if another tab or admin changed it since, the save is refused with no write.
  - The form re-keys on the stored selection. Selecting never activates a design.
- **Validation:**
  - Focused suites and typecheck/lint passed.
  - Review RC was MERGE (round 2).
  - A browser re-run on a fresh disposable database passed 5/5: the real advisory lock, an audit row with `previous:null`, and the key remount.
  - Included in the full merge suites.
- **Optional follow-ups (yours):** a stale-tab guard on the main settings form; the A-L4 full before/after audit.

## 12. ISSUE-418 outcome

- **Resolved** (PR #102). The contract was a test-data issue, not a product defect.
- **Fix:** the ladder label contract is now an exact comparison bounded to the measured span (1897–2025), with derived expectations. 22 of 22 planted corruptions are caught.
- **Tests:** without the witness bytes the file skips, as declared. Results: 126 PASS / 0 FAIL / 1 SKIP without the bytes, 132 / 0 / 0 with them.
- **Review:** RC round 1 MERGE-WITH-FIXES (B-M1, the skipIf split); round 2 MERGE.
- CAND-M's frozen copy still shows the old failure (expected).

## 13. ISSUE-416 administrative workflow outcome (ISSUE-419)

- **New page:** `/admin/player-links/discrepancies`, where an admin can review DraftGuru discrepancies and accept them with a mandatory reason. It never links, unlinks or writes a birth date.
- **Audit:** an acceptance is audited, sealed to the reference scope, and the call site is declared in the season-seal inventory (count 57 → 58).
- **Reviews:** RE round 1 MERGE (MED-1, a pre-existing problem, became ISSUE-421; LOW-1/3/4 fixed); round 2 MERGE.
  - R2-L1 is recorded: at 390 px the decision text sits behind the table scroll (admin only).
- **Merged** as PR #104; not deployed.
- **Your Q1–Q5** are in `docs/v2/evidence/overnight-20261222/419/OWNER-PRECHECKS.md`, with read-only production prechecks.
- **ISSUE-421 (Medium):** `data_issues` resolutions are not carried across a rebuild and promotion, so acceptances silently reopen. Do not use the page on production until you choose the carry-over approach.

## 14. ISSUE-411 implementation and screenshots

- **New route:** a public `/seasons/<year>/fixtures` page, plus upcoming fixtures on club pages. Both read the stored `fixtures` table, in all four designs.
- **Decision rules respected:**
  - A provider cancellation reason is never published (review M-1).
  - There is no automatic revalidation from AFL API settles (your D-232-3; review M-2).
  - The staleness wording is bounded (M-3).
  - "To be confirmed" is the conservative label.
- **Screenshots:** at 360/390/430/768/1024/1440 for all four designs, plus the round-2 recaptures at 390 and 1440 for cancellations and status cells. They are in `docs/v2/evidence/overnight-20261222/411/`.
- **Reviews:** RD round 1 MERGE-WITH-FIXES; round 2 MERGE. LOW L-3/L-4/L-5 are follow-ups; N-1 (INFO) is the finals label before refresh.
- **Merged** as PR #105; not deployed.
- **Deploy prerequisite:** Caddy on DEV and production blocks the new path until reloaded; the steps are in `docs/deployment.md`.
- **Your decisions D-411-1..12:** `issues/open/AFLDB-ISSUE-411-DECISIONS.md`. Key ones:
  - venue time zone;
  - D-411-10, settle `--revalidate` opt-in;
  - D-411-11, the 24 h bound;
  - D-411-12, whether admin reasons are public.

## 15. ISSUE-350 verification and retention status

- No G0/G0c checks were repeated, as instructed.
- **16 uncommitted logs:**
  - 16/16 hashes MATCH their records.
  - No secrets or personal data found.
  - Not deleted and not committed; recommendation R-350-L1 is to commit them as-is (yours).
- **Recovery evidence, backups, lock/outcome files and the capture dump:** untouched.
- **OWNER-BROWSER-350:** not done. No authenticated beta session existed; I did not sign in or bypass the gate, so it remains yours.
- Records: `coord/ISSUE-350-RETENTION.md`, `coord/OWNER-BROWSER-350.md` (records branch).

## 16. Complete test totals, failures, skips and exit codes

All Linux (streamanator), Node 22.23.2, unless stated. "Exit" is the command's own exit code; no failure was hidden or converted to a skip.

| Run | Build | Passed / failed / skipped | Exit |
|---|---|---|---|
| Merge validation 1: typecheck, lint, test:unit | integ `9cd5df6e` (main + 414h + 417 + 418) | 14,689 / 0 / 24 (220 files) | 0 |
| 418 contract (Python) | without / with witness bytes | 126 / 0 / 1; 132 / 0 / 0 | 0 |
| Merge validation 2 | main + 411 `5f682e2b` | 14,733 / 0 / 24 | 0 |
| Merge validation 3 | main + 419 `f66846e6` | 14,699 / **1** / 24 (season-seal count 58 vs 57) | **1** |
| Merge validation 4, after the declared seal-count fix | integ4 `48b4ffa0` (main + 419 + 411) | 14,746 / 0 / 24 (221 files) | 0 |
| Merge validation 5 | integ5 `939b11d2` (main + 384 + 407 + 420 + 406) | 14,767 / 0 / 24 (221 files) | 0 |
| typecheck and lint:gate, every merge validation | as above | clean; 338 in 43 files = ratchet baseline | 0 |
| CAND-M clean validation | `3439bb3f` | see §7 | see §7 |
| 414: db-test-rebuild / reproducer / workflow-preflight | `on-414-hardening` | 1,217 / 0 / 1; 61/61; 92 / 0 / 0 | 0 |
| 414 with the wrapper removed (discrimination) | same | 1,212 / **5** / 1 | 1 (intended) |
| 417 focused + browser | `on-417` | 750 / 0 / 0; browser 5/5 (disposable DB) | 0 |
| 419 focused | `on-419` | DB-free 444 / 0 / 0; release-gates 87 / 0 / 0; integration 220 / 0 / 0 | 0 |
| 411 focused | `on-411` | 3,279 / 0 / 0; integration 99 / 0 / 0 | 0 |
| 407 site-settings + site-design | `on-407` | 546 / 0 / 0 (before the A-1 fix: 56 / 1, exit 1) | 0 |
| 420 focused | `on-420` | 2,131 / 0 / 0 (before the C-1 fix: 493 / 1, exit 1) | 0 |
| 406 site-design + parity + settings | `on-406-admin` | 1,880 / 0 / 0 | 0 |
| 384 focused, after the merge with main | `c5dd16e1` | 438 / 0 / 0; integration 294 passed on the base copy | 0 |

**Skips:** the 24 DB-free skips are the documented no-source-root set (`docs/testing.md` §9) and match the CAND-M run file by file. **Invalidated run:** one Stream F typecheck run exited 2 because it shared a folder with a build; it was recorded as invalid and re-run clean.

## 17. Independent review findings

| Review | Subject | Result | Material findings and disposition |
|---|---|---|---|
| B1, B2, B3 (Fable) | CAND-M release delta | READY-WITH-CONDITIONS; 0 CRIT/HIGH/MED, 11 LOW, 21 INFO | §6 |
| RA (2 rounds) | ISSUE-351 release pack | ACCEPT-WITH-FIXES, then ACCEPT | H-1 (no off-host copy after Phase 3: E1 switch added); H-2 (a Phase 0 power cycle is a reboot: OD-4 changed); 11 MED and 5 LOW, all applied |
| R414 (2 rounds) | ISSUE-414 Candidate B | MERGE-WITH-FIXES, then MERGE | round-1 fixes applied (`a32fe011`, `466bf742`); N-1 (`process.binding` engine) recorded; requalification `8c6ae2f1` judged not safe on current evidence |
| RC (2 rounds) | ISSUE-417, ISSUE-418 | 417 MERGE; 418 MERGE-WITH-FIXES, then MERGE | B-M1 skipIf split fixed; 417 hardening (advisory lock, ORDER BY, key) |
| RD (2 rounds) | ISSUE-411 | MERGE-WITH-FIXES, then MERGE | M-1 provider reason published, fixed; M-2 automatic revalidation against D-232-3, removed; M-3 staleness claim, fixed; L-3/L-4/L-5 follow-ups; N-1 INFO |
| RE (2 rounds) | ISSUE-419 | MERGE, then MERGE | MED-1 (pre-existing) became ISSUE-421; LOW-1/3/4 fixed; R2-L1 (390 px) recorded |
| RF (3 rounds) | 407, 384, 420, 406 admin | final MERGE on all four | 420 C-1 MED (lost clicks) fixed; 406 R2-D1 MED (focus-ring clipping) fixed; the 406 guard edit was judged exact; LOWs recorded in the ledger |

Full reports: `docs/v2/evidence/overnight-20261222/review/`.

## 18. Remaining open issues by severity

Open 18:

- **High (1):** 367, Brownlow year page publishes unaccepted votes. This is CAND-M release scope.
- **Medium (7):**
  - 332: AFL API 2027 season operations (G1–G7 from 17 Mar 2027).
  - 351: host operations and the CAND-M release.
  - 352: backup and off-host recovery (from 7 Jan).
  - 357: ISR cache limits (the assessment needs a production journal read, which was not authorised overnight).
  - 376: award fan-out (release scope).
  - 419: discrepancy workflow (merged; your Q1–Q5).
  - 421: `data_issues` carry-over.
- **Low (10):**
  - 362: auth and log hygiene (from 7 Jan).
  - 383: the 1990 Bears award label (after the release).
  - 384: production first-kick-goal reload.
  - 405: design activation (preparation only).
  - 406: remaining focus residuals.
  - 408: ISSUE-404 production corrections.
  - 409: DEV coach divergence (your decision).
  - 411: public fixtures (your decisions and the deploy).
  - 414: Node majors (OD-N4).
  - 422: timing ceiling.

## 19. New issues discovered

- **419 (Medium, enhancement):** the ISSUE-416 workflow.
- **420 (Low):** B3-001 and B3-002.
- **421 (Medium):** `data_issues` resolutions are lost on rebuild and promotion. Pre-existing; found by review RE.
- **422 (Low):** a timing ceiling under host load.
- **Candidates recorded but not allocated:**
  - 406 G-1: Firefox 390, the public tab bar partly covers admin buttons.
  - 406 G-2: Chromium 390, `/admin/nl-search` table scroll.
  - 414 N-1: `process.binding('crypto').setEngine` not locked.

## 20. Storage reclaimed and remaining workspaces

**streamanator `/mnt/ssd`:**
- Free space: 456 GB at the start; the cycle peaked at 500 GB used (391 GB free) at 03:32; now 456 GB free again. That is about **65 GB reclaimed** from the peak, all of it this cycle's own workspaces, deleted by exact path:
  - V/life: 17 GB (the production data copy);
  - A, C, D, E, G: about 21 GB;
  - F, M, V: about 27 GB.
- **Kept:** `/mnt/ssd/afldb-overnight-20261222/` (63 MB). It holds:
  - `retained-logs-ACDEG.tgz` (59.8 MB, sha256 `e01f8304…`);
  - `retained-logs-FMV.tgz` (5.4 MB, sha256 `4b7b01e4…`);
  - `heavy.sh` and `locks/heavy.log`.

  Delete it whenever you like.

**Workstation:**
- Twelve cycle worktrees were removed: afldb-on-351/-414/-417/-418/-419/-411/-384/-406/-407/-420/-integ/-candm. Their local branches and the five validation branches were deleted.
- Ten merged remote branches were deleted, plus the pushed validation branch.
- The three Playwright MCP files this cycle wrote were deleted by name; the shared `.playwright-mcp` folder itself was kept.
- **Kept:**
  - `D:\tmp\overnight-20261222` (cycle record, returns, coordinator scripts and PR bodies);
  - `claude/on-414` local and remote (requalification `8c6ae2f1`, for OD-N4);
  - `D:\dev\afldb-on-records` until PR #110 merges.

**Not touched:** the ISSUE-350, 388 and 412b retained resources, the ISSUE-331 quarantine, the `.codex/` files, DEV's release and production.

## 21. Commands or actions still running

None. No cycle process, cluster, server or browser is running on streamanator or the workstation. The two `next-server` processes on streamanator are the shared DEV release and `streamanator_dashboard`, not this cycle's. Nothing is scheduled.

## 22. Unresolved security or data-integrity concerns

- **ISSUE-421 (Medium, data integrity):** accepted discrepancies reopen after a rebuild and promotion. This is pre-existing; the new page makes it reachable. Hold production use.
- **OD-12:** a production privilege change (two SELECT grants) that needs your recorded acceptance.
- **D-R2:** without an independent endpoint, a single compromise of streamanator `arm` reaches production and every off-host copy. This is why Option 2 is recommended.
- **ISSUE-414:** the rehearsal guard is hardened for Node 22. N-1 remains: the deprecated `process.binding` engine path is not locked.
- **Production data handling:** the CAND-M lifecycle rehearsal used a private restore of the verified 22 Dec production dump on streamanator. That copy (17 GB) was deleted by exact path at 03:33.
- **Security risks:** none accepted on your behalf.

## 23. Exact decisions required from you

Each item has its options and recommendation in the linked file.

**ISSUE-351, for the release** (`351/OWNER-DECISIONS.md`):
- **OD-1 (D-R2):** Option 2, a new independent VPS, started 23 Dec (recommended).
- **OD-2 (D-R3):** the sitting date. Recommended: Wed 30 Dec 19:30–22:00, with the Thu 31 13:30 fallback.
- **OD-3:** approve Phase 4 for Tue 29.
- **OD-4:** the Phase 0 route. Recommended: the Recovery Console first; no power cycle.
- **OD-6:** Astra starts 8b on `bb6bcb24` now.
- **OD-7:** keep the self-pin.
- **OD-7a:** confirm item 10 is met by DEV.
- **OD-8:** refrain from saving designs on production. (417 is now fixed on `main`, but not in CAND-M.)
- **OD-9:** data steps after D+1.
- **OD-10:** keep the D-R5 rule.
- **OD-11:** accept the 410 display change if the deadline is missed.
- **OD-12:** accept the migration 119 grant (required).
- **OD-13:** keep the packet.
- **OD-14:** 10 GB / 2,400 MB floors.
- **OD-15:** freeze `main` from the tag move.

**Raised by the overnight work:**
- **OD-N4 (414):** take requalification `8c6ae2f1`? Recommend **not yet**: no end-to-end rehearsal launch, and LD_AUDIT is unexercised on 24/26.
- **R-350-L1:** commit the 16 ISSUE-350 logs as-is (recommended). Separately, OWNER-BROWSER-350 is yours to do.
- **D-411-1..12** (`issues/open/AFLDB-ISSUE-411-DECISIONS.md`); then the DEV deploy with a Caddy reload.
- **419 Q1–Q5** (`419/OWNER-PRECHECKS.md`), and **421:** how acceptances carry across promotion. Hold production use until then.
- **422:** (a) document the quiet-host rule (recommended), (b) calibrated ceiling, or (c) opt-in perf block.
- **384 B-1:** let the declared round table decide outright, or keep NULL and surface the contradiction.
- **Optional (417):** a stale-tab guard on the main settings form, and the A-L4 audit.

## 24. Recommended next development sequence

1. **Today:** decide OD-1, OD-12 and OD-6. Start the endpoint provisioning and Astra 8b. Plan Phases 0–3 with the E1 switch.
2. **One DEV deploy of current `main`** (Classic, per the usual route) to give the merged work its DEV evidence. Before it, reload Caddy on DEV for 411.
   - DEV smoke: `/search?q=` in Firefox (407); an admin page at 1440 on Windows (406 R2-D4); a 420 menu check through the admin preview; `/seasons/2027/fixtures` (411); the 419 page with the writers run on DEV (Q1–Q5).
   - This does **not** change CAND-M, which stays the production candidate.
3. **Hold every other `main` merge from the tag move until row N** (OD-15).
4. **After the release:**
   - 383/384/408 production data steps;
   - ISSUE-421 design and implementation, before any production discrepancy acceptance;
   - 422 doc note;
   - 414 N-1;
   - 406 Firefox 390 tab bar;
   - 411 follow-ups L-3/L-4/L-5.
5. **From 7 Jan:** 352 and 362. **From 17 Mar 2027:** 332 G1–G7.
