<!-- DOC: ISSUE-388 P6 owner final-closure decisions of 19 Dec 2026 (verbatim), exception mapping, closure-review dispositions, exit verdict -->
<!-- UPDATED: 2026-12-19 -->
# ISSUE-388 P6: owner's final-closure decisions (19 December 2026)

Recorded by the main session from the owner's message of 19 Dec 2026, received after PR #78 was merged (`origin/main` `c0696402`),
`c0696402` was deployed to DEV and the independent closure verification (`results/closure-20261219.md`) was running. The message is
reproduced without change. It is a **current** owner decision; it continues the authorisation in
`OWNER-DECISIONS-20261219-COMPLETION.md` and does not rewrite it.

## Owner message (verbatim)

> Continue P6 through final closure. The existing authorisation remains
> in effect.
>
> My remaining owner decisions are as follows.
>
> 1. Worktree
>
> Retain D:\dev\afldb-issue-388 and its local branch.
>
> Do not modify, move, archive or delete the five protected .codex/
> files. Record the retained worktree as an intentional cleanup
> exception. It must not block P6 closure.
>
> 2. Remaining visual exceptions
>
> I accept the following as LOW residual exceptions, subject to the
> existing evidence confirming that all meaningful content remains
> accessible and readable:
>
> - Club Archive empty search header clipping on
>   /records/first-kick-goal?q=zzzzqx at 360 and 390 px, provided
>   the complete headers remain reachable through horizontal scrolling.
> - The remaining 2–4 px of padding beneath weak edge shading.
> - The start of wide final columns beneath pinned cells in Footy
>   Record and Club Archive, provided all content remains reachable.
> - Stats Desk 2026 Semi Final 2 px clipping, provided readability
>   is unaffected.
>
> Record these explicitly against their finding identifiers in the
> readiness packets and owner decision record.
>
> Do not treat this acceptance as permission to ignore inaccessible
> content, functional defects or material accessibility problems.
>
> 3. Independent closure review
>
> Allow the independent closure review to finish.
>
> Assess every finding against the approved P6 exit criteria and
> amended Option A.
>
> Resolve genuine blockers within the existing authorisation.
> Do not reopen previously accepted findings without contradictory
> evidence.
>
> Confirm that the regenerated Classic reference and corrected
> post-deployment body and SEO checks provide valid final evidence.
>
> Record the premature workspace removal as a process lesson for
> future phases. Require future cleanup to confirm that all dependent
> validation workers have finished before removing their resources.
>
> 4. Final closure
>
> If all applicable exit criteria, including E12, are satisfied:
>
> - Mark P6 COMPLETE.
> - Retain Footy Record, Stats Desk and Club Archive as READY.
> - Retain Classic as the only LIVE design.
> - Update the issue plan, readiness packets, issues.md,
>   IssuesIndex.md and CHANGELOG.md where applicable.
> - Preserve the mandatory future DEV switch-and-restore condition
>   before any non-Classic live activation.
> - Commit, push, review and merge the final records PR.
> - Verify the merged records against origin/main.
> - Remove B2–B5 after confirming the retained recovery backups.
> - Remove the completed remote branch after confirming it is merged.
> - Retain the protected local worktree and branch.
>
> Do not enable admin 21 merely to inspect the settings screen.
> Record that limitation accurately.
>
> Do not touch production.
> Do not begin P7.
> Do not close ISSUE-388 while further phases remain.
>
> 5. Final report
>
> Provide a concise final report including:
>
> - Independent closure verdict and finding dispositions.
> - E1–E12 and LA1–LA6 final status.
> - Final READY and LIVE matrix.
> - Final merged PR and commit hashes.
> - DEV release and worker verification.
> - Retained backups and evidence archive.
> - Cleanup completion and exceptions.
> - Outstanding issues and accepted limitations.
> - Remaining ISSUE-388 phases and the recommended next step.
>
> Continue through completion without stopping for further routine
> approvals.

## 1. Worktree exception (owner item 1)

`D:\dev\afldb-issue-388` and local branch `claude/issue-388-p6` are **retained by owner decision**: an intentional cleanup exception
(inventory D1), not an open P6 item. The five protected `.codex/` files (exception PX-1, 15 Dec) were not modified, moved, archived or
deleted. Inventory D3 and D4 (screenshots and agent returns) were archived and verified before any original was removed
(`D:\afldb-retained\issue388-p6-20261219\`, below); the returns folder is still present in the retained worktree as well.

## 2. Residual visual exceptions accepted by name (owner item 2), each against its identifier

The owner's condition for each is in the right-hand column. "Met" means the existing evidence shows it; how is stated. None of these is
inaccessible content, a functional defect or a material accessibility problem on the evidence below.

| Owner's item | Identifier(s) | Design(s) | Condition | Outcome and evidence |
|---|---|---|---|---|
| Empty search header clipping, `/records/first-kick-goal?q=zzzzqx`, 360 and 390 | **RA-01 F-003** (also listed in `results/final-measure-summary-20261219.md` section 5 as LOW F-003) | Club Archive | the complete headers remain reachable through horizontal scrolling | **Met.** The table has a head row and no body row. The cut head text (69.6 px at 360, 39.6 px at 390) is less than the region's scroll range (82 px, 52 px), so scrolling to the end brings all of it into view; the region is keyboard-focusable (`tabindex` 0, no `NOTAB` flag) (`results/ra01-summary-20261219.md` section 1, `final-ra01-json.tgz` `audit-x360-ca.json` / `audit-x390-ca.json`: `max` 82 / 52, `tab` 0, `rows` 0). The audit's `LASTCOL` flag on these pages is an artefact of the tool: it tests the last cell of body rows, and there are none (`tools/region-audit.cjs:33`) |
| The remaining 2-4 px of padding beneath weak edge shading | **RA-01 F-004** (Footy Record 12 regions: std 8, 360 8, 834 10, 1024 2 rows; Club Archive 3 regions: std 2, 390 8 rows, 360 CUE-R 2) | Footy Record, Club Archive | content accessible and readable | **Met.** Every case is classed `PADONLY` with glyph cut 0 (the classifier cannot print `PADONLY` with a cut glyph); after the RA-01 fix no text is cut under a weak shade in either design except F-003 (`ra01-summary` sections 1 and 5; `final-measure-summary` section 1). Stats Desk's equivalent cases (L-C1-01, RA-06) were already accepted by name on 19 Dec (`OWNER-DECISIONS-20261219-COMPLETION.md`) |
| The start of wide final columns beneath pinned cells | **RA-01 F-005**: Footy Record `/records/first-kick-goal` NOTE column (16 rows at 390), `/coaches/dan-minogue-20` venues "GF" (1 row); Club Archive `/records/first-kick-goal` NOTE column (12 rows at 390 and at 360), `/clubs/compare` (17 rows at 360) | Footy Record, Club Archive | all content remains reachable | **Met.** At max scroll a left-aligned last cell wider than the window beside the pinned cell starts under it; scrolling back a little shows its start. Pinned cells at max scroll: 0 clipped; last column at max scroll: no clipped glyph (`ra01-summary` section 3) |
| Stats Desk 2026 Semi Final 2 px clipping | **SD Semi Final 2026 at 1024** (row "2026 Semi Final at 1024" of `READINESS-STATS-DESK-20261219.md`; measured in `SD-TARGETED-INVESTIGATION-20261218.md` section 2; `results/c1-summary-20261218.md:135-136`) | Stats Desk | readability is unaffected | **Met.** 2 px of the trailing edge of the last glyph of "CROWD", "59,725" and "36,026" at scroll 0; every character stays identifiable (frames `out/sf-1024-start-region.png` and `out3/cue-compare-zoom-right-edge.png` of the 18 Dec investigation, viewed again by the main session on 19 Dec from the archive, SHA-256 equal to its manifest); the region scrolls 8 px to show the whole value and has carried a visible edge shade since C1 (107 / 103) |

Not part of this acceptance and unchanged: Footy Record `/coaches/dan-minogue-20` coach-clubs "FINALS" (2 rows, light and dark, the start of
the first unpinned cell sits under the pinned cell at scroll 0; at max scroll it is clear, `final-ra01-json.tgz` `probe-shade4-fr.json`
`eMax.firstCov` 0). It stays listed in the Footy Record packet as LOW, judged non-material by the main session; the owner may reverse it.

## 3. Independent closure verification (owner item 3)

`results/closure-20261219.md` (afldb-closure, finished 19 Dec 2026 ~09:35Z): **PASS-WITH-FLAGS**: no CRIT, HIGH or MED; 3 LOW and 4 INFO,
all about wording or the evidence trail; no code finding. tsc 0, eslint 0, focused vitest 588 passed + 25 Linux-only skipped (613, equal
to the Linux run), 54 acceptance identifiers identical to the review's list. Assessed against E1-E12 and amended Option A:

| Flag | Grade | Bears on | Disposition |
|---|---|---|---|
| C-01 | LOW | R2 packet accuracy | **Resolved** (wording): Club Archive packet RA-01 row now separates the 3 padding-only regions from the 4 F-003 rows; Footy Record row states its unit |
| C-02 | LOW | E12 / Visual Evidence Mandate (prose must not exceed frames) | **Resolved** (wording): the three packets now say which F-002 frames were viewed; the dark "before" frames of FR, CA and the SD bar case were not viewed (measurement covers them, rule 8; RA-05) |
| C-03 | LOW | E9 | **Resolved** (wording): `READINESS-COMMON` E9 now carries the F-002-INFO qualification (a Tab in the first ~1 s after load on the two largest Club Archive club pages; 1 and 5 failures at the 150 ms settle, 0 of 8,128 at 2 s) |
| C-04 | INFO | E2, LA4 | **Resolved by evidence**: mutation check run on 19 Dec (`results/ra02-mutation-check-20261219.txt`): with the gate removed exactly the refusal test fails (16/17); file restored byte-identical (SHA-256 equal), 17/17 |
| C-05 | INFO | disclosure | **No action**: the edit is disclosed in the diff, commit 82694f32, `final-validation-summary` G and the assessment; not drift |
| C-06 | INFO | comment only, `src/lib/site-design-coverage.ts:21-22` ("no design is ready") | **Deferred, recorded**: a comment-only change would put code on `main` that DEV does not run; carried to the next ISSUE-388 code change (7k resume point). No behaviour effect |
| C-07 | INFO | API registry | **Recorded**: `regen-registry` / `api-diff` were not authorised for the check; no route, server action or migration changed; the ten new exports are internal to `PinnedFocusReveal.tsx`. The next phase's closure re-derives the baseline |
| C-08 | INFO | ordering | **No action**: the intermediate flag commits are not validated revisions; every readiness claim rests on `ac35f473` |

No flag is a blocker under E1-E12 or LA1-LA6, and none gives contradictory evidence against an accepted finding, so no accepted finding is
reopened.

**Regenerated Classic reference: valid.** The final browser suites need a Classic not-recorded file. The reused one (from the `11eabb7a`
Classic build) was deleted with its workspace mid-run; worker 158 regenerated it on the final Classic candidate at `ac35f473` (driver
phase `pw-classic-nr`, 5 passed, 54 skipped, keys `p3 p4 p5 p6`, SHA-256 `b1c608b7...`; `results/final-measure-summary-20261219.md`
section 3, `final-pw-classic-nr*.txt`). This is the stronger comparison (same code as the designs under test). The design suites' results
(FR 37, CA 37, SD 38 passed; 0 failed) therefore stand.

**Corrected post-deploy body and SEO checks: valid.** The first `post-body` and `post-seo` passes answered from the pre-deploy fetch cache
(`post-seo`: 206 answers from the cache) and are void. The cache was moved aside and both re-run: `post2-body` 186 routes, 0 failing,
0 answers from the cache, every answer from BUILD_ID `6JMvTHwB5DFXw-6e6Zp4c`; `post2-seo` 206 comparisons, 0 different, 0 from the cache
(`results/finaldev-20261219/host-phases.txt:787-984`, `README.md`). Only the re-runs are counted.

**Process lesson (binding on future phases): premature workspace removal.** On 19 Dec at 06:01-06:02Z the main session removed the 17 and
18 Dec loopback workspaces while worker 158 (final measurement and browser suites) was still running and depended on a file inside one
of them (`classic-nr.json`). The worker regenerated it (above), so no evidence was lost, but the removal was premature. **Rule for every
future ISSUE-388 phase:** before removing any workspace, build, server, kit or backup, list every worker, orchestrator and background
job that may read it, confirm each has finished (return written, process gone), and record that check in the cleanup log next to the
removal. A worker still running is a dependency even when its brief does not name the resource.

## 4. Limitation recorded: `/admin/settings` not inspected (owner item 4)

R5 asks that `/admin/settings` show the design ready. The screen needs a signed-in administrator; admin 21 stays disabled and was not
enabled for this (owner). What was verified instead: the deployed server bundle of `c0696402165f-6JMvTHwB5DFXw-6e6Zp4c` holds
`{classic:!0,"footy-record":!0,"stats-desk":!0,"club-archive":!0}` (2 occurrences), the live checkout's `src/lib/site-design-names.ts`
has all four `true`, anonymous `/admin/settings` answers 307 to `/admin/login`, and the focused tests prove that a ready design is
selectable through the authorised save path (`admin-settings-actions` 17/17). **The rendered settings screen itself was not seen.**

## 5. Exit verdict

E1-E12 and, for each design, R1-R5 and LA1-LA6 (replacing L1-L3 by the owner's Option A) are met; the selection census was repeated at
the exit. Final table: issue plan 7k row P6-EXIT; per-criterion evidence `READINESS-COMMON-20261219.md` section 2 and
`LIVE-SWITCH-CRITERION-20261219.md`. **P6 COMPLETE, 19 December 2026.** Footy Record, Stats Desk and Club Archive READY; Classic the only
LIVE design. ISSUE-388 stays open (later work below). The mandatory future condition stands, verbatim: "Before any non-Classic design
becomes LIVE anywhere, perform the full approved DEV switch-and-restore sequence through the real deployment route under separate owner
authorisation."

Closing actions after the records merge (owner item 4; results in the final report): verify the merged records against `origin/main`;
remove backups B2-B5 (`/home/arm/backups/afldb-i388-p6-dev-20261217T161136Z`, `-20261217T042928Z`, `-20261216T101025Z`,
`afldb-i388-p5-dev-20261214T073613Z`) after confirming B1 (`afldb-i388-p6-dev-20261218T201327Z`, verified, rollback to `3208d929`) and
B0 (`afldb-i388-p6-dev-20261219T090224Z`, verified, the newest; rollback to `8cac2953`) are present and verified; delete remote branch
`claude/issue-388-p6` after confirming it is merged. The local worktree and branch are retained (section 1).
