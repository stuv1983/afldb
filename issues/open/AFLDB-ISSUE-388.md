# AFLDB-ISSUE-388 — Admin-selectable site designs: Footy Record, Stats Desk, Club Archive

**Status:** Open · Low (enhancement) · Frontend / design · opened 8 December 2026.
**Plan state:** rev 6 (8 Dec 2026), REVIEWED: r3 review PASS (no CRIT/HIGH,
`documentation/plans/PLAN-issue388-site-designs-REVIEW-r3.md`) on rev 3; rev 4 folds r3's 6 MED and 9 LOW
items (section 7c) and was not separately re-reviewed; rev 5 records the owner's answer to D-388-9 (option a)
and changes nothing else. Earlier rounds: launch review BLOCKED, r2 BLOCKED (both folded in). No owner decision
open. Nothing implemented. **P1.0 done 8 Dec 2026** (rev 6: reference export and Classic baseline, `SHA256SUMS`
`8cc99251…d6c4`; workspaces and tagged search-log rows deleted afterwards, 117 of 125 entries verify locally,
section 5.1). P1a approved by the owner 8 Dec 2026. **Rev 7: P1a implemented (8 Dec 2026), branch
`claude/issue-388-p1a`, local commits, not pushed; exit criteria run on loopback builds on the DEV host PASS, the
deployment-dependent ones PENDING owner approval (section 4 row; evidence `issues/open/AFLDB-ISSUE-388-evidence/p1a/`).
P1a is not exited.** **Rev 8 (9 Dec 2026): the three "important" findings of the PR #41 review fixed (owner-approved),
local commits on `claude/issue-388-p1a`; dispositions 7e.** **9 Dec 2026: P1a deployed to DEV (`63cfda76`, BUILD_ID
`LPCOx097BYPjR0eN-kt7c`); every P1a criterion PASS; P1a COMPLETE (section 4 row). Next phase P1b.** **Rev 9 (9 Dec 2026): P1b implemented on
local branch `claude/issue-388-p1b` (not pushed); loopback criteria per `issues/open/AFLDB-ISSUE-388-evidence/p1b/README.md`;
P1b-F5 open (7f); PR, review, DEV deploy PENDING. P1b is not exited.** **Rev 10 (9 Dec 2026): the owner-chosen
F5 fix (distinct self-hosted family names) does not remove the first-render miss; tried, reverted, F5 open (7f).**
**Rev 11 (9 Dec 2026): owner accepted the swap as declared difference 3.6 (5); the equality check now loads fonts
before measuring (`938d896f`); P1b-F5 resolved; every loopback criterion PASS; P1b READY FOR REVIEW (E6/E8 on DEV, E9
and the owner eyeball PENDING). P1b is not exited.** **Rev 12 (9 Dec 2026): PR #45 review findings R1-R3 fixed with
regression checks (7f); pushed to draft PR #45.** **Rev 13 (9 Dec 2026): design fonts self-hosted; Stats Desk under
its own family names (F-001); every check re-run PASS.** **Rev 14 (10 Dec 2026): 3.5 "A new build" is an observation
(owner option 1 on P1b DEV deploy review F-001). P1b deployed to DEV (`82572c61`, BUILD_ID `zwje8pHoft6oiSNPo04k6`); E6
PASS on the DEV cluster; E8 observed the preview surviving the in-place redeploy (P1b-F6, production key reuse open).
P1b is not exited (review, merge, owner eyeball PENDING).** **Rev 16 (10 Dec 2026, records only): PR #45 is merged
(`f9fe2837`); the P1b exit waits only on the owner's eyeball. One consolidated owner decision request is in section 6a.** **Rev 17 (10 Dec 2026): 6a answered and executed (section 6a outcome); the owner accepted the 6a-4 review as is. P1b EXITED 10 Dec 2026. Next phase P2: its launch review (afldb-reviewer) comes before any P2 change.** **Rev 18 (10 Dec 2026): P2 execution plan written (`documentation/plans/PLAN-issue388-p2-execution.md`, branch `claude/issue-388-p2` from `0fcf7e91`); owner chose to reactivate admin 21 for the P2 loopback 5.4/5.5 re-run. Launch review PENDING; no P2 code before it passes (7g).** **Rev 19 (10 Dec 2026): P2 launch review PASS-WITH-MED (0 CRIT, 0 HIGH, 15 MED; `documentation/plans/PLAN-issue388-site-designs-REVIEW-p2.md`); every MED accepted and folded into the execution plan section 12; dispositions 7g; 3.9 gains the club-slug wording (R6-388-06). P2 implementation started.** **10 Dec (night): S1-S3 committed (`f8d2372e`, `39d14944`); S4a run: Classic clean, design failures P2-F5..F8 open (7g); S4b not started; orchestrator handoff at its context ceiling, resume point in 7g.** **10 Dec (later): P2-F5..F8 fixed (`ff28e2a5`) and closure F-001 fixed (`aac05a94`, P2-F10); loopback re-runs r2/r3 on the DEV host: E1, E3-E7, E9 PASS; S4b (admin 21, owner-approved) E8 PASS; S5 closure run (flag report, API baseline PENDING: phaneslight scripts not authorised); P2-F11 (FR `/draft/[year]` table scrolls in-region at 1440) open; all P2 workspaces deleted. P2 implemented; exit criteria PENDING (E10: push, PR, review, merge, DEV window, owner eyeball). Evidence `issues/open/AFLDB-ISSUE-388-evidence/p2/README.md`.** **Rev 20 (11 Dec 2026, orchestrator run 3, owner approvals of 11 Dec items 1-7):**
- P2-F11 fixed (`e6a75635`); PR #59 reviewed (PASS-WITH-MED; P2PR-01/-02 fixed `bb89d97c`); closure clean.
- **PR #59 merged `ae697d89`**; DEV deployed through the gate (release `ae697d89dfce-quBzYmYJ1tc3uAegbuIYV`, Classic); E7 and E8
  PASS on the DEV cluster.
- Visual review of every no-reference frame done (`p2/EYEBALL-20261211.md`, contact sheets for the owner).
- Tagged search rows deleted; `doc-index` done.
- **Rev 21 (11 Dec 2026): the owner accepted the P2 contact sheets. P2 EXITED 11 Dec 2026.** E1-E10 all met.
- The owner deactivated admin 21 through `/admin/admins` (audit row `admin.deactivated` 22:11:59Z, by the owner's account,
  target id 21). A read-only census afterwards showed disabled, 0 active and 0 not-revoked sessions, audit kept (7g P2-A21).
- **P3 launched 11 Dec 2026** on `claude/issue-388-p3` from `8ef7c1af` (owner launch decisions: command authorisation as
  listed, admin 21 reactivated for E8, end gate through merge and DEV deploy). Launch review PASS-WITH-MED (7h); execution
  plan `documentation/plans/PLAN-issue388-p3-execution.md` sections 8-9 binding. P3 in progress, not exited.
- **Rev 24 (11 Dec 2026): P3 implemented, merged and on DEV; P3 is not exited.** PR #62 merged `a3dd404c`; DEV serves
  release `a3dd404cade1-elnTKhl_6ap-6pW7OW-Ba` (Classic). E1-E9 PASS (E8 on the DEV cluster only, owner ruling). Admin 21
  sessions revoked and secrets shredded; 0 tagged search rows (verified transaction, 0 deleted); deploy workspace deleted. **P3 exits when the owner
  accepts the contact sheets (`p3/EYEBALL-20261211.md`) and deactivates admin 21 in `/admin/admins`.**
- **Rev 25 (11 Dec 2026): the owner accepted the P3 contact sheets and deactivated admin 21. P3 EXITED 11 Dec 2026.** E1-E10
  all met. Admin 21: audit `admin.deactivated` 08:13:53Z by the owner's account, target id 21; read-only census `after-deactivation` PASS 08:14:23Z: disabled, 87 sessions, 0 not revoked, 0 active, audit kept (7h P3-A21). Next phase P4: its launch review comes first.
- **Rev 29 (12 Dec 2026): P4 implemented, merged and on DEV; P4 is not exited.** PR #65 merged `03411d33`; DEV serves
  release `03411d33b4bc-_Ct0as38o_o8Zd9T1tvXJ` (Classic). E1-E9 PASS, E8 on the DEV cluster only (owner ruling). Admin 21
  sessions revoked (0 active) and secrets shredded; 4 tagged search rows deleted (verified transaction); every P4 DEV-host
  workspace deleted. **P4 exits when the owner accepts the contact sheets (`p4/EYEBALL-20261212.md`)**; the owner also
  deactivates admin 21 and rules on P4-E1-LAYOUT, V-SD-02 and V-FR-01 / R10-388-02 (7i).
- **Rev 30 (12 Dec 2026): the owner accepted the P4 contact sheets and deactivated admin 21. P4 EXITED 12 Dec 2026.** E1-E10
  all met. Admin 21: audit row 1497 `admin.deactivated` 20:20:45Z (11 Dec UTC) by the owner's account, target id 21; read-only
  census `after-deactivation` PASS 20:21:11Z: disabled, 91 sessions, 0 not revoked, 0 active, audit kept (7i P4-A21). The
  rulings P4-E1-LAYOUT, V-SD-02 and V-FR-01 / R10-388-02 were accepted by the owner the same day (owner, 12 Dec 2026: "accept all three rulings") (rev 31; no work).
  Next phase P5:
  execution plan and launch brief to draft, then its launch review first.
- **Rev 32 (12 Dec 2026): P5 execution plan and launch brief DRAFTED; not launched.** Branch `claude/issue-388-p5` from
  `origin/main` `0c75e90b` (PR #66 merged). Plan `documentation/plans/PLAN-issue388-p5-execution.md` (interpretations
  P5-I-1..18, steps S0-S6, criteria E1-E10) and brief `documentation/plans/PLAN-issue388-p5-launch-brief.md`. Next: the
  owner's three launch decisions, then the launch review first, in a fresh session.
- **Rev 33 (12 Dec 2026): P5 LAUNCHED.** Owner launch decisions: commands as listed in plan section 13 (API-merge fallback
  NOT approved), admin 21 option (a) (loopback and DEV), end gate through merge and DEV deploy (production excluded). Launch
  review PASS-WITH-MED (0 CRIT, 0 HIGH, 11 MED; 7j); plan sections 13 and 15 binding. Live facts: the DEV service does not
  accept the run tag (A-3), and the stored Grid Solver audience on DEV is `public` (P5-O-01). P5 in progress, not exited.
- **Rev 34 (12 Dec 2026): owner ruling "accept the 26 bytes, carry on".** P5-E1-LAYOUT accepted (+26 B Club Archive trail
  entry in the shared layout chunk, 66b5e07f kept; that delta only). The merge is no longer blocked on it (7j).
- **Rev 35 (12 Dec 2026): P5 implemented, merged and on DEV; P5 is not exited.** PR #67 merged `216000d4` (one guarded API
  merge, verified); DEV serves release `216000d47d6c-59UkLIDVmf1GHklNhqtij` (Classic). E1-E9 PASS (E8 on loopback and on
  the DEV cluster). Admin 21 sessions revoked (0 active), secrets shredded; 1749 tagged search rows deleted (verified
  transaction); every P5 DEV-host workspace deleted. **P5 exits when the owner accepts the contact sheets
  (`p5/EYEBALL-20261212.md`) and deactivates admin 21.** P6 not begun; production untouched.

## Revision history

| Rev | Date | Commit | State | Change |
|---|---|---|---|---|
| 1 | 8 Dec 2026 | `ecebec07` | PROPOSED | First plan; D-388-1 to D-388-5 approved. Launch review BLOCKED (HIGH R-388-01, -02, -03, -04, -08). Preserved in Git. |
| 2 | 8 Dec 2026 | uncommitted | AMENDED | Owner decisions of 8 Dec; live design as a build input; readiness; public-only design frame from code evidence; preview security and HTTPS proof; evidence contract; R-388 dispositions. r2 review BLOCKED (HIGH R2-388-01). |
| 3 | 8 Dec 2026 | uncommitted | AMENDED | r2 findings folded in: live-path proof that every design keeps routes static/ISR (3.3, 5.6); strict validator; positive Classic witness; release-gate edge cases; durable baseline; Playwright wiring; contract fixes; owner line D-388-9 OPEN. r3 review: PASS. |
| 4 | 8 Dec 2026 | uncommitted | REVIEWED | r3 MED/LOW folded in (7c): DEV gate before the build and read from the running service; declared differences and a frozen normaliser; merge-base comparison; no staff HTML in Git; reference boards in the repository; presentation parity checks. |
| 5 | 8 Dec 2026 | uncommitted | REVIEWED | Owner answered D-388-9: option (a), production tracing on for the design-switch release (sections 3.2, 4, 6, 7b). No other change. |
| 6 | 8 Dec 2026 | P1.0 commit | REVIEWED | P1.0 executed (section 4 row, 5.1 record): Classic baseline of `ecebec07`, `SHA256SUMS` `8cc99251…d6c4`; normaliser frozen with R5 and R6 (render-varying content) and an email redaction step for committed HTML. No design change. |
| 7 | 8 Dec 2026 | P1a records commit | REVIEWED | P1a implemented on `claude/issue-388-p1a` (local). Launch review of the P1a plan PASS-WITH-MED (`documentation/plans/PLAN-issue388-site-designs-REVIEW-p1a.md`); dispositions in 7d. Text changes only where implementation evidence required them: 3.2.2 (typegen exemption; config imports a dependency-free leaf), 4 (P1a row status). Design unchanged. |
| 8 | 9 Dec 2026 | PR #41 fix commits | REVIEWED | Three PR #41 review findings fixed (owner-approved 9 Dec); fix plan reviewed PASS-WITH-MED (7e). 3.2.3: `adopt` records the checkout's resolver record. 3.2.4: the DEV build is pinned to the gated design, proven before the build (exit 50) and its record checked before the restart (exit 51; PR41-R1, after the main-session re-review). 3.5: preview refuses, visibly, on an origin that is not a secure context; known DEV limitation. |
| 9 | 9 Dec 2026 | P1b records commit | REVIEWED (launch review of the P1b execution plan PASS-WITH-MED) | P1b implemented on `claude/issue-388-p1b` (local). R5-388-06 scope move written into section 4 (P1b row) and 5.2 (`format.test.ts` row); dispositions and P1b findings in 7f. Design unchanged. |
| 10 | 9 Dec 2026 | F5 records commit | REVIEWED (no design change) | Owner-chosen P1b-F5 fix (self-hosted Stats Desk faces under distinct family names, `fc5aa9ad`) checked first and disproved; reverted (`455f15c2`). 7f P1b-F5 row records the result; F5 stays open. |
| 11 | 9 Dec 2026 | F5 resolution commits | REVIEWED (owner decision, no design change) | Owner decision on P1b-F5: accept the swap. 3.6 gains declared difference (5) (design faces fetched on first use may reflow wrapper text once; not Classic). The capture spec's preset/layout equality loads every measured font before each measurement (`938d896f`). 7f P1b-F5 resolved. Every loopback criterion PASS; P1b ready for review. |
| 12 | 9 Dec 2026 | PR #45 review-fix commits | REVIEWED (owner instruction "Fix the three review findings and push to PR #45"; no design change) | Three important PR #45 review findings fixed (`be7d70ba`) with browser and static regression checks (`062beab6`); 7f PR45-R1 to R3. Classic untouched. |
| 13 | 9 Dec 2026 | `937fa0e7`, `be3591b2` and records | REVIEWED (owner instructions "Self-host the eight design font families and push to PR #45", "Use the upstream release files for Plex and Source Serif", "Give Stats Desk its own font family names") | 3.8: design fonts self-hosted with `next/font/local` (ISSUE-391 option (b) for the designs; Classic's three calls unchanged). F-001 (HIGH, found before push): a design face under a Classic family name leaked into Classic; Stats Desk moved to `AFLDB Stats Sans` / `AFLDB Stats Mono`; 3.6 gains the name rule and the E1 check that no Classic page requests a design font. F-002 (IBM hinting, Linux widths) declared in the evidence README. Every check re-run PASS. |
| 14 | 10 Dec 2026 | P1b DEV deploy records commit | REVIEWED (afldb-reviewer amendment review PASS-WITH-MED, A-001..A-012 applied; owner decision 10 Dec "Proceed with option 1") | 3.5 "A new build" rewritten as an observation: in-place rebuilds reuse `previewModeId` until `.previewinfo` expires; production key reuse an open follow-up (citation corrected to `deploy/release.mjs:1432-1437, 1485-1525`). R-388-18 / R2-388-10 rows: E8 no longer a criterion. P1b deployed to DEV; E8 found the preview survives (7f P1b-F6). |
| 15 | 10 Dec 2026 | records commit of the 10 Dec app-issues pass | **APPROVED 10 Dec 2026 (owner 6a-1: "Approve rev 15"); in effect, both changes merged** | 3.6 gains declared differences (6) ISSUE-391 and (7) ISSUE-389; 3.8's Classic `next/font/google` sentence is replaced (proposed text under 3.8); 5.1's comparison replaces each `<html>` `__variable` token on both sides and requires the count to stay 3. Evidence `docs/v2/evidence/app-issues-20261210/{i391,i389}/`. |
| 16 | 10 Dec 2026 | completion run b records commit | **Records only; no design change** (rev 15 stays PROPOSED) | ISSUE-391 (PR #55, `0878299f`) and ISSUE-389 (PR #51, `1ce8ceea`) are merged, so rev 15 items (6), (7) and the 3.8 replacement are what `main` now does and wait only for the owner's approval. P1b-F6 investigated read-only (7f row; production release builds do not reuse the preview key). Section 6a: one consolidated owner decision request (rev 15, F-002, P1b-F6, the eyeball, the 358 search-log rows, temporary admin 21). The P1a staff catch-all `admin/[...missing]` had raised the lint baseline by 5 `no-html-link-for-pages` errors (`ee16c658`); fixed on the completion-run branch, baseline back to 338/43. |
| 17 | 10 Dec 2026 | completion run c records commit | **Owner decisions 6a-1 to 6a-6 recorded and the 6a-4 review accepted (10 Dec); P1b EXITED; no design change** | Rev 15 approved and in effect. F-002 accepted as a permanent declared difference. P1b-F6 closed: preview-key separation measured on DEV after ISSUE-392's cut-over, static regression test added (`de27494c`). 6a-4 review recorded and accepted as is (`p1b/EYEBALL-20261210.md`, findings V-1..V-4 carried into P2/P3). 358 tagged search rows deleted on `afldb_dev`. Admin 21 deactivated by the owner on DEV (08:28:58Z; census confirmed). Section 6a outcome below. |
| 18 | 10 Dec 2026 | P2 plan commit on `claude/issue-388-p2` | **PROPOSED; launch review (afldb-reviewer) PENDING** | P2 execution plan `documentation/plans/PLAN-issue388-p2-execution.md`: early-return page branches with Classic JSX untouched (I-1, section 3 argument), club by slug through a derived SQL-free map (I-5, for the review), one-markup phone patterns (I-6), primitives `StatGroupSwitcher`/`PinnedColumnTable`/`SeasonCards`/`LineageStrip`, SD add-to-compare, V-2/V-4 fixes, V-1 observation only, visual evidence declaration (section 5), criteria E1-E10, DEV route. Owner decision 10 Dec (I-16): "Reactivate admin 21 (Recommended)" for 5.4 and 5.5 at P2. No design change to sections 3-5 |
| 19 | 10 Dec 2026 | P2 launch-review records commit on `claude/issue-388-p2` | **REVIEWED (P2 launch review PASS-WITH-MED)** | Dispositions R6-388-01..20 in 7g; execution plan section 12 binding. 3.9 gains the club-slug wording (ruling I-5). 5.2 presentation parity moves to `tests/site-design-parity.test.ts` (R6-388-02). No other design change |
| 20 | 11 Dec 2026 | P2 records commit on `claude/issue-388-p2-records` | **Records only; no design change** (owner approvals of 11 Dec, items 1-7) | P2 exit criteria met (owner acceptance of the contact sheets pending): P2-F11 fixed, PR #59 reviewed and merged (`ae697d89`), DEV deploy with E7/E8 on the cluster, visual review with contact sheets, tagged search rows deleted, `doc-index`. 7g gains P2PR-01..08, P2-V and P2-A21. Section 4 P2 row updated. P3 plan DRAFT |
| 21 | 11 Dec 2026 | P2 exit records commit on `claude/issue-388-p2-exit` | **P2 EXITED; no design change** | Owner: "admin 21 deactivated; contact sheets accepted, exit P2". Contact sheets accepted (E10 met). Admin 21 deactivation confirmed by its audit row and a read-only census. Section 4 P2 row, 7g P2-A21 and the resume point updated |
| 22 | 11 Dec 2026 | P3 launch-review records commit on `claude/issue-388-p3` | **REVIEWED (P3 launch review PASS-WITH-MED)** | Dispositions R7-388-01..22 in 7h; execution plan sections 8 (amendments) and 9 (authorisation) binding; no stylesheet split in P3 (R7-388-13); consent-declined captures recorded as a departure from 5.6 item 3's wording (R7-388-14) |
| 23 | 11 Dec 2026 | P3 records commit on `claude/issue-388-p3` | **APPROVED (owner, 11 Dec 2026: "accept P3-F1 as declared difference 8")** | 3.6 gains declared difference (8): Classic `/seasons/[year]` carries one fewer async chunk script (webpack folded the `UnmatchedPlayer` chunk into the season page chunk; same code, nothing added). 7h P3-F1 |
| 24 | 11 Dec 2026 | P3 records commits on `claude/issue-388-p3-records` | **Records only; no design change** (owner, 11 Dec: "skip loopback E8, run it only on DEV"; "admin 21 reactivated") | PR #62 merged (`a3dd404c`) and deployed to DEV; E7 and E8 PASS on the DEV cluster; admin 21 used, revoked and shredded (owner deactivates); tagged rows and the deploy workspace cleaned up; contact sheets and LOW list in `p3/EYEBALL-20261211.md`. Section 4 P3 row and 7h (P3-E8, P3-A21, P3-CLEAN) updated. P3 exit waits on the owner |
| 25 | 11 Dec 2026 | P3 exit records commit on `claude/issue-388-p3-exit` | **P3 EXITED; no design change** | Owner: "admin 21 deactivated; contact sheets accepted, exit P3". Contact sheets accepted (E10 met); the 29 LOW items stay as recorded. Admin 21 deactivation confirmed by its audit row and a read-only census. Section 4 P3 row, 7h P3-A21 and the resume point updated |
| 26 | 11 Dec 2026 | P4 drafts commit on `claude/issue-388-p4` | **P4 plan DRAFT; launch review PENDING; no design change** | P4 execution plan `documentation/plans/PLAN-issue388-p4-execution.md` (interpretations P4-I-1..16, steps S0-S6, criteria E1-E10) and launch brief `documentation/plans/PLAN-issue388-p4-launch-brief.md`, both DRAFT. Section 4 P4 row points to the plan |
| 27 | 11 Dec 2026 | P4 launch-review records commit on `claude/issue-388-p4` | **REVIEWED (P4 launch review PASS-WITH-MED); P4 LAUNCHED** (owner launch decisions 11 Dec: commands "Approve as listed", "DEV-only E8", end gate "Through merge and DEV deploy") | Dispositions R9-388-01..16 in 7i; execution plan sections 13 (authorisation) and 15 (amendments) binding; no stylesheet split in P4; S4b skipped by owner ruling. No design change |
| 28 | 11 Dec 2026 | P4 records commit on `claude/issue-388-p4` | **APPROVED (owner, 11 Dec 2026: "accept P4-F-001, reword declared difference 8 as recommended")** | 3.6 (8) reworded: the Classic `/seasons/[year]` `UnmatchedPlayer` chunk may be folded into the page chunk or split out (one async chunk script more or fewer, same 7,007 bytes of code). E1 judged under the reworded (8); any other split or fold difference at the final head (other code bytes, another route) goes to the owner. 7i P4-E1-mid-F-001 |
| 29 | 12 Dec 2026 | P4 records commit on `claude/issue-388-p4-records` | **P4 merged (PR #65, `03411d33`) and on DEV; E1-E9 PASS; not exited** | E8 PASS on the DEV cluster after the owner reactivated admin 21 (12 Dec); 4 tagged rows deleted; every P4 DEV-host workspace deleted; evidence README, `SHA256SUMS` and `EYEBALL-20261212.md`. 7i rows P4-E8, P4-S6 and the resume point. Open (owner): contact-sheet acceptance, admin 21 deactivation, rulings P4-E1-LAYOUT, V-SD-02, V-FR-01 / R10-388-02 |
| 30 | 12 Dec 2026 | P4 exit records commit on `claude/issue-388-p4-records` (PR #66) | **P4 EXITED; no design change** | Owner: "admin 21 deactivated; contact sheets accepted, exit P4". Contact sheets accepted (E10 met); the LOW items stay as recorded. Admin 21 deactivation confirmed by its audit row and a read-only census (a first check 14 s before the audit row read it enabled and held the exit). Section 4 P4 row, 7i P4-A21 and the resume point updated. Rulings P4-E1-LAYOUT, V-SD-02, V-FR-01 / R10-388-02 stay open |
| 31 | 12 Dec 2026 | P4 rulings records commit on `claude/issue-388-p4-records` (PR #66) | **Owner rulings: all three accepted; no design change** | Owner: "accept all three rulings". P4-E1-LAYOUT accepted as declared (+131 B inert Club Archive trail code in the shared layout chunk; no change). V-SD-02 accepted (Stats Desk 390 tables keep no pinned first column). V-FR-01 / R10-388-02 accepted as is (stored theme not applied on `notFound()` pages: the framework error shell, Classic included, pre-existing; no issue of its own). 7i rows and the resume point updated. No work |
| 32 | 12 Dec 2026 | P5 drafts commit on `claude/issue-388-p5` (from `0c75e90b`) | **P5 plan DRAFT; launch review PENDING; owner launch decisions open; no design change** | P5 execution plan `documentation/plans/PLAN-issue388-p5-execution.md` (interpretations P5-I-1..18, steps S0-S6, criteria E1-E10; E4 the `src/search/` guard, E5 the Grid Solver gate) and launch brief `documentation/plans/PLAN-issue388-p5-launch-brief.md`, both DRAFT. Section 4 P5 row points to the plan; 7i resume point replaced |
| 33 | 12 Dec 2026 | P5 launch-review records commit on `claude/issue-388-p5` | **REVIEWED (P5 launch review PASS-WITH-MED); P5 LAUNCHED** (owner launch decisions 12 Dec: commands as listed, API-merge fallback not approved; admin 21 option (a); end gate through merge and DEV deploy, production excluded) | Dispositions R11-388-01..20 and P5-O-01 in 7j; execution plan sections 13 (owner's words) and 15 (amendments) binding; rate-limited state struck to parity/unit (P5-I-11); `/players/compare` three branches (P5-I-4 (b)); no stylesheet split. No design change |
| 34 | 12 Dec 2026 | P5 records commit on `claude/issue-388-p5` | **APPROVED (owner, 12 Dec 2026: "accept the 26 bytes, carry on")** | P5-E1-LAYOUT accepted as declared: the +26 B `,"/match-search":"/search"` Club Archive `FILED_UNDER` entry (66b5e07f, F-S4a-02 fix) in the shared `app/layout-*.js` chunk that Classic loads; 66b5e07f kept. The acceptance covers that delta only: any other masked layout/error-chunk difference, or a different byte delta, in S4a3 or a later E1 is a new owner item and blocks the merge. 7j P5-E1-LAYOUT. No design change |
| 35 | 12 Dec 2026 | P5 records commits on `claude/issue-388-p5` after `f55eafd7` (records PR from `claude/issue-388-p5-records`) | **P5 merged (PR #67, `216000d4`) and on DEV; E1-E9 PASS; not exited** | S4a3, S5 re-check, end-gate review (R12-388-01 fixed), merge verified, DEV deploy and E7, DEV E8, 1749 tagged rows deleted, every P5 DEV-host workspace deleted; evidence README, `SHA256SUMS` and `EYEBALL-20261212.md`. 7j rows S4b through P5-S6 and the resume point. Open (owner): contact-sheet acceptance, admin 21 deactivation |
| 36 | 13 Dec 2026 | P5 visual review commits on `claude/issue-388-p5` (`01d8677a`, `e8ce9d75`, records `c327d244` and the end-gate records) and PR #69 to `main` | **E10 NOT accepted (owner, 13 Dec 2026); targeted visual review done; fixes in review, not merged, not on DEV** | Owner withheld E10 and ordered a targeted independent review (verbatim in 7j). Plan review PASS-WITH-MED (R13-388-01..07); verdicts in `documentation/plans/PLAN-issue388-site-designs-REVIEW-p5-visual.md`; C-012 HIGH (FR, CA) and V-FR-07 (b), V-CA-02, V-VR-03, V-CA-04, V-SD-06 MED fixed design-scoped with regression coverage; Classic E1 PASS; owner items O-1..O-7 not implemented; amendment 15.12; `p5/EYEBALL-20261213.md` |

## 1. Request and decisions

Owner request (8 Dec 2026): "add all to site and allow admin to set what ui is used", following the
design exercise on the canvas <https://claude.ai/artifact/FWvXisAJRUc85LaboHttxn> (three directions,
16 boards, comparison board; Stats Desk recommended there). Owner answers (8 Dec): every public page;
a new "Site design" switch (Classic, Footy Record, Stats Desk, Club Archive; default Classic; Classic is
still governed by Theme and Layout); admin-only preview before switching. Decisions in section 6.

## 2. Current state (verified 8 Dec 2026, read-only)

- `src/lib/site-settings.ts:591-633`: `SiteTheme` (5 presets) and `SiteLayout` (classic, sidebar); parsers
  are lenient (unknown → default, `:603-607`); keys at `:55-56`. The module has no server-only imports.
- `src/db/queries/site-settings.ts:76-97`: one `site_settings` read per request (React `cache`); getters
  swallow failures to defaults.
- `src/app/layout.tsx` is the ONLY layout that renders `<html>`, header, `PrimaryNav`, footer, `TabBar` and
  `ConsentBanner` (`:91-197`); it stamps `data-site-theme` / `data-site-layout` and the Classic font classes
  on `<html>` (`:116-122`) for every route. `src/app/admin/layout.tsx:19-41` is nested and adds only
  `.admin-shell`; `/admin/login` and `/beta` render inside the root chrome. No route group, no
  `global-error.tsx`; `src/app/error.tsx` is a Client Component; `src/app/not-found.tsx` is static.
- `src/app/admin/settings/actions.ts:41-141` saves every setting in one transaction and calls
  `revalidatePath('/', 'layout')`; a missing field parses to its default (`:92-93`).
- 20 public pages plus `sitemap.ts` and `sitemap-index.xml/route.ts` export `revalidate`; 50 public
  `page.tsx` files outside `admin/` and `beta/`; `/players/[slug]` prebuilds 500 slugs and renders the rest on
  demand into the ISR cache (`src/app/players/[slug]/page.tsx:56`, `:60-75`). Production runs 2 workers, DEV 4
  (`deploy/afldb.service:82-83`). Fonts are self-hosted by `next/font` (CSP `font-src 'self'`).
- A `revalidatePath` invalidation lives in each worker's heap and is lost on restart; a restart does not
  refresh a recent on-disk ISR entry (`src/lib/acquisition/season-revalidation.ts:11-21`; launch review Q-7).
  A new release starts with an empty ISR directory.
- DEV is plain HTTP on the LAN (`deploy/Caddyfile:142`; `playwright.admin-nav.config.ts:16`). A production
  build's Draft Mode cookie is `HttpOnly; Secure; SameSite=None` (launch review Q-4). Worker identity
  headers exist only with `AFLDB_TRACE_REQUESTS=on` (`deploy/server-cluster.mjs:147`, `:203-206`), which DEV sets.
- Grid Solver is gated by `requireAudience` (`src/lib/auth/audience.ts:31-38`) and absent from
  `src/lib/site-nav-model.ts`; staff reach it at `/admin/grid-solver`.

## 3. Architecture (binding for implementation)

### 3.1 Selection versus live design (D-388-5 as amended)

- `SiteDesign = 'classic' | 'footy-record' | 'stats-desk' | 'club-archive'`, `SITE_DESIGNS`,
  `DEFAULT_SITE_DESIGN = 'classic'`, `SITE_DESIGN_READINESS` (3.3) and
  `SETTING_KEYS.frontendDesign = 'site.frontend_design'` in `src/lib/site-settings.ts`. Two functions:
  **`isSiteDesign(value)`, strict** (a known design or nothing), used by every write and every gate:
  `saveSiteDesign`, `startSiteDesignPreview`, preview-claim verification and the build resolver; and
  **`parseSiteDesign(value)`, lenient** (unknown → `classic`), used only for display reads. No migration,
  seed or grant (launch review section 5).
- **The stored value is the SELECTION for the next release, never the live design.** The LIVE design is a
  build input: `next.config.ts` sets `env.AFLDB_SITE_DESIGN_BUILT`, which Next defines for every compiler at
  build time (`next/dist/build/define-env.js:54`, `:62`; `env.md:53`). This is the repository's first use of
  `env`. Every worker started from one release serves one design, and ISR regeneration at any time renders the
  same design, because nothing at runtime reads the selection.
- Saving is its own Server Action, `saveSiteDesign`, in `src/app/admin/settings/actions.ts`, on its own form
  (the separation `sendTestEmail` uses, `:143-151`), so a stale Settings tab can never reset the selection.
  It calls `requireCapability('site.settings')` first; refuses (error, no write, no audit) a value that is not
  `isSiteDesign` or not ready (3.3); upserts the one row; audits `settings.design_selected`
  (`{ selected, previous, liveBuilt }`); calls no `revalidatePath`. Its message: "Saved as the design for the
  next release. The live site is unchanged until it is rebuilt and restarted through the release process."
- `/admin/settings` shows "Live in this release: <X> (build <BUILD_ID>)", "Selected for the next release:
  <Y>", a notice when they differ, each design's readiness, Preview buttons (3.5), and "Theme and Layout
  apply to Classic and to the admin pages; a non-Classic design ignores them."
- The per-worker acceptance of D-388-5 (no fan-out) stays in force for every setting still read at runtime
  (Theme, Layout, home layout, Grid audience and the rest), which keep today's behaviour.

### 3.2 Release path: build input, gate, per-worker verification, restore

1. **Build input.** `npm run build` becomes `tsx tools/build/resolve-site-design.ts && next build --webpack
   && node tools/build/prepare-standalone.mjs`. The resolver loads `.env` with `@next/env` `loadEnvConfig`
   (the loader `next build` itself uses, so it reads the database the build prerenders from), imports
   `isSiteDesign` and `SITE_DESIGN_READINESS` from `src/lib/site-settings.ts`, reads `site.frontend_design`,
   and writes `site-design.build.json` (gitignored, repository root:
   `{ design, source, readAt }`). Sources: `db`; `env` (an explicit `AFLDB_SITE_DESIGN`); `env-unready`
   (`AFLDB_SITE_DESIGN` plus `AFLDB_SITE_DESIGN_ALLOW_UNREADY=1`, for the live-path proof only, 3.3).
   Readiness applies to `db` and `env` alike. **It fails the build, never falls back, on** a database read
   error, a stored value that is not `isSiteDesign`, or an unready design without the unready switch. An
   absent row resolves `classic`. The resolver cannot import the application's `server-only` client
   (`src/db/client.ts:7`); it opens its own `postgres` connection from `DATABASE_URL` after
   `loadEnvConfig(dir, false)`. It also has a no-write mode (`--check`) that prints the resolved design and
   writes nothing, used by the DEV gate.
2. **Config.** `next.config.ts` becomes a phase function (`01-next-config-js/index.md:85-88`). In
   `PHASE_PRODUCTION_BUILD` it requires `site-design.build.json` and throws if absent (the resolver is its only
   writer, so a direct `next build` cannot skip readiness); in other phases (`next dev`) it uses
   `AFLDB_SITE_DESIGN` or `classic`. `next typegen` loads the config under `PHASE_PRODUCTION_BUILD` too
   (`next/dist/cli/next-typegen.js:81`), so the `next` CLI's own `typegen` command is exempted by its argv
   token (R4-388-01, 7d). The config imports the design names from the dependency-free
   `src/lib/site-design-names.ts` (re-exported by `site-settings.ts`): Next's config transpiler cannot resolve
   `@/` imports (P1a host build, 7d).
3. **Release record and gate (production, `deploy/release.mjs`).** `build` refuses `source: "env-unready"`;
   reads the resolution record from the workspace before the source is removed (`release.mjs:1111`); writes
   `siteDesign: { design, source }` into `release.json`; prints it on `RELEASE READY`. When the candidate's
   design differs from the serving release's, the boot smoke **refuses unless it rendered `/`** (a claim could
   be minted, so `/` answered 200, not the 307 the smoke otherwise tolerates, `release.mjs:864-875`), asserts
   the design witness (3.2.5) on `/`, and asserts `x-nextjs-cache` on a second request for one ISR path.
   `promote` prints the serving and candidate designs and refuses a change unless
   `--accept-site-design <design>` names the candidate's; the refusal text names both exits (accept, or rebuild
   with `AFLDB_SITE_DESIGN=<serving design>`). A serving release with no `siteDesign` (every pre-388 release)
   reads as `classic`; a candidate built from a pre-388 revision has no record and reads `classic` with
   `source: "none"`. `adopt` (`release.mjs` `adoptSiteDesign`, rev 8) records the checkout's
   `site-design.build.json` when present: its design and source, as `build` does; `env-unready` refused; a
   `--site-design` that disagrees refused; a record newer than the in-place `BUILD_ID` refused (the resolver writes
   it before `next build`, so it belongs to a later build that did not finish; the refusal names both exits). Known
   limit: one-directional, an older record left by a different build is not detected. A checkout with no record (a
   pre-388 bundle) records `classic`, or `--site-design <design>`, with `source: "adopted"`. One unit case each. `status` prints the serving release's design. The
   restart stays the operator's attended step.
4. **DEV (`deploy/sync-dev.ps1`).** A new remote step runs **before** `npm run build` (`sync-dev.ps1:353`):
   `resolve-site-design.ts --check` (no write) gives the design the build would bake; the design DEV is serving
   is read from the running service (the `site-design-check` witness reader against `http://127.0.0.1:3100`
   with the minted claim), never from the resolver's own record. Unreachable or ambiguous, or a difference
   without `-AcceptSiteDesign <design>` naming the resolved design: refuse before any build, writing nothing.
   `source: "env-unready"` is refused outright. The build then runs as `AFLDB_SITE_DESIGN=<gated design> npm run
   build` (rev 8), so a selection saved after the gate cannot reach it. `next build` replaces `.next/standalone` in
   place and `deploy/server-cluster.mjs:226` loads every (re-)forked worker from it, so the pinned resolution is proven
   first with `--check` (exactly `{"design":"<gated>","source":"env"}`, else exit 50, nothing built or written); the
   record the build wrote must then name the gated design, else exit 51, no restart, and the message says DEV is in a
   mixed state and must be rebuilt or restored. After the restart it runs the check below. Cases in
   `tests/sync-dev-static.test.ps1` and `tests/sync-dev-remote.test.sh`: the gate step precedes the build step;
   a refusal writes nothing; `env-unready` is refused.
5. **Per-worker check.** New read-only subcommand `node deploy/release.mjs site-design-check --url <base>
   --expect <design> --season <year> --club <slug> --player <slug-id> [--unmatched <path>]
   [--expect-build <BUILD_ID>] [--workers N] [--rounds R] [--env-file <path>]` (Node built-ins only; mints the
   smoke's beta claim, `release.mjs:779-787`; `--unmatched` defaults to a fixed non-AFLW path such as
   `/afldb-design-check-404`, because `/aflw/<unmatched>` already mismatches on hydration in Classic). Over fresh
   connections it requests `/`, `/seasons/<year>` (3600), `/clubs/<slug>` (86400), `/about`, `/privacy`, the
   on-demand player slug (one not in the prebuilt 500), and the unmatched URL. The design-change boot smoke's ISR
   path is `/` (`src/app/page.tsx:26`). **Witnesses:** every response must be status 200 (404 for the unmatched
   URL) with `text/html`; a redirect or any other status is a FAIL. A non-Classic design is witnessed by
   `data-site-design="<x>"`; Classic by the positive markers already in today's DOM (`data-site-layout=` on
   `<html>` and `class="site-header"`) together with the absence of `data-site-design`. **Caching:** for `/`,
   the hourly and daily routes, `/about`, `/privacy` and the on-demand slug, a repeat request must answer
   `x-nextjs-cache: HIT` (or `STALE`) and its `Cache-Control` must not contain `private` or `no-store`; anything
   else is a FAIL. With `x-afldb-worker` present (DEV) it fails unless every worker 1..N answered every path.
   Production attribution follows D-388-9 option (a) (section 6): `AFLDB_TRACE_REQUESTS=on` is set for the
   design-switch release, so the same every-worker rule applies on production. The pure helpers are unit-tested in
   `tests/deploy-release.test.ts`.
6. **Restore or hold.** (a) Fast restore: `release.mjs rollback` to the previous release, attended restart,
   `site-design-check --expect <prior>`; then re-save the prior design, or the next release republishes the
   newer selection. (b) Forward restore: save the prior design, build, promote with
   `--accept-site-design <prior>`, restart, check. (c) **Hotfix while a selection is pending:** build with
   `AFLDB_SITE_DESIGN=<serving design>` (record shows `source: "env"`), so promote sees no design change. DEV
   uses (b). All three go into a new "Site design releases" section of `docs/deployment.md`.
7. An older build ignores the unknown key and renders Classic (`034_site_settings.sql:14-17`).

### 3.3 Readiness (D-388-8)

- `SITE_DESIGN_READINESS: Record<SiteDesign, boolean>` is a reviewed code constant: `classic: true`, the
  three new designs `false` until their P6 flip. Classic is always selectable and previewable.
- Enforced by `saveSiteDesign` (refusal, nothing written), by the build resolver, and by `release.mjs build`
  and `sync-dev.ps1` refusing `env-unready`. The form shows unready designs as "Preview only, not ready to
  publish". Incomplete designs reach a browser only through authorised preview; an `env-unready` build exists
  only in a disposable workspace on the DEV host, served on loopback to the operator's check, never by the DEV
  service or a release.
- **A design is ready when, and only when**, in one reviewed change: (1) the coverage manifest
  `src/lib/site-design-coverage.ts` lists every public `page.tsx` and the test in `tests/site-design.test.ts`
  passes with that design marked ready (a ready design covers every route); (2) every phase's capture verdict
  for it is PASS with no `VISUAL: UNVERIFIED`; (3) the **live-path proof** for it is PASS (5.6: route table
  per design equals baseline, `site-design-check` caching assertions, anonymous captures); (4) the owner
  approves the flip, recorded in section 6. Only then does the flag change, as P6's exit step for that design.
- A route with no presentation for the effective design renders its Classic presentation inside the design
  frame; before readiness this is visible only in preview or in the loopback live-path run.

### 3.4 Public-only design frame (D-388-6: admin, login and beta keep today's UI)

**Mechanism (chosen from code evidence, owner instruction 2).** Keep the one root layout and every route
where it is. `src/app/layout.tsx` keeps `<html>`, the `<head>` scripts, Classic font classes and
`data-site-theme` / `data-site-layout` exactly as today, then:
- if the effective design (3.5) is `classic`, it renders **today's JSX unchanged** (no wrapper, attribute or
  client boundary);
- otherwise it renders a Client Component `SiteFrame` that receives the Classic chrome (skip link, header with
  `PrimaryNav` and `ThemeToggle`, the sidebar or single-column `<main id="main">` structure, footer, `TabBar`)
  and the design shell as server-rendered props, places `children` once, and picks the frame with
  `isStaffPath(usePathname())` (`/admin`, `/admin/**`, `/beta`, `/beta/**`; a plain helper in
  `src/lib/site-nav-model.ts` beside `inAflw`). The staff frame is today's Classic chrome; the public frame is
  `<div class="site-design <design font variables>" data-site-design="<x>">` holding the design shell.
  `ConsentBanner` stays in the root after either frame, as today (its DOM position is Classic's); each design
  styles it only through `body:has(> .site-design[data-site-design="x"]) .consent-banner` and keeps it clear
  of its own fixed bars.
- Design overlays (menus, drawers, tray) render inside the wrapper; no design component portals to `<body>`.
  Every design class carries the prefix `ds-`, so the rule is testable (5.2).
- `src/app/admin/[...missing]/page.tsx` and `src/app/beta/[...missing]/page.tsx` call `notFound()`, so no
  staff-prefixed URL is answered by the static `/_not-found` document (built for the route `/_not-found`,
  `next/dist/shared/lib/entry-constants.js:31`; the client's pathname is the real URL,
  `create-initial-router-state.js:30-32`). The admin one is listed in `PRE_AUTH_BOUNDARIES`
  (`tests/auth.test.ts:1914`) with its reason; middleware still redirects signed-out visitors.

**Evidence, surface by surface.**

| Surface | Finding | How the frame isolates it | Proof |
|---|---|---|---|
| Root-level CSS | `globals.css`, `themes.css`, `layouts.css` are imported by the root layout (`layout.tsx:13-15`) and style `:root`, `html`, `body`, `a`, `h1-h4`, `p`, `table` (`globals.css:12-163`, `:473`). Any CSS in the root's import graph ships on every route (r2 addendum LQ-1, `flight-client-entry-plugin.js:491-497`) | Design → staff: every design rule is scoped to `.site-design[data-site-design="x"]` or `body:has(> .site-design[...])` (precedent `globals.css:1460`); staff documents never contain the wrapper. Classic → design: the wrapper declares the complete token set on itself (an element's own custom properties beat inherited ones whatever the specificity) and resets inherited typography | CSS-scope test; computed-style tests (5.2) |
| Theme attributes | `data-site-theme` / `data-site-layout` stay on `<html>` for every route; presets reach `body` (`themes.css:111`) and `.panel` / `.split` (`:50`, `:178`) | Staff keep them (their current UI). Inside the wrapper the full token set and typography reset neutralise every preset; design markup does not use `.panel` / `.split`; `html` and `body` are in the equality list, and where a preset and a design rule tie on `body` the design rule wins by a higher-specificity selector, not source order | Computed-style equality (`html`, `body`, and the element list) under all 5 presets x 2 layouts, set client-side in Playwright |
| Theme state | `THEME_INIT_SCRIPT` (`src/lib/theme.ts:18`) stamps `data-theme` from `localStorage['afldb-theme']` | One reader preference shared by every frame, as today | Scheme captures (5.3) |
| Fonts | Classic fonts preload on all routes (`layout.tsx:20-43`) | Six new families with `preload: false`; variable classes on the wrapper, never `<html>`; their `@font-face` rules ship inert on every route (LQ-1) | Classic `<head>`: no new font link; CSS bytes recorded (5.1) |
| Error pages | `error.tsx` renders inside the root layout's children; no `global-error.tsx` | Renders inside whichever frame owns the path; designs style it by CSS only, markup unchanged | Component render test; error state declared unreachable on demand (5.3) |
| Not-found | `not-found.tsx` is prerendered once as `/_not-found` and served for every unmatched URL | Public unmatched URLs get the live design's frame on server and client; staff-prefixed URLs are caught by the catch-alls | `site-design-check` 404 path; no hydration error on an unmatched URL (5.6); staff catch-all checks (5.2) |

**Alternatives rejected, with evidence.** (B) A `(site)` route group with a nested public layout, or (C)
separate root layouts, both move all 50 public pages, and Next derives the implicit tags that
`revalidatePath(pattern, type)` targets from the route FILE path including the group
(`next/dist/server/lib/implicit-tags.js:15-42`, `:63`; `revalidatePath.md:149-151`, `:161-162`): every
pattern-typed call on a public route (`src/app/admin/brownlow/actions.ts:142-146`, `:301-305`;
`src/app/admin/player-links/public-link-pages.ts:16-20`; `src/app/admin/operations/brownlow/revalidate/route.ts:9`)
would silently stop refreshing pages. (C) also needs the experimental `globalNotFound` flag
(`next/dist/server/config-shared.js:276`; `next-app-loader/index.js:243-253`, `:286-295`) or a dynamic
catch-all, and makes admin to public navigation a full page load (`layout.md:145`). (D) A layout per public
top-level folder remounts the Classic chrome on every cross-section navigation. If P1's proofs fail, the
orchestrator stops and the owner chooses between (B) with every pattern `revalidatePath` rewritten and tested,
and (C).

### 3.5 Effective design and preview (D-388-7)

- `getEffectiveSiteDesign()` (`src/lib/site-design.ts`, React `cache`): when `(await draftMode()).isEnabled`
  is false it returns `AFLDB_SITE_DESIGN_BUILT` and reads nothing else (routes stay static/ISR, Q-1/Q-2). When
  true it returns the preview design only if `getAdminUser()` returns a user without `mustChangePassword`,
  `hasCapability(user, 'site.settings')` (`capabilities.ts:177`, `:201`), and the `afldb_design_preview`
  cookie verifies as a signed claim whose admin id equals the current user's and whose design is
  `isSiteDesign`. Any thrown error in this branch returns the live design (the root layout has no
  `global-error.tsx`). Pages converted in P2 to P6 call the same resolver.
- **Claim encoding.** `AccessClaim.kind` (`src/lib/auth/tokens.ts:25-34`) gains `'preview'`, with
  `sub = "<adminId>:<design>"`; `signClaim` / `verifyClaim` are reused unchanged. Middleware verifies only
  `beta` and `admin` kinds, and `verifyClaim` rejects a kind mismatch (`tokens.ts:101`), so a preview token can
  never stand in for either.
- **Actions** (guard: `requireCapability` first, not the middleware door):
  - `src/app/admin/settings/preview-actions.ts` (`'use server'`, start only, NOT in `PRE_AUTH_BOUNDARIES`):
    `startSiteDesignPreview(design)` → `requireCapability('site.settings')`; refuses a value that is not
    `isSiteDesign` (any known design may be previewed, ready or not); sets the claim cookie (`httpOnly`,
    `sameSite: 'lax'`, `secure: secureCookies()` from `src/lib/cookie-security.ts:25-27`, `path: '/'`, claim
    and cookie expiry 2 h); `(await draftMode()).enable()` (`draft-mode.md:308`); audits
    `settings.design_preview_started`. **Secure context (rev 8):** a production build's Draft Mode cookie is always
    `Secure; SameSite=None`, so on an origin that is not a secure context (plain HTTP to a host other than
    localhost/loopback, judged from the first `x-forwarded-proto` and `x-forwarded-host`/`host` values,
    `previewOriginIsSecure`) the action refuses after the capability check, with no claim, no Draft Mode and no audit
    row, and `/admin/settings` shows `[data-preview-insecure]` with the reason and disables the Preview buttons (the
    note takes the section's last slot, so the secure-path DOM is unchanged). `next dev` is exempt (its cookie is not
    Secure). **Known DEV limitation:** DEV's LAN origin is plain HTTP, so preview on DEV works only through localhost
    on the host (or HTTPS); production is HTTPS, and after a release `/admin/settings` there must show no
    `[data-preview-insecure]`.
  - `src/app/admin/preview-exit-action.ts` (`'use server'`, exit only, listed in `PRE_AUTH_BOUNDARIES` with
    the reason "removes only the caller's own preview cookies; must work after the session or claim has
    ended", as `logout-action.ts` is at `tests/auth.test.ts:1919`): `draftMode().disable()`, deletes the claim
    cookie, audits when a session exists.
  - `src/app/admin/logout-action.ts` also disables Draft Mode and deletes the claim cookie; while Draft Mode is
    on, the sign-out control ends with a full document load.
- **CSRF.** Server Actions only: Next refuses a request whose `Origin` host differs from `Host` /
  `x-forwarded-host` (`next/dist/server/app-render/action-handler.js:438-466`); the admin cookie is
  `SameSite=Lax` (`src/lib/auth/session.ts:220-221`). No Route Handler is added.
- **Ending.** Exit, sign-out, claim expiry (2 h), admin session end, or capability loss: Draft Mode may remain,
  the resolver returns the live design, and the root layout renders a banner **whenever Draft Mode is
  enabled** ("Preview: <design>" or "Preview ended; you are seeing the live site uncached") with the Exit
  button; the banner carries `data-preview-banner` as a stable witness. **A new build (rev 14, owner decision
  10 Dec 2026, option 1 on P1b DEV deploy review F-001; an observation, not a guarantee):** Draft Mode is
  disabled after a rebuild only if the rebuild produces a different `previewModeId`
  (`next/dist/server/async-storage/draft-mode-provider.js:18-20`). Next 16.3.1 does not guarantee that: it stores the
  id in `<distDir>/cache/.previewinfo` and reuses it until its `expireAt` (14 days from when the key was generated,
  not renewed on reuse; `next/dist/build/preview-key-utils.js:50-88`, `next/dist/build/index.js:736-740`; a build
  with no persistent storage always gets a new id, `next/dist/server/cache-dir.js:18-24`), and the `cache/` folder survives
  the build's clean (`:623-625`). So an **in-place** rebuild before `expireAt` keeps the same id. The old bypass cookie
  stays valid, Draft Mode stays on, and the visitor keeps the banner (`active` until the 2 h claim expires, then
  `ended`) and uncached responses until they choose Exit. Only a build with a different id (another distDir, an expired
  `.previewinfo`, or a fresh cache) returns the visitor silently to the live cached site with no banner. In that case
  both stale cookies are inert until Exit or expiry. E8 (R-388-18 / R2-388-10) records which case each redeploy
  produced, using the before/after id hash prefixes; it is not a pass/fail criterion. Whether production release builds
  can reuse the key is an **open follow-up**, not decided here (`release.mjs build` builds from a fresh `git archive`
  workspace, `deploy/release.mjs:1432-1437, 1485-1525`; not verified on the host). Start and Exit finish
  with a full document load, because the root layout is reused across soft navigations (`layout.md:152-154`).
  The banner shows on admin pages too while Draft Mode is on: the only difference to the staff UI, declared.
- **Never in the public cache.** A Draft Mode request computes no ISR cache key, so it neither reads, writes
  nor triggers regeneration of a shared entry, and is sent a `Cache-Control` containing `private` and
  `no-store` (launch review Q-3; `app-page-runtime.js:373`, `:1001-1028`). Empirical proof: 5.4.

### 3.6 Classic is untouched

With Classic effective and Draft Mode off, every route's DOM equals the baseline (5.1). Classic gains no
`data-site-design` attribute, no font class and no font preload link. Accepted, declared differences, fixed
now: (1) added hashed stylesheet links and their bytes (design CSS and `@font-face` rules ship inert on every
route, LQ-1), recorded per phase; (2) two added route-table rows, `/admin/[...missing]` and
`/beta/[...missing]`, both dynamic; (3) `/admin/settings` gains the Site design section and preview controls
(compared by computed style of the listed elements, not DOM); (4) an unmatched `/admin/**` URL (signed in) or
`/beta/**` URL now answers a dynamic 404 inside the Classic staff frame instead of the static not-found,
captured once at P1a. Any other difference is a FAIL. Rendering behaviour is otherwise unchanged.

(5) Added rev 11 (owner decision 9 Dec 2026, P1b-F5), a declared difference of the DESIGN frames, not of Classic:
a design face declared with `preload: false` / `display: swap` is fetched on first use, so text inside the design
wrapper may reflow once when it arrives. Seen on Stats Desk's Plex Mono 600 face (Chromium requests it only on the
first style recalculation; first `th` on `/seasons/1964` 68.5625 → 67.8438 px) and applies to any similar design
face. It does not apply to Classic, whose fonts and preloads are unchanged. The preset/layout equality check (5.3)
explicitly loads every font the measured text uses before each measurement and fails if one does not load.
Evidence: `issues/open/AFLDB-ISSUE-388-evidence/p1b/results/font-diag*.txt`.

(6) **Rev 15, APPROVED 10 Dec 2026 (6a-1); in effect** (ISSUE-391, merged PR #55 `0878299f`): Classic's fonts move to `next/font/local`
(`src/lib/classic-fonts.ts`) with Google's exact files, faces and fallback metrics. Declared: the three `<html>`
font class token names change (the count stays 3; the comparison replaces them, 5.1) and the four font preload
file names lose Next's `-s` marker (same files by SHA-256). Faces, `--font-*` values, loaded faces, computed styles
and captures are unchanged (`docs/v2/evidence/app-issues-20261210/i391/`).

(7) **Rev 15, APPROVED 10 Dec 2026 (6a-1); in effect** (ISSUE-389, merged PR #51 `1ce8ceea`): `/privacy` wraps its cookie table in `.table-wrap`
and its six prose cells use `td.wide`; its DOM and captures differ from the P1.0 baseline by exactly that, and the
design-frame `/privacy` captures in the P1b evidence go stale for that route
(`docs/v2/evidence/app-issues-20261210/i389/`).

(8) **Rev 23, APPROVED 11 Dec 2026 (owner: "accept P3-F1 as declared difference 8"); in effect from P3:** the Classic
`/seasons/[year]` pages carry one fewer async chunk script because webpack folded the `UnmatchedPlayer` client chunk into
the season page chunk. The code is the same, and no script, link or font is added; every other byte of the normalised
document is equal (`issues/open/AFLDB-ISSUE-388-evidence/p3/results/s4a-html-season-chunk-diagnosis.txt`, 7h P3-F1). E1
compares the season routes with this difference declared. **Reworded by rev 28 (owner, 11 Dec 2026: "accept P4-F-001,
reword declared difference 8 as recommended"), in effect from P4:** the `/seasons/[year]` `UnmatchedPlayer` chunk may be
folded into the page chunk or split out (one async chunk script more or fewer, same 7,007 bytes of code). Any other split or
fold difference (other code bytes, another route) is not declared and goes to the owner.

Rev 13 (F-001): "Classic gains no font" includes faces matched by name. A design `@font-face` under a family
Classic loads makes Classic text at that weight use the design file (found at `937fa0e7`: Classic `th` 324.45 vs
326.67 px under the `modern` theme, Stats Desk's 700 file requested on 5 Classic routes; latent since P1b with
Google's file). Design faces therefore use only their own family names (3.8), and E1 adds a check that no Classic
page requests a design font file (identified by SHA-256; evidence `p1b/results/fonts-be3591b2/e1/`).

### 3.7 Shells and navigation

- Each design shell keeps the ISSUE-173 rules: one `<main id="main">` wrapping only page content, nav a
  sibling, the skip link first. Items come only from `src/lib/site-nav-model.ts`, extended with `TOOL_NAV`
  (Search `/search`, Compare `/players/compare`, Grid Solver `/grid-solver` marked audience-gated). Every shell
  swaps to `AFLW_PRIMARY_NAV` / `AFLW_QUICK_TABS` under `/aflw` (`site-nav-model.ts:47-73`, `SiteNav.tsx:34-36`).
  Footy Record: masthead, section bar, mobile menu. Stats Desk: tool bar, left rail, bottom tabs, compare tray.
  Club Archive: archive nav, breadcrumbs, Tools drawer.
- **Grid Solver (D-388-2).** A shell shows the entry only when the stored `gridAudience` is `'public'`, read
  through a new `getGridAudienceForNav()` in `src/db/queries/site-settings.ts`, in the `getSiteTheme` shape
  (same cached row; any failure returns "omit", because `getSiteSettings()` rethrows, `:40-47`, and the root
  layout has no `global-error.tsx`); it never reads the session. Otherwise
  omitted (staff use `/admin/grid-solver`). A cached page may show a stale entry until its window expires after
  an audience change; `requireAudience` on the page stays the only gate. Classic unchanged. That no route turns
  dynamic is proven per design by 5.6, not by the Classic route table.
- **Compare tray (D-388-4).** Players only; numeric player ids in `localStorage`; links to
  `/players/compare?a=<id>&b=<id>` (`players/compare/page.tsx:60-71`).

### 3.8 Styling, theme and fonts (D-388-1 as amended)

- `src/styles/designs/<design>.css`, imported from the design-shell modules, every selector scoped as in 3.4.
  Each design defines a light and a dark token set on its wrapper, keyed on `data-theme` and
  `prefers-color-scheme` with the same three paths Classic uses (`globals.css:70-122`): nothing stored follows
  the system, a stored choice wins. Every design shell renders the existing `ThemeToggle` (same storage key).
  No dark reference exists; dark tokens derive from each light palette and are approved only by captures.
- Six families (Barlow Condensed, Barlow, Source Serif 4, Libre Caslon Text, Libre Franklin, Courier Prime)
  plus Stats Desk's IBM Plex (until rev 13 only Sans 700 and Mono 600), all `preload: false` (build-time option, launch
  review Q-6), `display: 'swap'`. **Rev 13: self-hosted for the designs** (owner, 9 Dec 2026: "Self-host the
  eight design font families and push to PR #45"; "Use the upstream release files for Plex and Source Serif"):
  `src/lib/site-design-fonts.ts` uses `next/font/local` only, so a design build downloads no font (ISSUE-391
  option (b) for these families). Files in `src/lib/fonts/site-design/` with licence texts and a README (source,
  SHA-256, licence, Reserved Font Name), pinned by `tests/site-design.test.ts`: the five families without a
  Reserved Font Name are Google's latin subsets byte-identical; IBM Plex (RFN "Plex") uses IBM's own Latin1 and
  Pi split files, Source Serif 4 (RFN "Source") Adobe's 4.005R SmText statics, both unmodified. **F-001 (owner,
  9 Dec 2026: "Give Stats Desk its own font family names"):** every `@font-face` ships on every route, so a design
  face may never use a family Classic loads (Classic text at that weight would match it). Stats Desk's faces are
  therefore `AFLDB Stats Sans` (400/500/600/700) and `AFLDB Stats Mono` (400/500/600), every weight its wrapper
  uses (italic synthesised, as on the board), variables `--font-ds-stats-sans` / `--font-ds-stats-mono`, and its
  wrapper tokens read only those; the consent banner outside the wrapper keeps Classic's faces. The other
  designs' family names, weights, styles and `--font-ds-*` variables are unchanged. `tests/site-design.test.ts`
  fails if any design family or fallback name equals a family `layout.tsx` loads. Classic's three
  `next/font/google` calls in `src/app/layout.tsx` are untouched (ISSUE-391 stays open for them). **Rev 15,
  APPROVED 10 Dec 2026 (6a-1), replaces that sentence (ISSUE-391 merged):** Classic's three families are
  self-hosted in `src/lib/classic-fonts.ts` with Google's own files and fallback metrics (3.6 item 6); the
  family-name rule above still applies, now tested against `classic-fonts.ts`. Measured
  differences (IBM hinting on Linux Chromium, F-002; Source Serif optical size; fallback metrics; latin-only
  ranges) are declared in the P1b evidence README, section "Self-hosted design fonts".

### 3.9 Presentations and shared primitives

- One fetch, several presentations: each page keeps its data loading and hands the same typed data to its
  Classic or design presentation. No presentation reads `cookies()`, `headers()` or `searchParams` beyond what
  its page already reads (proven per design by 5.6). Queries, SQL and data semantics do not change.
- `StatValue` renders `formatStat` (`src/lib/format.ts:16-19`): null and undefined only are "not recorded", 0
  stays 0; a design may swap the glyph (em dash or "n/r") with visually hidden "not recorded"; Classic markup
  unchanged. **Brownlow figures never use `StatValue`**; they stay on `formatBrownlow` (`:44-61`).
- `ClubIdentity` takes the stable club id, never a name, and resolves name, abbreviation and era years from the
  existing `listClubs()` (`src/db/queries/clubs.ts:9-33`, `:61`) through one React-`cache`d map. A null era year
  renders nothing, never 0. Brisbane Bears and Brisbane Lions, Footscray and Western Bulldogs stay distinct.
  **Rev 19 (R6-388-06):** or, where the page's row type carries no id, the `clubs.slug` the row's own join produced
  (`clubs.slug` is `NOT NULL UNIQUE`), resolved to the id through a lookup derived from the same cached
  `listClubs()` result and then rendered by the by-id path; never a user-supplied value, never a name. An unresolved
  slug falls back to Classic's own text for that row.
- `RoundLabel` wraps `aflDbRoundAside` (`format.ts:148`); `StatGroupSwitcher`, `PinnedColumnTable`,
  `SeasonCards`, `LineageStrip` are presentational only.
- No file under `src/search/` changes, so NL search output cannot change and needs no corpus run.

### 3.10 What does not change

No migration, seed or grant; no change to middleware, `requireAudience`, or auth policy beyond the listed
boundary entries; no query file changes.

## 4. Phases (each its own branch, PR, review and DEV deploy; all commands user-executed, CLAUDE.md §9)

| Phase | Scope | Exit criteria |
|---|---|---|
| P0 | Records: this plan, ledger entry, index row | Re-review returns no CRIT/HIGH |
| P1.0 | **Baseline before any code edit**, pinned to `ecebec07` (5.1), the frozen normaliser and its two-build control (5.1), and the **reference export**: the canvas boards exported as images plus a written token and component specification per design into `issues/open/AFLDB-ISSUE-388-evidence/reference/` (the main session or owner exports them; agents cannot open the canvas link), with a board-to-route-and-state map (5.3) | Artefacts tracked; no staff HTML and no `@` address in the evidence folder; `SHA256SUMS` hash recorded in this issue before the first P1a commit. **DONE 8 Dec 2026:** reference export `078ee8cf`; baseline `issues/open/AFLDB-ISSUE-388-evidence/baseline/`, its `SHA256SUMS` SHA-256 `8cc992510151b343f90de15813df93173cb198eadb081f9ede4d9af6db46d6c4` (record in 5.1) |
| P1a | Plumbing, no visible change: setting, strict and lenient parsers, readiness, `saveSiteDesign`, build resolver, `next.config.ts` phase function, release record and gate, `sync-dev.ps1` gate, `site-design-check`, `getEffectiveSiteDesign`, preview and exit actions, banner, `SiteFrame` with Classic only, staff catch-alls, Playwright wiring (5.2), `docs/deployment.md` section | Route table and Classic DOM equal baseline; tests (5.2) pass; preview proven in a browser (5.5) with the banner as witness; 5.4 run with the banner witness; `site-design-check --expect classic` PASS on 4 DEV workers. **8 Dec 2026 (rev 7), loopback builds on the DEV host:** route table PASS (two declared rows); Classic DOM PASS (11/11 public routes equal to base and P1.0; `/admin` equal to base; `/admin/settings` attributed to the declared section); tests PASS (local vitest 357, Linux deploy-release 79/79, sync-dev static and remote 95/95, Playwright preview 8/8, sign-out, captures 78+78 plus base 78); 5.4 items 1-5 PASS incl. the after-window repeat; 5.5 PASS on the host through localhost (cookies recorded). **PENDING owner deployment approval:** `site-design-check --expect classic` on the 4 DEV workers, 5.5 against the DEV cluster, a real `sync-dev.ps1` gate run; R4-388-07 (no HTTPS on DEV) awaits owner confirmation. Evidence `issues/open/AFLDB-ISSUE-388-evidence/p1a/` (`SHA256SUMS`). **9 Dec 2026, DEV deploy of `63cfda76` (owner-approved route (a)): P1a COMPLETE.** The first execute halted after `git switch` (a workstation PowerShell redirection fault). The owner then said "Resume the deploy without output redirection". The resumed `sync-dev.ps1` run passed: assess READY, execute exit 0, BUILD_ID `LPCOx097BYPjR0eN-kt7c`, in-script `site-design-check` PASS. A separate `site-design-check --expect classic` on the 4 DEV workers passed. 5.5 passed against the DEV cluster through `http://localhost:3100` (preview 8/8, sign-out 1/1, Secure `__prerender_bypass` stored, 0 aborted). Ordinary sessions are Classic, with HTML equal to the P1a candidate. The stored design is unchanged (no row, so Classic). R4-388-07: DEV has no HTTPS; the owner accepts localhost for this phase (9 Dec). Record `p1a/ADDENDUM-20261209-dev-deploy.md` |
| P1b | Three shells, design CSS (light and dark), fonts, primitives, `TOOL_NAV`. **Rev 9 (R5-388-06):** primitives shipped are `StatValue`, `ClubIdentity`, `RoundLabel`; `StatGroupSwitcher`, `PinnedColumnTable`, `SeasonCards` and `LineageStrip` move to P2 (P3 reuses `LineageStrip`); the Brownlow-in-each-design case moves to P4 | Classic equals baseline; captures PASS (5.3); CSS-scope and computed-style tests pass; 5.4 and 5.5 re-run with a non-Classic design incl. the cold route; live-path proof (5.6 items 1-3) for each design. **9 Dec 2026 (rev 9), loopback builds on the DEV host, branch `claude/issue-388-p1b` (local):** see `issues/open/AFLDB-ISSUE-388-evidence/p1b/README.md` for the criterion table (E1-E9); PR, review, DEV deploy and the owner's eyeball of dark, 834 and no-reference frames PENDING. **10 Dec 2026 (rev 14): DEV deploy through the gate PASS** (`82572c61`, BUILD_ID `zwje8pHoft6oiSNPo04k6`; C1-C4, E6 PASS on the DEV cluster; E8 an observation, P1b-F6; `issues/open/AFLDB-ISSUE-388-evidence/p1b/ADDENDUM-20261210-dev-deploy.md`). PR #45 review and merge and the owner's eyeball PENDING. **P1b is not exited.** |
| P2 | `/`, `/players/[slug]`, `/players/[slug]/matches`, `/draft`, `/draft/[year]` | Journey search → profile → draft in each design; mobile season tables; not-recorded cells; live-path proof. **Rev 18 (10 Dec 2026):** also the four primitives moved from P1b (R5-388-06) and 6a-4 findings V-2 and V-4 (V-1 observation only). Execution plan with criteria E1-E10: `documentation/plans/PLAN-issue388-p2-execution.md`. Launch review PASS-WITH-MED (rev 19, 7g). **10 Dec 2026 (loopback builds on the DEV host, branch `claude/issue-388-p2`, local commits `f8d2372e`..`aac05a94`, not pushed):** E1 PASS (route tables identical, public HTML 17/17 and staff `/admin`, `/admin/settings` equal to base, Classic computed style 54/54, no design font); E2 focused 358/358, typecheck, lint gate 338/43; full DB-free run environmental failures only (README); E3 PASS (253 frames, 0 sideways scroll, 0 hydration errors); E4 journey PASS in each design at 1440 and 390; E5 PASS; E6 PASS (95/0 equal to Classic); E7 items 1-5 PASS on loopback (DEV cluster PENDING); E8 PASS on loopback (5.4 items 1-5 with Stats Desk incl. the cold slug and after the window; 5.5 8/8 and sign-out); E9 PASS; E10 PENDING (closure RUN with P2-F11 open; push, PR, review, merge, DEV window, owner eyeball). Evidence `issues/open/AFLDB-ISSUE-388-evidence/p2/README.md`. **P2 implemented; not exited.** **11 Dec 2026 (rev 20): E1-E9 PASS; E10 PASS except the owner's eyeball.** P2-F11 fixed (`e6a75635`, r4 loopback: FR picks table fits at 1440); r4/r5 re-runs of E1, E3-E7, E9 PASS; PR #59 review PASS-WITH-MED (fixes `bb89d97c`), closure clean; merged `ae697d89`; DEV deploy exit 0 (release `ae697d89dfce-quBzYmYJ1tc3uAegbuIYV`, Classic), E7 on the cluster (route table identical, `site-design-check` x4, 9/9 metadata equal), E8 on the cluster (5.4 items 1-5 with SD incl. the cold slug and after the window, 5.5 8/8 and sign-out); visual review `p2/EYEBALL-20261211.md`. **Every criterion met except the owner's acceptance of the contact sheets; P2 exits on that acceptance.** Owner: deactivate admin 21 (7g P2-A21). **11 Dec 2026 (rev 21): the owner accepted the contact sheets; P2 EXITED. Admin 21 deactivated by the owner (22:11:59Z; census disabled, 0 active).** Record `p2/ADDENDUM-20261211-dev-deploy.md` |
| P3 | `/seasons`, `/seasons/[year]`, `/clubs`, `/clubs/[slug]` (Club Archive club/era hub), `/clubs/compare`, `/venues`, `/venues/[slug]`, `/coaches`, `/coaches/[slug]`, `/coaches/compare` | Lineage shown; historical names by club id; live-path proof. Execution plan with criteria E1-E10: `documentation/plans/PLAN-issue388-p3-execution.md`; launch review PASS-WITH-MED (rev 22, 7h). **11 Dec 2026:** loopback runs on the DEV host to r4 `36faac46` (E1, E3-E7, E9 PASS; P3-F1 accepted as 3.6 (8)); closure PASS; PR #62 code review PASS; merged `a3dd404c`; DEV deploy through the gate (release `a3dd404cade1-elnTKhl_6ap-6pW7OW-Ba`, Classic); E7 and E8 PASS on the DEV cluster (E8 there only, owner ruling). Evidence `issues/open/AFLDB-ISSUE-388-evidence/p3/README.md`. **11 Dec 2026 (rev 25): the owner accepted the contact sheets and deactivated admin 21; P3 EXITED.** |
| P4 | `/records`, `/records/[category]`, `/records/{after-the-siren,coaches,family,father-son,first-kick-goal}`, `/awards`, `/awards/[slug]`, `/awards/[slug]/[season]`, `/brownlow`, `/brownlow/[year]`, `/hall-of-fame`, `/honour-teams/[slug]` | Round asides consistent; every Brownlow absent-state keeps its text in every design; live-path proof. Execution plan DRAFT with criteria E1-E10: `documentation/plans/PLAN-issue388-p4-execution.md` (rev 26). **11 Dec 2026 (rev 27): launch review PASS-WITH-MED (7i); P4 launched (owner: DEV-only E8; through merge and DEV deploy)**. **Rev 28: owner accepted P4-F-001; 3.6 (8) reworded**. **Rev 29 (12 Dec 2026): merged (PR #65, `03411d33`) and on DEV; E1-E9 PASS (E8 on the DEV cluster only); not exited: awaits the owner's contact-sheet acceptance (`p4/EYEBALL-20261212.md`) and admin 21 deactivation**. **Rev 30: P4 EXITED 12 Dec 2026** (owner accepted the contact sheets; admin 21 deactivated and confirmed) |
| P5 | `/search`, `/search/qualifying-matches`, `/advanced-search`, `/match-search`, `/players`, `/players/compare`, `/matches/[id]`, `/venues/[slug]/matches`, `/grid-solver` (gate unchanged) | No file under `src/search/` changed; live-path proof. Execution plan DRAFT with criteria E1-E10: `documentation/plans/PLAN-issue388-p5-execution.md` (rev 32). **Rev 33 (12 Dec 2026): launch review PASS-WITH-MED (7j); P5 LAUNCHED** (owner: commands as listed, no API-merge fallback; admin 21 on loopback and DEV; through merge and DEV deploy). **Rev 35 (12 Dec 2026): P5 merged (PR #67, `216000d4`) and on DEV (`216000d47d6c-59UkLIDVmf1GHklNhqtij`); E1-E9 PASS; not exited** (owner: contact sheets `p5/EYEBALL-20261212.md`, admin 21 deactivation). **Rev 36 (13 Dec 2026): owner withheld E10; targeted visual review (amendment 15.12, 7j): C-012 HIGH and five MED fixed design-scoped (`01d8677a`, `e8ce9d75`), re-validated; revised sheets `p5/EYEBALL-20261213.md`; PR #69, not merged; E10 open** |
| P6 | `/aflw` and its 9 child routes, `/about`, `/privacy`, not-found, error (CSS only). Then per design: readiness flip (3.3) with owner approval; DEV live switch (5.7) | Coverage manifest complete; `/beta` stays Classic; live path proven on all DEV workers |

A production design switch is a separate release approved by the owner, through 3.2.3 and 3.2.5, with
production tracing enabled for that release per D-388-9 (a).

## 5. Verification (user-executed, CLAUDE.md §9; smallest test first, §10)

### 5.1 Baseline (P1.0) and the Classic comparison

From a production build of **`ecebec07`** on the DEV host: (a) the `next build` route table; (b) served HTML of
the 13 baseline routes: public `/`, `/players/<pre-1965 slug with not-recorded cells>`, `/clubs/<slug>`,
`/seasons/<year>`, `/search?q=<no match>`, `/about`, `/privacy`, an unmatched URL, `/aflw`; staff `/beta`,
`/admin/login`, and with an admin session `/admin`, `/admin/settings`; (c) captures of those routes at each
viewport and scheme in 5.3, plus a computed-style JSON of `html`, `body`, `.site-header`, `.brand`, first `h1`,
first table header and cell, first link, `.site-footer`, `.tab-bar`; (d) CSS transfer bytes of `/`.
**Durability:** text artefacts (route table, public, `/beta` and `/admin/login` HTML, computed-style JSON, byte
counts) are committed under `issues/open/AFLDB-ISSUE-388-evidence/baseline/` with a tracked `SHA256SUMS`
covering them and the images (images stay under the gitignored `reports/ui-evidence/`). **Staff HTML
(`/admin`, `/admin/settings`) is never committed**: it carries the signed-in account's email and the
notification address (`src/app/admin/layout.tsx:34-38`, `src/app/admin/settings/page.tsx:43-49`); only its
SHA-256 goes into `SHA256SUMS`. Before the P1.0 commit a search of the evidence folder for `@` addresses
returns nothing. The `SHA256SUMS` hash is written into this issue before the first P1a commit.
**Normaliser (frozen at P1.0).** It removes hashed `/_next/static` URLs, build ids, Next's flight-data scripts
and Server Action ids (salted per build, `next/dist/build/webpack-config.js:426`, `next/dist/build/index.js:646`).
Control: build `ecebec07` twice in separate workspaces; the normalised HTML of the 13 routes must diff empty; the
normaliser's hash is recorded with the baseline, and any later change to it re-runs the control.
**Comparison:** route table identical except the two declared rows (3.6); Classic computed styles identical;
DOM identical after normalising, with only the declared differences of 3.6 (added stylesheet links,
`/admin/settings` by computed style only); no new font link. **Comparison base:** P1.0 (`ecebec07`) stays the
before-any-edit anchor for captures and computed styles. For each phase, DOM and route-table comparisons use the
phase branch's merge-base with `main` (P1a: `ecebec07` or its merge-base, whichever is later), built the same day
against the same database as the candidate; the phase report lists the non-388 commits between anchor and base.
The data-free routes (`/about`, `/privacy`, unmatched URL, `/admin/login`, `/beta`) may also compare against
P1.0 directly.
**P1.0 record (8 Dec 2026, done).** Evidence `issues/open/AFLDB-ISSUE-388-evidence/baseline/` (README has the
environment, route instances, capture conditions and temporary-admin record); `SHA256SUMS` SHA-256
`8cc992510151b343f90de15813df93173cb198eadb081f9ede4d9af6db46d6c4` (39 committed files, 78 images in
`reports/ui-evidence/2026-12-08-issue388-p10/`, 8 staff-HTML hashes on the DEV host). Builds A
`rNfazck37-nV9G5W0JyD6` and B `YpDwWwqyRm7w4Qf4q4zA7` of `ecebec07`; route tables byte-identical. Route
instances: `/players/jack-dyer-6244`, `/clubs/fitzroy`, `/seasons/1964`, `/search?q=zzqxv`,
`/afldb-design-check-404`. Normaliser `tools/normalise-html.cjs` SHA-256
`b592474302ee0a0cddf41ee744bdddf1abc620323c759336a31b9e7c2022a66a`; the control needed two rules beyond the
list above, both for render-varying content: R5, the "From the vault" meeting drawn by `ORDER BY random()` on
`/` and `/aflw`; R6, the per-render `$ACTION_REF_<n>` counter of bound Server Action forms. Control: 13 of 13
normalised routes equal in three fetch pairs. The public pages carry the site's published contact address, so
committed HTML is also passed through `tools/redact-emails.cjs` after normalisation; later comparisons apply
the normaliser, then the redaction, to the candidate.
**P1.0 cleanup (8 Dec 2026, owner-approved; `baseline/ADDENDUM-20261208-cleanup.md`, outside `SHA256SUMS`).**
Both disposable workspaces (with their `.env` copies) and the 12 tagged `nl_search_log` rows were deleted and stay
deleted; later phases reuse this verified baseline and do not rebuild it. 117 of the 125 `SHA256SUMS` entries
still verify locally; the other 8 are recorded hashes of the staff HTML (`/admin`, `/admin/settings`, builds A and
B) whose source files were removed. Later phases compare fresh normalised staff captures against those recorded
hashes. The `/privacy` overflow seen in the baseline is tracked separately as AFLDB-ISSUE-389 (not fixed here).

### 5.2 Tests (existing homes first)

| Suite | Cases added |
|---|---|
| `tests/site-settings.test.ts` | `isSiteDesign` strict (known true; unknown, empty, non-string false); `parseSiteDesign` lenient (unknown and absent → classic); `SITE_DESIGN_READINESS` lists every design with `classic: true` |
| `tests/admin-settings-actions.test.ts` | "saveSiteDesign refuses an unready design on a direct request and writes nothing" (FormData `design=stats-desk`, no upsert, no audit); "refuses `design=garbage` and writes nothing"; classic saved and audited with `{ selected, previous, liveBuilt }`; no `revalidatePath`; capability checked first; "saveSiteSettings never writes site.frontend_design" |
| `tests/site-design.test.ts` (new: no suite covers design resolution) | Resolver: Draft off returns built and reads no cookie; Draft on with no session, no capability, `mustChangePassword`, invalid, expired, other-admin or unknown-design claim → live; session read throws → live; valid claim → preview. Claim encoding round-trip and kind isolation. `isStaffPath` cases. Build resolver: db value, env, env-unready, unready refused, stored garbage fails, read error fails, absent row → classic. Coverage manifest complete; a ready design covers every route. CSS scope: every selector in `src/styles/designs/*.css` scoped; every class and every at-rule name (`@keyframes` and the like) it defines starts `ds-`. `TOOL_NAV`: Grid Solver only for `'public'`; `getGridAudienceForNav` failure → omit. Tray href builder uses numeric ids. **Presentation parity** (from P2, each converted route): render the Classic and each design presentation from one fixture holding null and zero statistics; same count and order of not-recorded cells and the same set of zero cells, in both directions. **Rev 19 (R6-388-02):** the parity cases live in `tests/site-design-parity.test.ts` |
| `tests/auth.test.ts` | Policy covers `preview-actions.ts` (guarded) and lists `preview-exit-action.ts` and `admin/[...missing]/page.tsx` in `PRE_AUTH_BOUNDARIES` with reasons |
| `tests/format.test.ts` | `StatValue` (null → not recorded, 0 → 0, hidden text); Brownlow states render their own text in each design; `ClubIdentity` by id keeps Bears and Lions distinct and renders a null era year as nothing. **Rev 9 (R5-388-06):** P1b ships the `StatValue`, `ClubIdentity` and `RoundLabel` cases; the Brownlow-in-each-design case moves to P4 |
| `tests/deploy-release.test.ts` | Witness parser (Classic positive markers, design marker, redirect = FAIL, wrong status = FAIL); caching verdict (HIT/STALE pass, missing or `private`/`no-store` FAIL); absent `siteDesign` (incl. an adopted release) reads `classic`; promote refuses an unaccepted change; build refuses `env-unready` |
| `tests/e2e/responsive-nav.spec.ts` | Unchanged; stays the Classic parity check |
| `tests/sync-dev-static.test.ps1`, `tests/sync-dev-remote.test.sh` | The design gate step precedes the build step; a refusal writes nothing; `env-unready` refused |
| `tests/admin-nav/site-design-preview.spec.ts` (new) | Start, banner witness, Exit, claim-expiry banner (asserted after a reload), staff screens contain no `.site-design` and match baseline computed styles, `/admin/x.txt` and `/admin/a/b/c` (signed in) and `/beta/a/b` → 404 in the Classic frame, cross-origin replay of the start action refused, cookie attributes recorded. **Sign-out runs last**, in its own project `site-design-signout` that depends on every other new project (it destroys the shared session): both cookies cleared, and after an in-page link click to `/` no witness |
| `tests/admin-nav/site-design-capture.spec.ts` (new) | The 5.3 captures, computed-style JSON, per-design nav parity including the AFLW swap, `ds-` elements all inside `.site-design`, preset and layout equality runs |

**Playwright wiring (P1a).** `playwright.admin-nav.config.ts` gains a `site-design-preview` project (match
`site-design-preview\.spec\.ts`, depends on `setup`) and three capture projects `capture-1440`, `capture-834`,
`capture-390` (match `site-design-capture\.spec\.ts`, depend on `setup`, viewports 1440x900, 834x1112,
390x844), plus `site-design-signout` (above). States needing no stored consent or no session use a fresh
context inside the spec. 5.5 runs with
`AFLDB_E2E_BASE_URL=http://localhost:3100`. Acceptance: the run's list output names each new project with a
non-zero test count. `npm run typecheck` and `npm run build` per phase (Client Component imports,
`ui-change.yaml:69-76`).

### 5.3 Visual evidence contract (declared now, before any apply)

- **Viewports:** 1440x900, 834x1112, 390x844 in every phase.
- **Schemes:** every capture in stored light and stored dark; per design one system-dark and one system-light
  frame (nothing stored, emulated `prefers-color-scheme`) at 390 and 1440 on `/`. Classic: light and dark.
- **Reference:** the boards and written specification exported at P1.0 into
  `issues/open/AFLDB-ISSUE-388-evidence/reference/` (light only; no dark reference exists), hashed in
  `SHA256SUMS`. The P1.0 map ties each board to a route and state; every route or state with no board is
  declared "no reference; composed from the design's primitives; owner eyeball at phase exit".
- **Routes:** P1.0 and Classic regression: the 13 routes of 5.1. P1a: those 13, Classic, plus banner on. P1b:
  the 9 public routes of 5.1 in each design via preview (page bodies in Classic fallback), and `/admin`,
  `/admin/login`, `/admin/settings`, `/beta` in preview of each design. P2 to P6: the phase's routes (section 4)
  in each design, one named instance per dynamic route recorded at phase start, plus those routes in Classic
  against the baseline; each of P2 to P5 also names, per route that shows statistics, one pre-recording-era
  instance carrying nullable statistics. Live-path anonymous captures: 5.6.
- **States:** preview banner on, off and "preview ended"; consent banner unanswered (fresh context) at 390 and
  1440 per design; mobile menu (Footy Record), bottom tabs and rail (Stats Desk), Tools drawer (Club Archive)
  open at 390; compare tray empty and with two players; theme toggle switched; player table with not-recorded
  cells; empty search result; Brownlow pending, no medal, not recorded (P4); AFLW nav swap (P6); not-found. The
  error boundary cannot be reached on demand without fault injection: markup unchanged, component test, declared.
- Output `reports/ui-evidence/<date>-issue388-<phase>/` with hashes in the phase's tracked `SHA256SUMS`;
  `afldb-closure` runs the checklist; otherwise `VISUAL: UNVERIFIED` with a diagnosis, which blocks readiness.

### 5.4 ISR and preview no-leak proof

Run at P1a (witness: `data-preview-banner`, design Classic) and again at P1b with a non-Classic design
(witness: `data-site-design="<x>"` and the banner):
1. Route table equals baseline apart from the two declared rows (3.6).
2. With a minted beta cookie and `x-afldb-worker`: two workers each answer `x-nextjs-cache: HIT` for
   `/seasons/<year>` and `/clubs/<slug>`.
3. An admin in preview requests route R: the witness is present and `Cache-Control` contains `private` and
   `no-store`. An anonymous (beta-cookie) request for R straight after, same worker: no witness, `HIT`.
   Repeated after R's window expires. On the host the on-disk entry for R contains no witness.
4. **Cold path:** a player slug outside the prebuilt 500 and never requested since the build: after the preview
   request no `.html`/`.rsc` entry exists for it; after an anonymous request it exists without the witness.
5. Soft navigation (Q-8): after Exit, navigate client-side to a page viewed in preview; no witness.

### 5.5 Preview in a real browser over HTTPS with a production build (D-388-7)

Before P1a code is written the operator states whether DEV has an HTTPS origin serving the production build
(the repository configures none). If yes, the preview spec runs there. If not, the documented environment is
Playwright Chromium on the DEV host against `http://localhost:3100` (the cluster's loopback port, production
build after `sync-dev.ps1`; localhost is a secure context, so the browser stores the `Secure` Draft Mode
cookie); Secure behaviour is left as Next sets it. The evidence records host, URL, `BUILD_ID`, browser and
version, `AFLDB_ENV`, and both cookies' observed attributes. A run that cannot show the Secure cookie stored
stops P1a and goes to the owner.

### 5.6 Live-path proof per design (P1b and every later phase exit; readiness condition 3)

In a disposable workspace on the DEV host, for each new design: build with `AFLDB_SITE_DESIGN=<design>` and
`AFLDB_SITE_DESIGN_ALLOW_UNREADY=1` (refused by `release.mjs build` and `sync-dev.ps1`), start it on a loopback
port as the release boot smoke does, and:
1. its route table classifies every route exactly as the phase's comparison base does (static, ISR with the
   same window, dynamic), the two declared rows included; any difference is a FAIL;
2. `site-design-check --expect <design>` passes with the caching assertions of 3.2.5, including the on-demand slug;
3. anonymous (beta-cookie, no Draft Mode, consent unanswered) captures of the phase's routes at the three
   viewports, light and dark (from P3, R7-388-14: consent declined, so no banner covers content, plus one
   consent-unanswered frame per design at 390 and 1440 for banner placement);
4. an unmatched public non-AFLW URL (`/afldb-design-check-404`; `/aflw/<unmatched>` already mismatches in
   Classic) loads with no hydration error (no React #418 in the console, no `RECOVERABLE_HYDRATION_ERROR`
   health event, `src/lib/health-init-script.ts:4`);
5. for the phase's routes, `<title>`, canonical link, robots meta, `h1` text and the parsed JSON-LD blocks equal
   those of a same-day Classic build (seven page bodies and `Breadcrumbs` emit JSON-LD).
The workspace and its server are removed afterwards; nothing is served beyond loopback.

### 5.7 Live switch and restore (P6, DEV, per ready design)

Save the ready design without rebuilding: `site-design-check --expect classic` still passes on all four workers
(saving does not publish). Negative gate run: `sync-dev.ps1` WITHOUT `-AcceptSiteDesign`, twice; both refuse
before the build, `BUILD_ID` is unchanged, and `site-design-check --expect classic` passes after each. `sync-dev.ps1 -AcceptSiteDesign <design>`: the check passes on every worker for every
path, with caching; admin, login, settings and beta captured without preview equal the baseline. Restore by
3.2.6(b): the check passes for `classic`.

### 5.8 Records per phase

`CHANGELOG.md` `Unreleased` entry per phase with retained behaviour; `issues.md`, the Open Issues table and
`IssuesIndex.md` per phase (CLAUDE.md §5); plan state line; `doc-index` after each review artefact.

## 6. Owner decisions

**8 Dec 2026 (first): "approve all recommended decisions D-388-1 to D-388-5".** As approved: D-388-1 (a) light
only, toggle hidden; D-388-2 Grid Solver entry only for audiences that can open it; D-388-3 photo slots hidden
on the live site until a sourced, licensed image exists, no placeholders; D-388-4 compare tray for players only,
linking to `/players/compare`; D-388-5 accept per-worker effect with a restart after switching.

**8 Dec 2026 (second), after the launch review; recorded as given:**

- **D-388-5 AMENDED.** A live design switch takes effect through a rebuild and restart using the normal release
  gate. Saving a selection alone is not presented as publishing it. Implemented by 3.1 and 3.2 (build input,
  release record and gate, per-worker check covering hourly and daily routes, `/about`, `/privacy` and
  not-found, restore). The first wording ("restart after switching") is withdrawn: a restart does not converge
  cached pages (R-388-01). The per-worker acceptance stays in force for settings still read at runtime (3.1).
- **D-388-6 (new).** `/admin/**`, `/admin/login` and `/beta` keep their current UI; a public-only wrapper only
  if it genuinely isolates styles and theme state (root-level CSS, fonts, theme attributes, error pages),
  otherwise separate layouts. Determination from the code: the wrapper (3.4, evidence table, rejected
  alternatives); a failed P1 proof stops P1 for an owner choice.
- **D-388-7 (new).** Admin preview proven in a real browser over HTTPS with a production build, or, without DEV
  HTTPS, a browser on the host through localhost, documented (5.5). Secure cookie behaviour kept.
  Authorisation, CSRF, expiry, ending and the public-cache proof: 3.5, 5.4.
- **D-388-8 (new).** Per-design readiness flag enforced by the server-side save action; Classic always
  selectable; incomplete designs only through authorised preview; readiness defined in 3.3; negative test in 5.2.
  One stated exception, for proof only: the operator's loopback `env-unready` build on the DEV host (3.3, 5.6),
  never served beyond loopback and refused by both release paths.
- **D-388-1 AMENDED.** The theme toggle stays usable in every design with saved and system preferences; each
  new design gets light and dark tokens (3.8). Supersedes D-388-1 (a) "light only, toggle hidden".
- Also required: every MED resolved; Classic baseline before any edit and per-phase captures at desktop, 834
  tablet and mobile in light and dark (5.1, 5.3); Grid Solver navigation without making public pages dynamic
  (3.7, 5.6); `formatStat` reused, Brownlow's states kept, stable club ids (3.9).

**Decided 8 Dec 2026 (raised by r2 review R2-388-11):**

- **D-388-9 (APPROVED 8 Dec 2026: option (a)).** Owner, verbatim: "D-388-9: option (a), turn tracing on for
  the switch release". Production tracing (`AFLDB_TRACE_REQUESTS=on`) is enabled before the design-switch
  release's attended restart, `site-design-check` must see every worker 1..N answer every path, and tracing is
  removed at a later routine restart. The extra response headers and per-request journal lines are accepted
  for that window. Original question, kept for the record: Production does not send worker identity unless
  `AFLDB_TRACE_REQUESTS=on` (`deploy/server-cluster.mjs:147`, `:203-206`), which also adds `x-afldb-worker`,
  `x-afldb-pid`, `x-afldb-request-id` and `x-afldb-build` response headers and one journal line per request.
  Options: **(a)** enable tracing on production for the design-switch release (set before its attended restart,
  removed at a later routine restart), so the check proves every worker by identity; **(b)** accept
  zero-mismatch sampling (8 rounds per worker) plus `release.mjs status --expect <id>` as proof for
  production. The orchestrator does not choose: (a) changes production's response headers and logging. Until
  answered, a production design switch does not proceed; P1 to P6 on DEV are unaffected (DEV traces).

## 6a. Consolidated owner decision request (10 Dec 2026, completion run b; ANSWERED 10 Dec, outcome at the end of this section)

One request for every ISSUE-388 item that waits on the owner. Nothing below has been acted on. Reply per item
(for example "6a: all as recommended").

| # | Item | Facts (evidence) | Options | Recommended |
|---|---|---|---|---|
| 6a-1 | Plan rev 15 (3.6 items 6 and 7, the 3.8 replacement sentence, the 5.1 token replacement) | Both underlying changes are merged and DEV-verified: ISSUE-391 PR #55 (`0878299f`), ISSUE-389 PR #51 (`1ce8ceea`); evidence `docs/v2/evidence/app-issues-20261210/{i391,i389}/` | (a) approve as written; (b) amend | **(a) approve.** The text only describes what `main` already does; without it the P2 Classic comparison would fail on the font class tokens and `/privacy` |
| 6a-2 | F-002 (declared difference 1: IBM's hinted Plex files change Stats Desk sans widths on Linux headless Chromium) | Linux widths change -8.9% to +8.5% per row; Windows Chromium widths equal; Linux widths now closer to the boards than Google's files were (`p1b/README.md` "Self-hosted design fonts", `fonts/hint-view-*.json`) | (a) accept as a declared difference of the Stats Desk frame; (b) switch Stats Desk back to unhinted files (a code change, re-run of E1/E2/E7) | **(a) accept.** Visible effect is glyph width only; Classic unaffected; nothing to gain from (b) |
| 6a-3 | P1b-F6 (an in-place rebuild kept the preview key, so a DEV preview survived the redeploy) | Read-only investigation, 7f row below: production `release.mjs build` always builds in a new workspace from `git archive`, so Next finds no `.previewinfo` and generates a new key per release. Measured on DEV: three `release.mjs` builds of the same revision `e0a56d47` (ISSUE-392 rehearsal) have three different preview-key hashes (`efdb9917cc61`, `bfd7573d6623`, `16fa6fa95008`); the in-place DEV build `pyExLe7aJwhDWwXhTn2e4` carries `f056146e57c4`, the hash E8 recorded before and after the in-place P1b redeploy | (a) close F6: production unaffected, 3.5 stays an accurate observation for in-place DEV builds, which end when DEV moves to the release route (ISSUE-392); (b) also add a static test that the release build workspace is never seeded with `.next/cache` | **(a), with (b) folded into the P2 change set** (test-only, no DEV deploy needed). Residual: a rollback promotes an older release with its own older key, so a bypass cookie minted on that older release before it was replaced would be accepted again; the claim expires after 2 h, so the visitor sees "Preview ended" and Exit, as 3.5 describes |
| 6a-4 | Owner eyeball for the P1b exit (dark, 834 and no-board frames) | Images (gitignored) on the workstation in `D:\dev\afldb-issue-388\reports\ui-evidence\2026-12-09-issue388-p1b-fonts\` (the merged P1b code, `be3591b2`; hashes in `p1b/SHA256SUMS`); list and criteria in 6a-4 below | (a) accept; (b) list the frames to change (each becomes a P1b follow-up or folds into P2) | Look first at the known observation: Stats Desk home statistic labels with uneven letter gaps ("MAT CHES") at 1440 |
| 6a-5 | 358 `nl_search_log` rows tagged `afldb-issue388-p1b` on `afldb_dev` | Test telemetry from P1b `/search` captures, counted 10 Dec (`p1b/results/fonts-be3591b2/search-count-075329.json`); not re-counted in this pass (no read path without the live DEV checkout's `.env`, which this run may not touch) | (a) delete in one owner-role transaction that asserts `afldb_dev` and exactly the counted rows (the P1.0 and P1a pattern, `p1a/tools/search-log-cleanup.cjs` with the tag allowance widened to `afldb-issue388-p1b`); (b) keep | **(a) delete**, re-counting first; a DEV write, so it needs this approval |
| 6a-6 | Temporary admin `auth_users.id` 21 (`super_admin`, `example.invalid` address) | Every session revoked (0 active of 73); credentials reset before each use and no secret kept; audit rows kept (`p1b/ADDENDUM-20261210-dev-deploy.md`) | (a) keep as is; (b) deactivate now through the audited lifecycle control and reactivate at each phase; (c) delete (P1.0 precedent) | **(b) deactivate now**, delete at the P6 exit. A dormant `super_admin` is unnecessary between phases, and deactivation keeps the audit trail |

**6a-4 frames and acceptance criteria.** Root `D:\dev\afldb-issue-388\reports\ui-evidence\2026-12-09-issue388-p1b-fonts\`;
`<d>` is each of `footy-record`, `stats-desk`, `club-archive`.

- Dark: `live\<d>\*__dark.png` (11 routes x 3 viewports per design) and `preview\<d>\home__*__unset__system-dark.png`.
  Criterion: every text and control readable against its background; no Classic colour inside the design wrapper; the
  same layout as the light frame of the same route and width.
- 834: `live\<d>\*__834x1112__light.png` (11 per design) and Stats Desk's `preview\stats-desk\home__834x1112__light__*`
  (ended, toggled, tray-empty, tray-two). Criterion: the tablet layout the design defines (Stats Desk's Browse rail;
  Footy Record's section bar; Club Archive's archive nav), with no clipped navigation, no horizontal page scroll, and
  the page body (still Classic markup until P2–P6) inside the frame.
- No board: `live\<d>\{about,aflw,club,season,search-no-match,unmatched}__{1440x900,390x844}__light.png` and every
  `preview\<d>\home__*` state frame (consent, ended, toggled, menu-open, tray). Criterion: composed from the design's own
  primitives and tokens and consistent with that design's boarded home and player frames.
- Excluded: `privacy__*` (stale since ISSUE-389, rev 15 item 7; re-captured at P6) and `admin-login__*` / `beta__*`
  (staff frames, already proven Classic by computed style, E3).

**6a outcome (owner, 10 Dec 2026; executed in completion run c).** Owner words, per item:

| # | Owner decision (verbatim) | Outcome |
|---|---|---|
| 6a-1 | "Approve rev 15." | Rev 15 APPROVED and in effect (history row 15; 3.6 items 6 and 7; the 3.8 sentence; 5.1 token replacement) |
| 6a-2 | "Accept F-002 as a permanent declared font-width difference. Check the uneven statistic label spacing separately during visual verification." | F-002 is a permanent declared difference of the Stats Desk frame. The label check is V-1 in `p1b/EYEBALL-20261210.md`: the uneven gap is real in **MAT CHES** only, at the small upper-case label size (glyph positions, not layout) |
| 6a-3 | "Accept the production-unaffected finding. Verify preview-key separation on DEV after ISSUE-392 installation and complete the proposed regression coverage before closing P1b-F6." | **P1b-F6 CLOSED.** After the ISSUE-392 cut-over (DEV on the release route), preview-key SHA-256 prefixes from `prerender-manifest.json`: adopted in-place build `j4b8alNTzPzBIgtNwxeeP` `f056146e57c4` (the in-place key E8 recorded) vs the first release-route build `urK2fBnLyCKIe_b1PS5qs` `b4a42a0dc2dc`; no `.previewinfo` in any build workspace (`issues/closed/AFLDB-ISSUE-392-evidence/cutover-20261210/README.md`). Regression coverage: `tests/deploy-release.test.ts` "AFLDB-ISSUE-388 P1b-F6" (3 static cases: a new uniquely named workspace; `git archive` only, `.next/` ignored; nothing but the archive and the `.env` link enters the workspace before `npm run build`), commit `de27494c`, 3/3 PASS on the workstation |
| 6a-4 | "Perform a visual review of the retained screenshots and provide a concise contact sheet for my acceptance, highlighting any actual defects." | Done: `p1b/EYEBALL-20261210.md` (18 contact sheets + one zoom, gitignored under `reports/ui-evidence/2026-12-10-issue388-p1b-contact-sheets/`). Every 6a-4 criterion met; findings V-1 (LOW, Stats Desk label gap), V-2 (LOW, Club Archive 390 header search has no placeholder or visible button), V-3 (INFO, Club Archive season accordions at 390, P3), V-4 (INFO, truncated placeholders). **ACCEPTED by the owner 10 Dec 2026 (verbatim: "I accept the 6a-4 review as is")**, with the proposed dispositions: V-1 part of F-002 (a label letter-spacing check may fold into P2), V-2 into P2, V-3 into P3, V-4 into P2. **P1b exited** |
| 6a-5 | "Approve deletion of the 358 explicitly tagged P1b search-log rows from the DEV database only. Verify the target and exact count within the transaction, abort on a mismatch and record the before/after counts." | Done 10 Dec 08:11Z: `p1b/tools/search-log-cleanup.cjs` (the P1a tool with the tag allowance changed to `afldb-issue388-p1b`; sha256 `bb56d447…0fb31`), owner role, one transaction asserting `current_database() = 'afldb_dev'` and exactly 358 deleted: re-count **358**, deleted **358**, after **0**; re-read 0 (`p1b/results/completion-20261210c/search-log-delete.json`) |
| 6a-6 | "Approve deactivation of temporary admin 21 through the existing admin lifecycle control. Confirm zero active sessions and preserve the audit history. Leave permanent deletion for P6 approval." | Census (read only, auth role, `afldb_dev`, `p1b/tools/admin21-census.cjs`): id 21 `super_admin`, enabled, 73 sessions, **0 active**, 0 not revoked; audit by id 21: `admin.login` 73, `admin.logout` 5, `settings.design_preview_started` 137, `settings.design_preview_ended` 15; 3 other active super admins. **DEACTIVATED 10 Dec 2026 08:28:58Z by the owner** through the lifecycle control on DEV (`/admin/admins`; self-deactivation is refused, so it needed the owner's super-admin session). Census re-run 08:29Z: `disabled_at` 2026-12-10T08:28:58.488Z, 0 active sessions, audit rows by id 21 unchanged; one `admin.deactivated` row at the same instant, actor user 4, reason recorded; 3 other active super admins (`p1b/results/completion-20261210c/admin21-{before,after,audit-after}.json`). Permanent deletion waits for the P6 approval |

## 7. Finding dispositions

### 7a. Launch review (R-388-01 to R-388-18)

| ID | Grade | Disposition | Verification |
|---|---|---|---|
| R-388-01 | HIGH | Accepted, changed: live design is a build input; saving never publishes (3.1, 3.2); D-388-5 amended. Item 3 (per-page attribute) rejected: no runtime mixing remains | `site-design.test.ts` "Draft off returns built"; `admin-settings-actions` "no revalidatePath"; 5.7 save-without-rebuild and per-worker check with witnesses |
| R-388-02 | HIGH | Accepted: public-only frame, staff path test, staff catch-alls (3.4) | `site-design-preview.spec.ts` staff screens and catch-all 404s; captures of staff screens per design; 5.7 live captures |
| R-388-03 | HIGH | Accepted: readiness in action and build (3.3); Classic fallback; coverage manifest | `admin-settings-actions` negative direct-save test; build-resolver refusal; coverage test |
| R-388-04 | HIGH | Accepted: viewports, states, schemes, routes per phase (5.3) | Closure checklist per phase; missing viewport is a FAIL |
| R-388-05 | MED | Changed by owner (D-388-1 amended): light and dark per design (3.8) | Scheme captures incl. system-dark and system-light; toggle state |
| R-388-06 | MED | Accepted: entry only when `gridAudience === 'public'`, no session read (3.7) | `site-design.test.ts` TOOL_NAV gating; 5.6 per-design route table and caching assertions |
| R-388-07 | MED | Accepted: guarded start action, separate pre-auth exit file, signed claim, expiry, audit, logout clears (3.5) | Resolver cases; `auth.test.ts` boundary entries; preview spec incl. cross-origin replay |
| R-388-08 | HIGH | Accepted: HTTPS or documented host-localhost environment (5.5) | Preview spec evidence with cookie attributes and BUILD_ID |
| R-388-09 | MED | Accepted: baseline pinned to `ecebec07`, tracked, hashed, same-day comparison (5.1) | `SHA256SUMS` hash in this issue before the first P1a commit; P1a/P1b comparison |
| R-388-10 | MED | Accepted (5.4) with real witnesses at P1a and P1b and a cold path | 5.4 items 1-5 at P1a and P1b |
| R-388-11 | MED | Accepted: all six families `preload: false` | 5.1 head comparison: no new font link |
| R-388-12 | MED | Accepted (3.9) | `tests/format.test.ts` cases |
| R-388-13 | MED | Accepted (3.7, 3.9) | `format.test.ts` Bears/Lions and null year; tray href case |
| R-388-14 | MED | Accepted: test homes and wiring (5.2); `TOOL_NAV`; AFLW swap in every shell | `site-design-capture.spec.ts` per-design nav parity; project test counts listed |
| R-388-15 | MED | Accepted: audits, records, operating note, CSS-only error/not-found, design to client only as a prop or the build constant, build per phase | Closure reconciliation; audit payload asserted |
| R-388-16 | LOW | Accepted: separate `saveSiteDesign` (3.1) | `admin-settings-actions` "saveSiteSettings never writes site.frontend_design" |
| R-388-17 | INFO | Accepted: section 2 corrected | Text only |
| R-388-18 | INFO | Accepted, corrected by R2-388-10: after a new build no banner shows; the visitor is on the live cached site (3.5) | P1b redeploy: no banner, live witness, `x-nextjs-cache` present. Superseded by rev 14 (3.5, 10 Dec 2026): E8 is an observation, not a criterion |
| Q-8 | (question) | Moot for live designs; preview start and exit use full loads | 5.4 item 5 |

### 7b. r2 review (R2-388-01 to R2-388-23)

| ID | Grade | Disposition | Verification |
|---|---|---|---|
| R2-388-01 | HIGH | Accepted: loopback-only `env-unready` builds, per-design route table, caching assertions incl. on-demand slug, readiness condition 3, design-change smoke (3.2, 3.3, 5.6) | 5.6 items 1-2 per design per phase; `deploy-release.test.ts` caching verdict and `env-unready` refusal |
| R2-388-02 | MED | Accepted: banner witness at P1a, real design and cold path at P1b (5.4) | 5.4 at P1a and P1b |
| R2-388-03 | MED | Accepted: two files (3.5) | `auth.test.ts` boundary policy passes unmodified in its rules |
| R2-388-04 | MED | Accepted: strict `isSiteDesign` for writes and gates (3.1) | `site-settings.test.ts`; garbage-save and stored-garbage cases |
| R2-388-05 | MED | Accepted: status, content type and positive Classic witness; redirect is FAIL; design-change smoke must render `/` (3.2.3, 3.2.5) | `deploy-release.test.ts` witness cases |
| R2-388-06 | MED | Accepted: absent `siteDesign` = classic; hotfix path; readiness for both sources; DEV pre-read from the previous record (3.2) | `deploy-release.test.ts` adopted-release case; resolver cases |
| R2-388-07 | MED | Accepted: tracked text artefacts and hashes; same-day comparison for data routes (5.1) | Hash recorded before the first P1a commit |
| R2-388-08 | MED | Accepted: projects and specs named (5.2) | Run lists each new project with a non-zero count |
| R2-388-09 | MED | Accepted: 13 routes named; consent state; `html`/`body` in equality; no portals, `ds-` rule (3.4, 5.1, 5.3) | Capture spec checks; CSS-scope test |
| R2-388-10 | MED | Accepted (3.5, R-388-18 row) | P1b redeploy observation (rev 14: not a criterion) |
| R2-388-11 | MED | Owner decision D-388-9: option (a) APPROVED 8 Dec (section 6); production tracing on for the switch release | Switch-release record shows `AFLDB_TRACE_REQUESTS=on` before the restart and `site-design-check` output naming every worker 1..N |
| R2-388-12 | MED | Accepted: readiness condition 3 (3.3) | Flip PR cites 5.6 evidence |
| R2-388-13 | LOW | Accepted: CSS bytes of `/` recorded per phase | 5.1(d) per phase |
| R2-388-14 | LOW | Accepted: `@next/env` `loadEnvConfig` | Resolver unit case |
| R2-388-15 | LOW | Accepted: resolver catches and returns live | "session read throws → live" case |
| R2-388-16 | LOW | Accepted: sign-out in Draft Mode ends with a full load | Preview spec "after sign-out `/` shows no witness" |
| R2-388-17 | LOW | Accepted | `format.test.ts` null era year |
| R2-388-18 | LOW | Accepted: baseline pinned to `ecebec07` | 5.1 |
| R2-388-19..23 | INFO | Accepted: citation corrected (3.1), guard wording (3.5), `Cache-Control` by containment (3.5, 5.4), claim encoding (3.5), index row at P0 | Text; P0 records |

### 7c. r3 review (R3-388-01 to R3-388-19; verdict PASS)

| ID | Grade | Disposition | Verification |
|---|---|---|---|
| R3-388-01 | MED | Accepted: DEV gate before the build, serving design read from the running service, resolver `--check` writes nothing (3.2.1, 3.2.4); closes R2-388-06 (d) | `sync-dev` test cases (5.2); 5.7 negative run twice, `BUILD_ID` unchanged |
| R3-388-02 | MED | Accepted: declared differences fixed before apply (3.6); `/admin/settings` by computed style; normaliser strips Server Action ids and is frozen by a two-build control (5.1) | P1.0 control diff empty; P1a comparison |
| R3-388-03 | MED | Accepted: per-phase comparison base is the branch's merge-base with `main`; `ecebec07` stays the visual anchor (5.1) | Phase report lists non-388 commits between anchor and base |
| R3-388-04 | MED | Accepted: staff HTML hashed, never committed (5.1) | No `@` address in the evidence folder before the P1.0 commit |
| R3-388-05 | MED | Accepted: boards and written spec exported into the repository at P1.0, with a board-to-route map; uncovered routes declared (P1.0, 5.3) | Reference folder and its hashes exist before P1b |
| R3-388-06 | MED | Accepted: presentation parity test; pre-recording-era instances per phase; head and JSON-LD equality (5.2, 5.3, 5.6 item 5) | `site-design.test.ts` parity cases; 5.6 item 5 per phase |
| R3-388-07 | LOW | Accepted: production config requires the resolver's record only (3.2.2) | Config unit case or build refusal observed |
| R3-388-08 | LOW | Accepted: `source: "none"` and `"adopted"`; refusal text names both exits (3.2.3) | `deploy-release.test.ts` cases |
| R3-388-09 | LOW | Accepted: check arguments named; smoke ISR path `/` (3.2.3, 3.2.5) | `deploy-release.test.ts` argument parsing |
| R3-388-10 | LOW | Accepted: at-rule names carry `ds-` (5.2) | CSS-scope test |
| R3-388-11 | LOW | Accepted: `getGridAudienceForNav` fails to omit (3.7) | `site-design.test.ts` failure case |
| R3-388-12 | LOW | Accepted: sign-out last in its own project; in-page link before asserting (5.2) | Project order in the run output |
| R3-388-13 | LOW | Accepted: own connection, `loadEnvConfig(dir, false)` (3.2.1) | Resolver unit case |
| R3-388-14 | LOW | Accepted: exception written under D-388-8 (section 6) | Text |
| R3-388-15 | LOW | Accepted: claim-expiry case reloads before asserting (5.2); r3 addendum LQ3-2 | Preview spec |
| R3-388-16 | INFO | Accepted: non-AFLW unmatched URL (3.2.5, 5.6) | Text |
| R3-388-17..19 | INFO | Fixture build writes the record; guide citation noted; index row at P0 | P1a tests; P0 records |

### 7d. P1a launch review (R4-388-01 to R4-388-13; verdict PASS-WITH-MED) and P1a implementation findings

| ID | Grade | Disposition | Verification |
|---|---|---|---|
| R4-388-01 | MED | Accepted: `next typegen` exempted by the `next` CLI's `typegen` argv token (3.2.2) | Host, fresh checkout: `npm run typecheck` before the first build exit 0; direct `next build --webpack` refused ("site-design.build.json is missing"); `npm run build` succeeded (p1a evidence `build-facts.json`) |
| R4-388-02 | MED | Option A: at P1a the public frame wraps the Classic chrome in `div.site-design[data-site-design]` | `SiteFrame`; preview spec (staff screens carry no design) |
| R4-388-03 | MED | P1a test subset: site-settings, admin-settings-actions, site-design (runtime, resolver), auth, deploy-release, both sync-dev tests, preview and capture specs. Deferred: CSS scope, `TOOL_NAV`, `getGridAudienceForNav`, tray, `format.test.ts` (P1b); coverage manifest (P1b, before any readiness flip); parity (P2 on) | Test runs in the p1a evidence README |
| R4-388-04 | MED | r3 wording: an unreachable or ambiguous serving design refuses unless `-AcceptSiteDesign <resolved>` | `sync-dev-remote.test.sh` 388 cases (Linux 95/95) |
| R4-388-05 | MED | Recorded staff hashes are a P1.0 record; `/admin` compared as a same-day cand/base pair; `/admin/settings` by removing the declared section, then computed style | p1a `html-compare.json`, `settings-attribution.json` |
| R4-388-06 | MED | Empty diff conclusive; a non-empty data-route diff is attributed by the paired same-day base | p1a `html-compare.json` |
| R4-388-07 | MED | No HTTPS origin on DEV (repo `deploy/Caddyfile` and read-only host inspection: Caddy `:8090` only, no `:443`/`:80`); 5.5 run on the host through `http://localhost` of a production build. **Owner confirmed 9 Dec 2026 (verbatim): "I confirm localhost is the accepted browser test environment for this phase"; 5.5 then PASS on the deployed DEV cluster through `http://localhost:3100` (p1a `ADDENDUM-20261209-dev-deploy.md`).** Rev 8: the limitation is now visible, not silent (3.5, 7e PR41-1) | p1a `isr-proof.json` cookies; preview spec evidence |
| R4-388-08 | MED | P1a is reported with a RUN/PENDING table; not marked exited while deployment items are pending | Section 4 P1a row |
| R4-388-09..12 | LOW | Preview claim epoch constant 1, invalid built constant falls back to Classic; client `location.assign` for full loads, banner after the skip link; `--workers` with no worker header is a FAIL naming `AFLDB_TRACE_REQUESTS`; shared `BUILD_ID` reader; `@next/env` reliance documented in `docs/deployment.md` 3b (no dependency change) | Unit tests; `docs/deployment.md` |
| R4-388-13 | INFO | Noted | — |
| P1a-F1 | MED (fixed; caught by the phase's own build gate, unmerged) | Host build failed: `next.config.ts` imported `site-settings.ts`, whose `@/` imports Next's config transpiler cannot resolve. Design names moved to the dependency-free `src/lib/site-design-names.ts`, re-exported; a test pins the config's import set | `e7220dd3`; host build and typecheck PASS |
| P1a-F2 | MED (fixed; caught by the 5.1 comparison, unmerged) | Every Classic page differed from the base only in React tree-position ids (`useId`, `$ACTION_KEY`): the banner had its own null child slot in `<body>`. The banner now shares the header's slot | `0fb459e5`; 11/11 public routes byte-equal to base and to P1.0 |
| P1a-F3 | MED (fixed) | Preview spec judged "full load" on `framenavigated`, which also fires for a same-document history update; now the page `load` event | `a5045a61`; preview suite 8/8 |
| P1a-F4 | MED (fixed) | Sign-out spec followed the beta gate's redirect off loopback (refused by the black-hole proxy); the signed-out reader now holds a beta claim | `da3744ca`; sign-out PASS |
| W2b-W-001 | MED | `-SiteDesignPlayer` optional: a changing (or unreadable but accepted) design is refused by the gate without it; an unchanged design skips the post-restart check and says so | `sync-dev-static.test.ps1`, `sync-dev-remote.test.sh` |
| W2b-W-002 | MED | SSH payload measured: 23,472 base64 characters (23,496 with acceptance) of the 24,000 limit; headroom about 500 characters, noted for P1b (superseded: 56 after rev 8, then 3,532 true worst case after PR41-R3, see 7e) | `sync-dev-static.test.ps1` PASS |

### 7e. PR #41 review (9 Dec 2026; the three "important" findings, owner-approved fixes) and the fix-plan review

Fix plan reviewed by `afldb-reviewer` before any edit: PASS-WITH-MED, no CRIT/HIGH (return persisted in
`.phaneslight/returns/issue388-p1a-fix-20261209/`).

| ID | Grade | Disposition | Verification |
|---|---|---|---|
| PR41-1 | Important | Confirmed (`next/dist/server/async-storage/draft-mode-provider.js:39-40`: Secure unless `NODE_ENV=development`). Fixed: 3.5 "Secure context"; known DEV limitation recorded there and in `docs/deployment.md` 3b | `site-design.test.ts` (origin table, `next dev` exemption), `admin-settings-actions.test.ts` (insecure → refused, no cookie/Draft Mode/audit; localhost and HTTPS → unchanged; capability first); captures `reports/ui-evidence/2026-12-09-issue388-p1a-fix/` (p1a `ADDENDUM-20261209-pr41-fixes.md`) |
| PR41-2 | Important | Confirmed (`sync-dev.ps1` built with plain `npm run build`, which re-reads the selection). Fixed: build pinned to the gated design, pinned resolution proven before the build (50), record checked after it (51) (3.2.4) | `sync-dev-static.test.ps1` (pinned line, no unpinned build, pre-build proof before `npm run build`, post-build check before the restart, payload of every variant); `sync-dev-remote.test.sh` 6 new e2e cases |
| PR41-R1 | Important (re-review of the fix, 9 Dec) | Confirmed (`deploy/server-cluster.mjs:90`, `:226`): the first fix checked the record only AFTER `next build` had replaced `.next/standalone`, and its exit-50 text ("the old build keeps serving") was false: a re-forked worker or a unit restart loads the new tree. Fixed: pinned `--check` proof before the build (50, tree, `BUILD_ID` and record untouched); the post-build check is now 51 with an accurate "mixed state; rebuild or restore DEV now" message; exit meanings and `docs/deployment.md` 3b corrected. Payload largest 23,944 (headroom 56) | `sync-dev-static.test.ps1` PASS; host `sync-dev-remote.test.sh` 101/101 (3 pre-build refusals: another design, env-unready, resolver refusal; 2 post-build 51 cases) |
| PR41-R2 | Important (second re-review, 9 Dec) | Confirmed: the pre-build proof left 56 characters of the 24,000 SSH argument limit, measured only with short inputs; long real inputs (design `club-archive`, club `greater-western-sydney`, a long player slug) gave 23,968, so a longer branch or slug could throw "too large" before connecting (fails safe, blocks the deploy). Fixed without removing a check: `sync-dev.ps1` drops the remote helper's comment-only lines from the payload (the helper has no heredocs). Worst case 23,968 → 20,348 (3,620 reclaimed; headroom 3,652); default 23,724 → 20,100; pinned + gate 23,924 → 20,300 | static test measures the worst case (longest `SITE_DESIGN_NAMES` entry, long club and player slugs) and requires ≥ 300 headroom; remote suite `e2e 388: shipped helper drops only comment lines` (`declare -f` / `declare -p` equal, negative control detected); host 102/102 (the 101 unchanged plus that case), commit `fc097961` |
| PR41-R3 | Important ×2 (third re-review, 9 Dec) | (1) Confirmed: the R2 "worst case" omitted inputs every execute run supplies. It now adds a long `-BackupDir` and `-ArtifactArchive` (workspace path, 21-character BUILD_ID), an ISO window with offset and ledger 119/119, with the default `RequiredConfig`/`ConflictTimers`: 20,468 of 24,000, headroom 3,532 (the same inputs at `be718bad` give 24,088, over the limit). (2) Confirmed: the strip was proven only by an opt-in e2e case. Chosen option: an always-run proof in the static test, run by the Git Bash the test already requires: the shipped helper has no comment line; bash `declare -f` (bodies without comments) and `declare -p AFLDB_PF_*` of the shipped copy equal the file's; two mutated copies (one function line, one variable line dropped) differ; and the helper's top level holds only comments, function definitions, `}` and `AFLDB_PF_*` assignments, so the proof covers every line. Residual risk: none known while that top-level rule holds (it fails loudly otherwise); the proof uses the workstation's bash, whose parse of this POSIX-plain helper matches Linux bash in the e2e case | `sync-dev-static.test.ps1` PASS (commit `397e5ace`); `sync-dev.ps1` and the generated script unchanged, so the host suite (102/102 at `fc097961`) stands |
| PR41-3 | Important | Confirmed (`adopt` ignored the checkout's record). Fixed: `adoptSiteDesign` (3.2.3) | `deploy-release.test.ts` unit case and 3 spawn cases (record recorded, disagreement and env-unready refused, nothing created) |
| F-001 | MED | Accepted: the reason travels as a prop (`previewBlockedReason`); the client never imports `site-design.ts` (server-only) | typecheck |
| F-002 | MED | Accepted: migration-only assertion matches the pinned form; "no unpinned build" added; markers repointed; npm stub writes the record only for `run build` | static and remote suites |
| F-003 | MED | Accepted: every variant measured before and after; one-line `node -e` check; limit unchanged. Largest (pinned, ISSUE-107 gate, accepted design, player) 23,692 → 23,792, then 23,944 after PR41-R1; default 23,472 → 23,576 → 23,724. Headroom 56 characters with short inputs (superseded by PR41-R2/R3: true worst case 20,468, headroom 3,532, test requires ≥ 300) | `sync-dev-static.test.ps1` prints and asserts the sizes |
| F-004 | MED | Accepted: strict `>`, missing `BUILD_ID` is a Refusal, refusal names both exits, tests set mtimes | `deploy-release.test.ts` |
| F-005 | LOW | Accepted: `previewBlockedReason` returns null under `next dev` | unit case |
| F-006 | LOW | Accepted: the capture uses its own route guard (no black-hole proxy) allowing only the host under test | capture record |
| F-007 | INFO | Recorded as the known limit in 3.2.3 | Text |
| F-008 | INFO | Accepted: existing 388 entry updated; R4-388-07 stays pending owner confirmation, now with the limitation visible in the UI (confirmed by the owner 9 Dec 2026, see R4-388-07) | Records |

### 7f. P1b launch review (R5-388-01 to R5-388-12; verdict PASS-WITH-MED) and P1b implementation findings

Review artifact `documentation/plans/PLAN-issue388-site-designs-REVIEW-p1b.md`; execution plan with the full
dispositions `documentation/plans/PLAN-issue388-p1b-execution.md` section 3b (returns persisted in
`.phaneslight/returns/issue388-p1b-20261209/`).

| ID | Grade | Disposition | Verification |
|---|---|---|---|
| R5-388-01 | MED | Accepted: CSS-scope grammar parsed with `postcss` (optional theme anchor + the file's prefix, each selector of a list, `ds-*` plus a reasoned Classic allowlist, at-rule names `ds-`), one negative fixture per refusal | `tests/site-design.test.ts` scope block |
| R5-388-02 | MED | Accepted: wrapper `site-design ds-root ds-<design>`; `frame.css` (0,3,0)/(0,3,1), design files (0,4,0)/(0,4,1); never rely on source order; the frame declares no tokens | specificity test |
| R5-388-03 | MED | Accepted: element list per design frame defined; token completeness (every `:root` token redeclared by each wrapper, light and both dark paths) | static test; capture spec preset/layout equality |
| R5-388-04 | MED | Accepted: criterion table E1-E9 (execution plan section 4); P1b reported "implemented; exit criteria PENDING" | p1b evidence README |
| R5-388-05 | MED | Accepted: the owner's authorisation for this run recorded verbatim (execution plan section 3a) | — |
| R5-388-06 | MED | Accepted: P1b row and the 5.2 `format.test.ts` row amended (rev 9): four primitives to P2, Brownlow case to P4; `StatValue` not-recorded only for null/undefined | `tests/format.test.ts` |
| R5-388-07 | MED | Option B: `IBM_Plex_Sans` 700 and `IBM_Plex_Mono` 600, `preload: false`, own variables; Classic font calls untouched | fonts scan test; E1 (no new font preload) |
| R5-388-08..11 | LOW | Declared in the p1b evidence README | — |
| R5-388-12 | INFO | Records and `doc-index` done | — |
| P1b-F1 | MED (open as ISSUE-391) | `next/font/google` build failure `Cannot read properties of null (reading '1')` (`next/dist/compiled/@next/font/dist/google/loader.js:122`): Google Fonts intermittently answers with extensionless `fonts.gstatic.com/l/font?kit=…` URLs; 3 failed builds in about 9 font-heavy builds on the DEV host (once in a Classic family). Fails closed; a retry builds. P1b's six families make it more likely | ISSUE-391; build logs in the p1b evidence |
| P1b-F2 | MED (fixed, unmerged) | Starting a non-Classic preview did not navigate to `/`: the refresh swaps the root `<body>` subtree from the Classic frame to `SiteFrame`'s design branch, remounting the form before its effect ran. The navigation now happens inside the action wrapper | `61f8cfb8`; 5.4 item 3 and the preview suite with Stats Desk |
| P1b-F4 | MED (fixed, unmerged) | Classic's minimal preset (`themes.css:178`, all four `.split` border colours) reached `.split` inside every design frame; `frame.css` now restores all four sides | `653bcac3`; capture spec preset/layout equality PASS for Footy Record and Club Archive |
| P1b-F5 | MED (resolved by declared difference plus test, rev 11) | **Owner decision 9 Dec: "Accept the swap and make the equality check wait for fonts".** Declared difference 3.6 item 5; the capture spec's preset/layout sweep loads every font the measured text uses (enumerated from computed styles) before each measurement and fails on any font that does not load (`938d896f`, tests only). Re-run at `938d896f`: preset/layout equality PASS for all three designs, 76 passed / 0 failed / 27 skipped (`results/f5-938d896f/`). History: in Chromium, Stats Desk's IBM Plex Mono 600 face (`site-design-fonts.ts` `plexMono600`, same family name as Classic's 400/500 call, `preload: false`) is not requested at first render although 248 elements on `/seasons/1964` ask for weight 600; it loads on the first style recalculation, and the text reflows (first `th` 68.56 → 67.84 px). Reproduced on the env-unready Stats Desk build too. Mechanism inside Chromium not established. The owner-chosen fix (9 Dec: self-hosted faces under distinct family names, `fc5aa9ad`) was checked first and does NOT remove the miss (the 600 face of `AFLDB Stats Mono` is equally unrequested; `th` 68.5625 → 67.8438 px, 3 of 3 runs), so the shared family is not the cause; reverted in `455f15c2` | capture spec preset/layout equality PASS at `938d896f` (`results/f5-938d896f/pw-preview.log`; it failed for Stats Desk before, `results/pw-preview.log`); diagnostics `results/font-diag.txt`, `results/font-diag-fc5aa9ad.txt` |
| PR45-R1 | Important (PR #45 review; fixed, unmerged) | Stats Desk's phone More panel and tablet Browse rail closed only when `usePathname()` changed, not on a link tap, so Search from `/search?q=…` or Players on `/players` left the panel over the page. Both now close on a tap on any link inside them (pathname, Escape, outside press and focus return unchanged) | `be7d70ba`; capture spec "menus close on a tap on the current page's link (R1)" at 390/834 (`062beab6`): FAILS on the pre-fix build, PASSES after (p1b README, review fixes) |
| PR45-R2 | Important (PR #45 review; fixed, unmerged) | Club Archive's Tools drawer (`openAt`) survived a client navigation, so Back to the page it was opened on showed it open again with `aria-expanded=true`. Any pathname change now clears it (adjust state while rendering, no effect) | `be7d70ba`; capture spec "menus stay closed after a body link and Back (R2)" at 390/1440 (`062beab6`): FAILS before, PASSES after |
| PR45-R3 | Important (PR #45 review; fixed, unmerged) | Club Archive's consent banner kept Classic's 640px-and-narrower lift (`globals.css:1937`, `bottom: var(--tabbar-height)`), 56 px above the viewport bottom with page content beneath, though the design has no tab bar. It now resets `bottom: 0` (as Footy Record). Missed earlier because no check measured the banner's position: the computed-style list has no `bottom`/`top`, and the 390 consent captures and the closure visual checklist checked presence and colours only. New checks: banner bottom edge = viewport bottom (or Stats Desk's tab-bar top where the tabs show) on every design capture with the banner, preview and live; static rule check in `tests/site-design.test.ts` | `be7d70ba`; checks `062beab6`: FAIL before (788 vs 844 px at 390, preview and live), PASS after |
| F-001 (fonts) | HIGH (found before push; fixed, unmerged) | Stats Desk's design faces were declared under Classic's family names (`'IBM Plex Sans'` 700, `'IBM Plex Mono'` 600). Every `@font-face` ships on every route, so Classic text at those weights matched the design file (Classic computed style 70/78 at `937fa0e7` under the `modern` theme; latent since P1b with Google's file). Owner: "Give Stats Desk its own font family names". Stats Desk now uses `AFLDB Stats Sans` / `AFLDB Stats Mono` for every weight its wrapper uses; a test forbids any design name equal to a Classic family; E1 adds a no-design-font-request check (3.6) | `be3591b2`; E1 76/78 (2 explained: BUILD_ID wrap on `/admin/settings` 390), classic-font-check 0 requests on 22 pages, every check PASS (p1b README, "Self-hosted design fonts") |
| F-002 (fonts) | Declared difference (owner view pending) | IBM's Plex files carry TrueType hinting; on Linux headless Chromium Stats Desk sans text widths change by -8.9% to +8.5% per row (per-route ranges in the p1b README); Windows Chromium widths equal. The new Linux widths are closer to the Windows/board widths than before | p1b README, declared difference 1 |
| P1b-F3 | LOW | Consequence of P1b-F2: the preview Start forms take a client action, so without JavaScript they no longer post (server-rendered `action="javascript:…"`); staff-only, and without JavaScript the old form never navigated either. Within declared difference 3.6 item 3 | E1 `/admin/settings` (computed style equal to base) |
| P1b-F6 | MED, **CLOSED 10 Dec 2026** (owner 6a-3; preview-key separation measured on DEV after ISSUE-392, regression test `de27494c`; see 6a outcome) | In-place rebuilds reuse `previewModeId` from `<distDir>/cache/.previewinfo` until `expireAt` (`next/dist/build/preview-key-utils.js:50-88`). On DEV (10 Dec) the preview key hash prefix was `f056146e57c4` before and after the P1b build, and a Stats Desk preview minted on the old build stayed on after the redeploy: banner `active`, Stats Desk, `private, no-store`, workers 1-4 | 3.5 rewritten (rev 14). Production key reuse open, not decided (`release.mjs build` uses a fresh `git archive` workspace, `deploy/release.mjs:1432-1437, 1485-1525`; not verified on the host). `p1b/results/dev-e8-*.json`. **10 Dec 2026, completion run b (read-only investigation; outcome for the owner in 6a-3):** Next generates the key in `generatePreviewKeys` (`next/dist/build/preview-key-utils.js:50-88`), reading `<distDir>/cache/.previewinfo` and writing a new one when it is absent or expired (build call `next/dist/build/index.js:736-739`; the clean keeps `cache`, `:623-624`). `release.mjs build` makes a new workspace per build (`newWorkspace`, `deploy/release.mjs:1425-1430`, used at `:1485`), fills it by `git archive` (`extract`, `:1432-1450`; `.next/` is not tracked) and runs `npm ci` and `npm run build` there (`:1522-1525`); nothing copies a previous `.next/cache` in. So every production release build gets a new key. Measured on DEV (read-only, preview-key SHA-256 prefixes from each release's `prerender-manifest.json`): `release.mjs` builds of `e0a56d47` in the ISSUE-392 rehearsal `/mnt/ssd/afldb-i392-rehearsal-20261210T052842Z` → `efdb9917cc61`, `bfd7573d6623`, `16fa6fa95008` (three builds, three keys); `2dcb828f` → `5f6617bce094`; the adopted in-place DEV build `pyExLe7aJwhDWwXhTn2e4` → `f056146e57c4`, the hash E8 recorded before and after the in-place P1b redeploy. Reuse is confined to in-place builds (DEV `sync-dev.ps1`), which end when DEV takes the release route (ISSUE-392) |

### 7g. P2 launch review (R6-388-01 to R6-388-20; verdict PASS-WITH-MED) and P2 implementation findings

Review artifact `documentation/plans/PLAN-issue388-site-designs-REVIEW-p2.md` (0 CRIT, 0 HIGH, 15 MED, 3 LOW, 2 INFO);
execution plan with the full dispositions `documentation/plans/PLAN-issue388-p2-execution.md` section 12 (returns
persisted in `.phaneslight/returns/issue388-p2-20261210/`).

| ID | Grade | Disposition | Verification |
|---|---|---|---|
| R6-388-01 | MED | Accepted: `tests/coach-profile-route.test.ts` mocks the resolver to `'classic'`; it and `tests/seo.test.ts` join the focused runs; one full DB-free `npx vitest run` before records (E2) | E2 |
| R6-388-02 | MED | Accepted (option 1): presentation parity moves from 5.2's named home to a new `tests/site-design-parity.test.ts` (its hoisted mocks would replace modules `tests/site-design.test.ts` tests for real); static, manifest, lineage and compare cases stay | parity file |
| R6-388-03 | MED | Accepted: statistic columns per route, (row, column) identity with `data-ds-row`/`data-ds-col`, Classic detector (whole text the dash or `0`), sort by identity, per-variant counts, a fixture filling every conditional section (execution plan 12.1) | parity file; E6 |
| R6-388-04 | MED | Accepted: per-match and career Brownlow figures keep Classic's exact text as plain text, never `StatValue`; parity excludes Brownlow columns and compares their text per status | parity file; format tests |
| R6-388-05 | MED | Accepted: retained invariant test (no baseline; pages and presentations) plus a one-time recorded `git diff 0fcf7e91` with zero deleted lines; insertion points pinned | site-design test; `p2/results/` |
| R6-388-06 | MED | **Ruling I-5 accepted with conditions**: a derived SQL-free lookup in `clubs.ts` is inside 3.9/3.10 (3.10 read with 3.9: no SQL, signature or result-shape change); one cached no-argument `listClubs()` reader feeds the id map, slug lookup and lineage input; slug resolves to id then the by-id path; only row fields; Classic fallbacks; 3.9 gains the slug wording (rev 19) | format tests |
| R6-388-07 | MED | Accepted: lineage contract for renames, mergers/relocations, interim identities (Kangaroos), two predecessors (Bears and Fitzroy), organisation-slug successors; fixtures from DEV rows (`p2/instances.json`) | site-design test |
| R6-388-08 | MED | Accepted: match rows keep `formatRoundShort` as Classic (no `RoundLabel`; the row has no raw round label) | parity file |
| R6-388-09 | MED | **Ruling I-6 accepted with conditions**: FR focusable named region, row header, `colgroup`; SD radio control with `:has(:checked)`, no client JavaScript; CA one media query with a default, unique ids; wide tables in a scroll region; E5/E6 on the visible variant | capture spec E5/E6 |
| R6-388-10 | MED | Accepted: prop contract in execution plan 12.4 (`visible` sections, intros, derived values passed, `Breadcrumbs` reused, Club Archive one trail, reader reorder dropped and declared) | parity file; E7 item 5 |
| R6-388-11 | MED | Accepted: S1 owns every shared file; per-design parity modules; `it.todo` for stub routes; hook contract fixed in S1; E1-early Classic comparison of the five routes after S1 | E1-early |
| R6-388-12 | MED | **Ruling I-16 accepted**: census-guarded reset, every S4b write listed for approval at the time, three censuses, secret-file handling, abort path, cold slug, over-an-hour window disclosed | S4b evidence |
| R6-388-13 | MED | Accepted: scope reading recorded with the launch brief's operating lines quoted; `.env` source `/home/arm/projects/afldb/.env` (unit `EnvironmentFile=`); `doc-index` proposed to the owner (PENDING) | execution plan 12.6 |
| R6-388-14 | MED | Accepted: instances looked up before S1 (Martin Leslie `martin-leslie-9175`, `/draft/1986` 39 of 71 unlinked, first Lions draft year 1996, cold slugs); states added; 6a-4 checklist; E9 measures `::placeholder`; overflow and hydration on every P2 frame | `p2/instances.json`; capture spec |
| R6-388-15 | MED | Accepted: state column (execution plan 12.7); owner eyeball of no-reference frames added to E10; P2 reported "implemented; exit criteria PENDING" | p2 README |
| R6-388-16 | LOW | Accepted: one shared compare store for tray and add button | site-design test |
| R6-388-17 | LOW | Accepted: FR club colour band dropped (no data source), declared | p2 README |
| R6-388-18 | LOW | Declared in the p2 README (journey via Classic-bodied `/search`; tray "Player #id") | p2 README |
| R6-388-19, -20 | INFO | Noted; records additions taken (3.9 slug wording, 5.6 item 5 tool) | — |
| P2-F1 | MED (fixed) | The player page now imports the design presentations, whose `ClubIdentity` reaches `@/db/queries/clubs` and `@/db/client` at import; `tests/coach-profile-route.test.ts` (renders the page export) failed 3/18 with "DATABASE_URL is not set". The suite now mocks the clubs module, `@/db/client` and `@/db/authClient` (the Classic branch never calls them) | suite 18/18 |
| P2-F2 | MED (fixed) | The parity harness compared every variant with Classic's whole-route set, so Club Archive's per-table variant (season record as table and cards; career strip and match log unvarianted) could not pass. Declared-variant routes now compare each variant group with Classic restricted to the tables that group renders, and require the groups together to cover every Classic table | `tests/site-design-parity.test.ts`; 352/352 focused |
| P2-F3 | LOW | Each design stylesheet now holds its P2 page styles (about 1,770-1,860 lines, over the 500-line soft ceiling); the shells import one file per design and the scope tests read it by name, so splitting needs a shell change (not in P2) | declared |
| P2-F4 | INFO | E1-early (R6-388-11) after S1: route table identical to base and 8/8 Classic P2 instances exactly equal after normalisation (`p2/results/e1-early-html-compare.json`) | E1-early PASS |
| P2-F5 | MED (fixed `ff28e2a5`) | Stats Desk P2 rules in `src/styles/designs/stats-desk.css` (about 139 selectors, from line ~1044) attach page classes to the wrapper compound (`[data-site-design="stats-desk"].ds-page`, `.ds-table-scroll`) with no descendant space, so they never match: SD pages largely unstyled, tables push the page sideways, the group switcher hides nothing (E5 SD FAIL). Fix: add the descendant space; add a static test refusing a `ds-` page class compounded onto the wrapper selector | S4a `p2/results/pw-live-sd*`, `probe/overflow-sd.json` |
| P2-F6 | MED (fixed `ff28e2a5`) | FR and CA pages scroll sideways (`documentElement.scrollWidth > innerWidth`; FR 16, CA 20 frames): the absolutely positioned `.visually-hidden` "not recorded" span inside a table cell escapes the `position: static` `.ds-table-scroll` region (and CA season cards). Fix: `position: relative` on each design's scroll region and card | `p2/results/probe/overflow-{fr,ca}.json` |
| P2-F7 | MED (fixed `ff28e2a5`) | E4 journey: the click on the player result is intercepted by the search suggestion list in all three designs and also on Classic cand and base `0fcf7e91` (pre-existing; harness). Fix the spec (dismiss the suggestions before following the result); E4 unevidenced until then | `p2/results/pw-live-*.log` |
| P2-F8 | MED (fixed `ff28e2a5`) | E9 Club Archive: header placeholder 219 px in 199 px at 834; home placeholder (the admin-configured string) 320 px in 230 px at 390. Fix: CA home uses the design's own short prompt and the tablet header input is widened or padded down. The 390 header placeholder is transparent by design (the visible label carries the same words; recorded) and the E9 check must accept that case | `p2/results/pw-live-ca/p2-checks.club-archive.*.json` |
| P2-F9 | INFO | Tool fixes during S4a: `seo-compare.cjs` stripped React `<!-- -->` separators (false h1 difference); `compare-styles.cjs` keys on the P1b list, so Classic computed style 54/54 was computed separately (`p2/results/classic-style-cand-vs-base.json`) | — |
| P2-F10 (closure F-001) | MED (fixed `aac05a94`) | S5 closure: on `/draft/1986` at 1440 the SD and CA table note was clipped mid-word with the table (the note was the table `<caption>`, which takes the table width inside the `overflow-x:auto` region; SD SIGNING and later columns beyond the region). Fix: the table helpers render the note as the `figcaption` of a figure wrapping the scroll region; SD and CA let player, club, origin and signing cells wrap above 760 px. Closure F-002 (build exit unverified) settled from the host build logs (`DONE`, 1519/1519 pages, all four builds at `ff28e2a5`). Closure LOW F-003..F-009 recorded in the p2 README, no work | `p2/results/r3/` |
| P2-F11 | MED (**fixed `e6a75635`**, owner 11 Dec: "Fix this before P2 exits") | **Fix:** inside FR's `(min-width: 1000px)` block the picks table gets `min-width: 0` and the "Drafted from" cell wraps (`min-width: 10rem`). Below 1000 px the table keeps its width and scrolls in its region (I-6); Classic untouched; static CSS test in `tests/site-design.test.ts`. **Proof r4:** `/draft/1986` and `/draft/1996` at 1440: region 1116 = table 1116, all 7 headers inside, page 1440; 834/390 in-region scroll, page fits (`p2/results/r4/p2f11-fr.json`); frames re-reviewed (returns 12, 14). **Original finding:** Closure re-check F-R3-A: Footy Record `/draft/1986` at 1440 renders the picks table 1223 px wide in a 1116 px scroll region, so Age shows as a sliver and Games needs an in-region scroll (the page does not scroll; the note is unclipped). Unchanged by `aac05a94` (measured before and after). Not fixed in this run (context ceiling; a fix needs the SD/CA wrap treatment in `footy-record.css` plus a design rebuild and capture pass). Disposition for the owner: accept as in-region scroll under ruling I-6, or fix before P2 exits | `p2/results/r3/f001-fr.json`, `prefix-fr-ff28e2a5.json` |
| P2-F12 | LOW (fixed `e6a75635`) | Kit `shred` phase exits 1 after removing the secrets: its leftover `find` includes the just-removed `test-results` under `pipefail`. Absence was proven by a direct check before the workspace was deleted. Fix the tool before it is reused | `p2/README.md` (Admin 21) |
| P2PR-01 | MED (fixed `bb89d97c`) | PR #59 review (`afldb-reviewer`, PASS-WITH-MED, 0 CRIT/HIGH; return `.phaneslight/returns/issue388-p2-20261211/08`): FR match-log caption and FR/SD profile notices said a dash means "not recorded" while the cells show `n/r`. Now they say `n/r` | r5 frames (returns 12, 13) |
| P2PR-02 | MED (fixed `bb89d97c`) | SD season table and club stints listed oldest first (Classic newest first); now copy-then-sort newest first | r5 SD frames; clubs order unconfirmed in frames (both instances have one club), code read by closure |
| P2PR-03 | LOW (fixed `bb89d97c`) | `isr-proof.cjs` refuses a non-loopback base | closure return 14 |
| P2PR-04 | LOW | All three design homes drop the admin-configured rotating search placeholders (declared in the p2 README) | declared |
| P2PR-05, -06 | LOW | SD home prints the `n/r` key with no statistic cell; CA profile height/weight test could print a bare `0` (unreachable with real data). No work | — |
| P2PR-07, -08 | INFO | `run.sh` port guard can never fire (`serve.sh` is the effective guard); the parity file exercises the `ClubIdentity` fallback path (slug and lineage are covered in `format.test.ts`) | — |
| P2-V (visual review, owner item 5) | — | All 253 r3 design frames (incl. the 238 without a reference board), read as 763 tiled sheets, plus the consent-declined replacements (CA r4, FR and SD r5) that recover what the banner hid: 0 HIGH; the two MEDs were P2-F11 (fixed) and the FR match log scrolling in its region at 1440 (accepted under ruling I-6 as for SD/CA, LOW). The rest is LOW/INFO, listed for the owner with three contact sheets in `p2/EYEBALL-20261211.md`. One LOW worth an owner decision: the shared footer still says not-collected statistics are shown as "—" (Classic's text) while designs show `n/r` (closure F-001; carried to P3) | `p2/EYEBALL-20261211.md` |
| P2-A21 (admin 21) | — | Owner item 1 asked to deactivate admin 21 through `/admin/admins`. The page refuses self-deactivation ("This is your own account. Another super admin must change it."; `src/app/admin/admins/LifecycleControls.tsx:303`, `lifecycle-actions.ts` code `self`), no CLI exists, scripting under the owner's account is forbidden, and deactivation by SQL is not allowed. So the run revoked every session, deleted the secrets and confirmed 0 active by census; **deactivation is left to the owner**. **Done 11 Dec 2026:** the owner deactivated it in `/admin/admins` (audit `admin.deactivated` 22:11:59.767Z, actor the owner's account, target id 21, reason recorded); read-only census `--expect after-deactivation` PASS (22:13:22Z): disabled, 83 sessions, 0 not revoked, 0 active; audit rows kept (`admin.login` 83, `admin.logout` 7, preview started 151, ended 21) | `p2/ADDENDUM-20261211-dev-deploy.md` |
| Resume point (superseded) | — | **Orchestrator run 2 finished 10 Dec 2026 ~13:05Z.** Commits `ff28e2a5` (P2-F5..F8), `aac05a94` (P2-F10) and the records commit. Every P2 workspace and the kit deleted on the DEV host (13:02Z). Admin 21 enabled with 0 active sessions: the owner deactivates it. 50 tagged `nl_search_log` rows kept. **Next (owner):** rule on P2-F11 (accept under I-6 or fix); push, PR, review, merge; DEV window; eyeball the no-reference frames; decide on the tagged rows; `doc-index` PENDING (not approved). Returns `.phaneslight/returns/issue388-p2-20261210/` (01-16) | — |
| Resume point (superseded) | — | **Orchestrator run 3 finished 11 Dec 2026 ~22:10Z.** Commits `e6a75635`, `ece10923`, `bb89d97c` (PR #59, merged `ae697d89`) and the records PR from `claude/issue-388-p2-records`. DEV serves release `ae697d89dfce-quBzYmYJ1tc3uAegbuIYV` (Classic, `dev-v2-main` `ae697d89`). Admin 21 enabled with 0 active sessions: the owner deactivates it in `/admin/admins`. 0 tagged rows. No ISSUE-388 workspace on the DEV host. **Next (owner):** accept the P2 contact sheets (`p2/EYEBALL-20261211.md`), which exits P2; deactivate admin 21; then launch P3 from `documentation/plans/PLAN-issue388-p3-launch-brief.md`, with the launch review first. Returns: `.phaneslight/returns/issue388-p2-20261211/` (00-14) | — |
| Resume point | — | **P2 EXITED 11 Dec 2026** (owner accepted the contact sheets; admin 21 deactivated by the owner and confirmed). `origin/main` `14a16ab9` plus the exit records PR. DEV serves release `ae697d89dfce-quBzYmYJ1tc3uAegbuIYV` (Classic). No ISSUE-388 workspace on the DEV host; 0 tagged rows. **Next:** P3 from `documentation/plans/PLAN-issue388-p3-launch-brief.md` in a fresh session, launch review first; P3's E8 needs an owner decision on a temporary admin | — |

### 7h. P3 launch review (R7-388-01 to R7-388-22; verdict PASS-WITH-MED) and P3 implementation findings

Review artifact `documentation/plans/PLAN-issue388-site-designs-REVIEW-p3.md` (0 CRIT, 0 HIGH, 16 MED, 4 LOW, 2 INFO);
execution plan with the full dispositions `documentation/plans/PLAN-issue388-p3-execution.md` sections 8 and 9 (returns
persisted in `.phaneslight/returns/issue388-p3-20261211/`). Rulings: P3-I-2, -7, -9 accepted; P3-I-1, -3, -4, -5, -6, -8
accepted with amendment.

| ID | Grade | Disposition | Verification |
|---|---|---|---|
| R7-388-01 | MED | Accepted: `tests/coaches.test.ts` mocks the resolver; focused list widened (plan 8.1); one full DB-free run before records | E2 |
| R7-388-02 | MED | Accepted: invariant test generalised, insertion points pinned (plan 8.1), one-time `git diff 8ef7c1af` with zero deleted lines | E1, `p3/results/` |
| R7-388-03 | MED | Accepted: S1b writes the per-route parity table (plan section 10); null tested before conversion; row-order assertion; route-aware mocks | E6 |
| R7-388-04 | MED | Accepted: P3-I-8 rewritten; Brownlow text through Classic's own formatter per figure, never `StatValue` | E6 |
| R7-388-05 | MED | Accepted: `p3/tools/isr-proof.cjs` knows the ten page ids and both witness routes; body assertion in E7 item 2; after-window repeat on `/seasons/1964` only | E7, E8 |
| R7-388-06 | MED | Accepted: `/coaches/[slug]` fully dynamic; props named; cold coach slug struck; `?opponent=` in E7 item 5 | E7 |
| R7-388-07 | MED | Accepted: compare designs are a bare `ds-page` wrapper around the unchanged Server Component view; E5 exception declared; `h1` wait in captures | E3, E5 |
| R7-388-08 | MED | Accepted: Classic's lineage notices and whole-club-record heading kept in every design; `LineageStrip` additive with a unit check | E4 |
| R7-388-09 | MED | Accepted: CA eras group season rows by `identitySlug`; lineage-wide figures in one `clubRecordName` block | E4 |
| R7-388-10 | MED | Accepted: anchor ids kept; parity and capture checks | E3, E6 |
| R7-388-11 | MED | Accepted: six CA P3 roots carry `data-ds-shell-trail`; one visible trail asserted | E3 |
| R7-388-12 | MED | Accepted: S1a/S1b split, dispatchers and stubs owned by S1, manifest at design landing, E1-early in the steps | E1 |
| R7-388-13 | MED | Accepted: decided at S1, **no stylesheet split in P3** (files ~1,800-1,900 lines); P2-F3 carried as LOW to P4 | E1-early link count and bytes |
| R7-388-14 | MED | Accepted: instances looked up before S1 (`p3/instances.json`); consent-declined captures recorded as a departure from 5.6 item 3 wording; E9 defined (plan 8.4) | E3, E9 |
| R7-388-15 | MED | Accepted: authorisation section quoting the launch decisions (plan 9); one admin 21 sequence across both E8 uses; tag `afldb-issue388-p3` | E8, E10 |
| R7-388-16 | MED | Accepted: criterion state column and amendments (plan 8.5) | `p3/README.md` |
| R7-388-17 | LOW | Footer dash sentence not changed in P3 (admin-editable content; owner's decision) | — |
| R7-388-18 | LOW | Classic's default section order kept, or declared | E3 |
| R7-388-19 | LOW | `RoundLabel` phrase struck | — |
| R7-388-20 | LOW | P2 lessons written into the plan as S2 rules with static checks | E2 |
| R7-388-21, -22 | INFO | Noted | — |
| P3-I (instances) | — | Looked up read-only 10 Dec 22:45Z (`p3/instances.json`, plan section 3). DEV has no in-progress season (fixtures cover it). Lookup F-001 (LOW, not P3): `seasons.match_count`/`club_count` NULL on DEV for 1897-2025, so the season header and `/seasons` columns print no number in Classic and every design alike | — |
| P3-S1 | — | S1a `e8d6a1a7` (ten branches, page diff 0 deleted lines, `p3/results/page-diff-S1.txt`), S1b `577f5276` (parity harness, plan section 10), E1-early PASS on the DEV host (`f8e57221` vs `8ef7c1af`: route tables identical, 44/44 HTML equal, no added link/script/font; `p3/results/e1-early-*`) | E1 |
| P3-S2/S3 | — | FR `beb426a9`, SD `86716d2e`, CA `eed8352e`; manifest and `.ds-fr-fit` CSS test `562e4828`; capture spec `89ba84ff`; kit `f8e57221`. Workers' LOW items accepted: kit `search-log-cleanup --delete 0` allowed (still verifies db, tag, count); kit drops the untagged `/search?q=zzqxv` font-check route; `site-design-capture-p3.ts` 679 lines (test helper over the soft ceiling); CA era blocks keep Classic order within each block, so an interleaved identity's concatenation differs from Classic's single list (declared). CA F-001 (MED, `tests/coaches.test.ts` import chain): transient while designs were half-written; after all three landed the run is green 3 times in a row and FR/CA keep `ClubIdentity` out of the `CoachesIndex` chain; closed | E2 |
| P3-E2 | — | Focused 8 files 791/791; typecheck clean; lint gate 338/43. Full DB-free run at `562e4828`: 92 failed / 12,760 passed, the same environmental set as P2 (`p3/results/e2-full-vitest.txt`) | E2 |
| P3-F1 | MED | S4a E1 (`562e4828` vs `8ef7c1af`): Classic `/seasons/{1964,1911,1999}` HTML has one fewer async chunk script (12 vs 13): webpack folded the `UnmatchedPlayer` client chunk into the season page chunk (same code; page chunk 135 → 7,069 bytes); every other byte equal; 41/44 routes equal; no added script, link or font (`p3/results/s4a-html-season-chunk-diagnosis.txt`). Not on 3.6's declared list, so it went to the owner. **Accepted by the owner 11 Dec 2026** ("accept P3-F1 as declared difference 8"): recorded as 3.6 (8); E1 on the season routes passes with it declared. No code or `next.config.ts` change | E1 |
| P3-S4a | — | Loopback run at `562e4828` (cand `VEHGQ4j1tSDKcpvYx1iht`, fr `_XZepMyGFtUg33y6lIU6E`, sd `JiNuqCdj6fXcg5MVikaI4`, ca `lDuI6BxGXf1SUihiJ2uKf`, base `TjcmQFCcmbXBHc3oSTtl9`): route tables identical; CSS bytes declared only; no design font on Classic; computed style 258/258; sdcheck 4 PASS; body witness 37 routes x 4 builds; SEO 132/0; E3, E5 (frfit 0), E7 items 3-4, E9 PASS; 0 tagged rows. Kit fixes: servers at `AFLDB_POOL_MAX=3` (five 4-worker servers exhausted `afldb_dev` connections: HTTP 500 on cold pages), style compare over the union of capture keys; build at most two at a time (`p3/results/s4a-*`) | E1, E3, E5, E7, E9 |
| P3-F2 | MED | Capture parity (spec defect): the statistic filter was a route-wide column-name set, so the leaders tables' `seasons` span text cells counted as statistics (the club-totals strip has a `seasons` statistic): E4/E6 failed on seven club routes in every design while every not-recorded, zero, order, Brownlow, notice and anchor set was equal. Fixed `7a7cffe1`: keyed on table and column | E4, E6 rerun |
| P3-F3 | MED | Club Archive dropped Classic's per-row "Played as" link (its era blocks name the identity once, plain text), so E4 found no club link on 84 `/clubs/sydney` and 72 `/clubs/western-bulldogs` season rows. Fixed `7a7cffe1` inside the review 3.6 item 5 grouping: the era heading links its identity (`data-ds-era-link`; not on this page's own era, as Classic), and the parity reader applies that link to the era's rows | E4 rerun |
| P3-V1 | MED | Visual review of the run-1 frames (`562e4828`), one reviewer per design (partial coverage each, gaps listed in the returns 13-15). 13 MED raised; dispositions: **fixed** V-SD-02 (SD season award panels clip the player column), V-SD-03 (SD venue record board figure cell), V-CA-01 (CA season cards break mid-word, filler cell), V-CA-02 (CA odd stat-tile filler), V-CA-03 (CA W-L-D tile wraps), V-CA-05 (CA wide tables at 390: season history as cards, pinned row headers); **downgraded to LOW, Classic-identical reuse** V-FR-02 and V-CA-04 (`VenuePlayerLeaders` boards clip REC. GAMES in Classic too), V-FR-03 (coach compare Career values scroll out in Classic too, I-6), V-SD-01 (Classic `ClubCrowdRecords`/`VenuePlayerLeaders` put the note above the heading); **downgraded to LOW, P2-accepted rule** V-FR-01 (FR row-header links plain until hover, `footy-record.css` rule from P2 `39d14944`); **downgraded to LOW, plan 10 absence rules** V-SD-04 (premier names, season summary line, coach spans keep Classic's words; footer R7-388-17); **INFO by design** V-CA-06 (a Brownlow-only table carries no glyph key). LOW items for the owner's eyeball only. No HIGH | E10 |
| P3-V1 fixes | — | SD `1d01df81` (V-SD-02 award lists wrap; V-SD-03 figure keeps the scoring club on its own line), CA `bb43d1f3` (V-CA-01 cards wrap at spaces, no filler; V-CA-02 tiles; V-CA-03 W-L-D one line; V-CA-05 club-hub season history through `SeasonCards`, pinned row headers below 900px) and `36faac46` (the pinned header cell is the one above the row-header column; the bb43d1f3 frames showed POS above the club names). Fixed frames checked from captures (r3) by the orchestrator: SD `season-1999` and `venue-mcg` 1440, CA `seasons-index` and `venue-mcg` 390, `coach-dan-minogue` 834 | E10 |
| P3-S4a final | — | Rerun at `7a7cffe1` (`s4a2-*`): all PASS, E4/E6 pass in FR, SD and CA. Final at `bb43d1f3` (`s4a3-*`; cand `N1UbP5tlwR6EO3ccf_a80`, sd `dFERJ0QtxmKUegUNgXW1t`, ca `gl5fiogU8yO36hVBIFY-v`): E1 41/44 HTML equal plus the three 3.6 (8) season routes, CSS declared only (+1939 gz / +22084 decoded), styles 258/258, E3, E4 (26851 = 26851 cells), E5, E6 (79/79 not recorded, 3161/3161 zero), E7.1-E7.5, E9 PASS; 0 tagged rows | E1, E3-E7, E9 |
| P3-S4b | — | **Skipped by owner ruling 11 Dec 2026** ("skip loopback E8, run it only on DEV"). E8 runs once on the DEV cluster after the deploy and E7; admin 21 is reactivated only then (plan section 9) | E8 |
| P3-S5 | — | Closure at `cead84d8` (return 21): typecheck clean, focused 630/630, lint gate 338/43, 0 deleted lines in the ten pages, no unexplained drift, visual checklist 8/8 PASS from captures. C-001 (LOW: an SD tablet wrap rule also reached P2 tables) and C-002 (LOW: era check deduped across variants) fixed in `28d3a293`; C-004 doc index regenerated | E2, E10 |
| P3-PR | — | PR #62 opened 11 Dec 2026 (head `28d3a293` + records). End-gate code review `documentation/plans/PLAN-issue388-site-designs-REVIEW-p3-code.md`: **PASS**, 0 CRIT/HIGH/MED; R8-388-01..03 LOW (CA era `isSelf` fallback, `.ds-ca-classic-table` position at 900px+, SD `formatNumber(clubCount)`) carried to P4, no work now; R8-388-04..06 INFO | — |
| P3-DEV | — | PR #62 merged `a3dd404c` (head-SHA guard; API and fetch verified; tree = branch head). Verified backup `backup-20261211T063024Z` (`BACKUP-VERIFIED`, ledger 119). `sync-dev.ps1` assess READY, execute exit 0: release `a3dd404cade1-elnTKhl_6ap-6pW7OW-Ba`, Classic, `STATUS PASS`, `SITE DESIGN CHECK PASS`. E7 on the DEV cluster items 1-5 PASS (`p3/results/dev-e7-*`). Loopback workspaces deleted 06:44:52Z-06:45:11Z | E7 |
| P3-E8 | — | Owner: "admin 21 reactivated" (11 Dec). E8 on the DEV cluster through `http://localhost:3100` with Stats Desk, **PASS**: 5.4 item 2 workers 1-4 on `/seasons/1964` and `/clubs/fitzroy`; item 3 witness on the preview answer only (07:02:34Z) and again after the window (08:05:04Z, anonymous `STALE`, no witness); item 4 cold slug `joe-poulter-7380`; item 5 soft navigation after Exit; 5.5 preview 8/8 and sign-out 1/1 (`p3/results/dev-e8-*`) | E8 |
| P3-A21 | — | Census guard 07:01:37Z enabled, 83 / 0 / 0 (total / not revoked / active); reset on the existing id 21 07:01:43Z; 4 sign-ins; 3 sessions revoked 08:05:15Z; census after-revoke 87 / 0 / 0 PASS; secrets and browser state shredded and proven absent. **Still enabled: the owner deactivates it in `/admin/admins`**. **Done 11 Dec 2026:** audit `admin.deactivated` 08:13:53Z by the owner's account, target id 21; read-only census `after-deactivation` PASS 08:14:23Z: disabled, 87 sessions, 0 not revoked, 0 active, audit kept (`p3/results/dev-admin21-census-after-deactivation.json`) | — |
| P3-CLEAN | — | Tagged `afldb-issue388-p3` rows: 0 before; one verified transaction on `afldb_dev` (expected 0, deleted 0), 0 after (08:05:25Z). DEV deploy workspace `/mnt/ssd/afldb-i388-p3-dev-20261211T0629Z` deleted 08:05:56Z (2.4 G); 0 listeners on 3890-3899, no ISSUE-388 workspace left, service unchanged and healthy. Contact sheets and LOW list: `p3/EYEBALL-20261211.md` | E10 |
| Resume point (superseded) | — | **P3 run 2 finished 11 Dec 2026.** `origin/main` `a3dd404c` plus the records PR from `claude/issue-388-p3-records`. DEV serves `a3dd404cade1-elnTKhl_6ap-6pW7OW-Ba` (Classic). E1-E9 PASS. No ISSUE-388 workspace on the DEV host; 0 tagged rows. Admin 21 enabled with 0 sessions and no known credential. **Next (owner):** accept the P3 contact sheets (`p3/EYEBALL-20261211.md`), which exits P3; deactivate admin 21 in `/admin/admins`; then P4, launch review first. Returns `.phaneslight/returns/issue388-p3-20261211/` (00-25) | — |
| Resume point | — | **P3 EXITED 11 Dec 2026** (owner accepted the contact sheets; admin 21 deactivated by the owner and confirmed). `origin/main` `b7d6ee27` plus the exit records PR. DEV serves `a3dd404cade1-elnTKhl_6ap-6pW7OW-Ba` (Classic). No ISSUE-388 workspace on the DEV host; 0 tagged rows. **Next:** P4 per section 4, in a fresh session: execution plan and launch brief to draft, then the launch review first; P4's E8 needs an owner decision on a temporary admin. Code-review LOWs R8-388-01..03 carry to P4 | — |
| Resume point (superseded) | — | **P3 run 1 STOPPED 11 Dec 2026 ~06:46Z for the admin 21 reactivation** (owner ruling: E8 on DEV only). DEV serves `a3dd404cade1-elnTKhl_6ap-6pW7OW-Ba`; deploy workspace `/mnt/ssd/afldb-i388-p3-dev-20261211T0629Z` kept (driver `kit/dev-deploy-host.sh`, 0600 `.env` copy). Next, after the owner reactivates id 21 in `/admin/admins`: driver `census after-reactivation`, `reset`, `isr` (SD, cold slugs rows 2020-2022), `pw-preview`, `pw-signout`, wait 3600 s, `after-window`, `revoke`, `census after-revoke`, `shred`; then `search-count`/`search-delete 0`, delete the deploy workspace, records PR (README, SHA256SUMS, EYEBALL, issues.md, IssuesIndex.md, CHANGELOG.md), then stop for the owner's contact-sheet acceptance and admin 21 deactivation. Returns `.phaneslight/returns/issue388-p3-20261211/` (00-24) | — |

### 7i. P4 launch review (R9-388-01 to R9-388-16; verdict PASS-WITH-MED) and P4 implementation findings

Review artifact `documentation/plans/PLAN-issue388-site-designs-REVIEW-p4.md` (0 CRIT, 0 HIGH, 8 MED, 6 LOW, 2 INFO);
execution plan with the full dispositions `documentation/plans/PLAN-issue388-p4-execution.md` sections 13 and 15 (returns
persisted in `.phaneslight/returns/issue388-p4-20261211/`). Rulings: P4-I-4, -5, -7, -8, -10, -13 accepted; P4-I-1, -2, -3,
-6, -11, -12, -14 accepted with amendment; P4-I-9 `StatValue`; P4-I-15 kept; P4-I-16 answered by the owner.

| ID | Grade | Disposition | Verification |
|---|---|---|---|
| R9-388-01 | MED | Accepted: games is a `stat` column on both Brownlow routes; struck from P4-I-1 (b); null and 0 fixture rows (plan 15.1) | E5, E6 |
| R9-388-02 | MED | Accepted: every vote figure named with its Classic formatter as a `brownlow` column, incl. `/records/most-brownlow-votes`; medals `0` as `—` with no not-recorded hook (artefact 3.1) | E5 |
| R9-388-03 | MED | Accepted: award winners' votes are `text` (Classic `?? —`), under `showVotes` passed as a prop | E6 |
| R9-388-04 | MED | Accepted: per-route anchor id lists in the fixtures (`/brownlow` six ids); capture spec submits a filter per filterable route and asserts the target in view and the carried values | E3, E6 |
| R9-388-05 | MED | Accepted: E1-early claim corrected; E1-mid added (Classic candidate rebuilt once the first design lands its bodies; any chunk difference to the owner) | E1 |
| R9-388-06 | MED | Accepted: filtered-with-rows and single-match board instances in the fixtures and E7 item 5 (no `ItemList`, robots equal to Classic) | E7 |
| R9-388-07 | MED | Accepted: plan section 13 quotes the owner's launch decisions; S4b skipped; S6 order with the closure re-check after the end-gate review | E8, E10 |
| R9-388-08 | MED | Accepted: E4 per row (list and both highlight tiles), no `AFLDB Round` on the other surfaces, cross-route check with a declared no-instance fallback | E4 |
| R9-388-09 | LOW | Invariant lists used by S1a (plan 15.3) | E1 |
| R9-388-10 | LOW | Row corrected: only `SortableTable`, `UnmatchedPlayer`, `ReorderableSections` are client components | — |
| R9-388-11 | LOW | P4-I-12: R8-388-02 and -03 folded in at S1a; R8-388-01 stays a LOW with no work; recaptures SD `/seasons/1911` and one CA coach frame | E3 |
| R9-388-12 | LOW | `tests/integration/brownlow-pending-projection.test.ts` gains the resolver mock, not run in P4; next authorised `_test` run: `npx vitest run tests/integration/brownlow-pending-projection.test.ts` | — |
| R9-388-13 | LOW | P4-I-15 kept as a control (SD P2 profile at 834 and 1440 against the accepted P2 frame) | E3 |
| R9-388-14 | LOW | `/brownlow/2003` as the ISR witness; records presentations keep DB-reading modules out of their import chain | E2, E8 |
| R9-388-15, -16 | INFO | Noted | — |
| P4-O-01 | MED | Orchestrator ruling at S1b: `/records/father-son` games cells are Classic text (NULL = unlinked side, not "not recorded"); parity spec and fixture corrected before S2 (plan 15.3a) | E6 |
| P4-S1 | — | S1a `13bae5b5` (fourteen branches, page diff 0 deleted lines, `p4/results/page-diff-S1.txt`), kit `908173f1`, S1b `3b7d0173` (parity table `documentation/plans/PLAN-issue388-p4-parity.md`, 42 design cases todo). Instances looked up read-only 11 Dec (`p4/instances.json`): DEV has no pending Brownlow year, no NULL games/rank, no short Rising Star `shownStats`, no NULL nomination round, no unlinked first-kick-goal row, and no player-season in `not_collected`, `pending` or complete-with-NULL ("no live instance; unit case only"); `No medal` live on `/players/dick-reynolds-3786`; 18 first-kick-goal asides (cross-route `patrick-voss-10252`) | E5 |
| P4-E1-early | — | **PASS** on the DEV host (`908173f1` vs `033347cb`, builds `uEr32DLYbE-cPu7FGT2_U` / `xrtYF7Kmz7BmQZDYJd_Yn`): route tables identical; normalised HTML 89/89 equal on the second run; no added script, chunk, link or font; overflow 0; tagged rows 0 (`p4/results/e1-early-*`). Worker F-001 (graded MED by the brief's rule, **ruled INFO by the orchestrator**): on the first cold request `/coaches/josh-carr-243` (fully dynamic, P3 route, code unchanged) the **base** streamed its two Suspense fallbacks while the candidate resolved them in the first flush; same content, flush timing only; equal on the warm run and repeated at S4a. F-003 (+18 decoded CSS bytes, the inert design-scoped R8-388-02 rule): declared difference 3.6 (1). F-002 (LOW, kit): `css-bytes.cjs` raw script counts include flight pushes; E1-mid reads script and chunk counts from `html-compare` (normalised). Cand workspace deleted 09:26:21Z (3.7G); base and kit kept for S4a | E1 |
| P4-S4b | — | **Skipped by owner ruling 11 Dec 2026** ("DEV-only E8"): E8 runs once, on the DEV cluster after the deploy and E7; the run stops for the admin 21 reactivation only then | E8 |
| P4-I-11 | — | Decided at S1 by the orchestrator: **no stylesheet split in P4** (files 2,075-2,140 lines; projection about 2,500-2,700, below ~4,000) | E1 |
| P4-S2 | — | Bodies landed: Stats Desk `bf651aa8`, Club Archive `87887808`, Footy Record `1c80cd57` (manifest lists all three designs on the fourteen routes). Focused suite 9 files 1138/1138, typecheck clean, lint 338/43 (baseline) | E2, E6 |
| P4-E1-mid-F-001 | MED, **accepted by owner** | **F-001 accepted by owner 11 Dec 2026 ("accept P4-F-001, reword declared difference 8 as recommended"); (8) reworded (rev 28); E1 judged under the reworded (8); S4a re-measures at the final head and anything beyond this chunk goes to the owner.** E1-mid on the DEV host (cand `bf651aa8` BUILD_ID `DV4mvPYdDN4b37eJIjh8X` vs base `033347cb`): 86/89 Classic instances equal; route tables identical; links, fonts clean; CSS +9,296 decoded (3.6 (1)). **`/seasons/1911`, `/1964`, `/1999` carry one more async chunk script than base** (scripts 13/12, chunks 10/9) on every run: the candidate loads a separate 7,007-byte shared chunk (`9007-*.js`) and a 135-byte season page chunk, where base loads a 7,069-byte page chunk. These are the **pre-P3 sizes reversed by P3-F1** (`p3/results/s4a-html-season-chunk-diagnosis.txt`: base 2665 chunk 7,007 bytes, page 135 bytes): the P4 design bodies add client-component importers (`UnmatchedPlayer` and others) and webpack splits the chunk back out. Same code, no rendered difference; but outside 3.6 (8) as worded ("one fewer chunk in base and candidate alike"), so per E10 it goes to the owner (`p4/results/e1mid-analysis.txt`). Orchestrator recommendation: amend (8) to "the `/seasons/[year]` `UnmatchedPlayer` chunk may be folded into the page chunk or split out (one async chunk script more or fewer, same 7,007 bytes of code)". S4a continues and re-measures at the final head | E1, E10 |
| P4-S4a-1 | — | First S4a run at `34a3a72b` (cand `pVEAoWCjHu3pLzs3HwKhQ`): routes, styles 486/486, fonts, sdcheck x4, overflow x4, frfit 1440, pw-classic PASS (kit fix: the P1a/P1b Classic routes test skips the five route-level 404s, which answer with the framework error shell on base too); F-001 reproduced on the three seasons only. Design captures failed systemically at 1440 and were **stopped by the orchestrator at 11:46:53Z** on the owner's 22:40 instruction: root cause four capture-spec defects (stored-theme check on route-level 404s; header site search taken as the `/brownlow` winners form; a link-card row read no link; after-the-siren has no round cells) and one Club Archive defect (`/brownlow` had no section trail), fixed in `89d5074a` (CA `/brownlow*` filed under Awards in `club-archive/nav.ts`, unit test). S4a-F-003: 4 tagged search rows, attributed to the spec's header-search submits (`/search?q=an` with the run tag); they fall to the S6 tagged-row cleanup. S4a-F-004 (LOW): body/seo HTTP readers see the 404 error shell on every build (harness). Evidence `p4/results/s4a-*` | E1, E3-E7 |
| P4-E1-final | — | **E1 PASS at the final head `89d5074a`** (cand `HMds3T0K7GjruABcuU_oJ`, ca `Aunc--WDMWg0H9oXFNs9y`) under the reworded (8): route tables identical; HTML 86/89 equal on run 1, the three seasons differing only by the split (cand-only `5819-*.js` 7,007 bytes plus a 135-byte page chunk); run 2 adds the known coach streaming flake (`/coaches/dan-minogue-20?opponent=...`, base 13 scripts vs cand 9; INFO, as E1-early F-001); CSS declared growth (+23,313 decoded); fonts clean | E1 |
| P4-PR | — | PR #65 opened 11 Dec 2026 (head `ed782fb6`); end-gate review dispatched | — |
| R10-388-01 | HIGH, fixed | End-gate review of PR #65 (`documentation/plans/PLAN-issue388-site-designs-REVIEW-p4-code.md`, BLOCKED on this one item): the Club Archive P4 scale rule reused the shell header class `ds-ca-bar` with an identical selector, so it restyled the header bar on every Club Archive route (`display: block; height: 5px`); this is also S4a-F-006, the wordmark overlapping the nav at 1440. No capture check measures shell geometry, so the CA pw-live passed with it. Decision matrix: the reviewer's plan was executed, not deferred. Fix `c8db9268`: renamed `ds-ca-scale`/`ds-ca-scale-fill` (`p4-parts.tsx`, `club-archive.css`), plus a static test requiring every P4 selector in each design stylesheet to be page-scoped or to use a P4-only class (fails on the old stylesheet with exactly that selector, passes after; `tests/site-design.test.ts` 254/254). CA and Classic rebuilt at `c8db9268` for the final evidence | E3, E10 |
| R10-388-02..06 | LOW/INFO | R10-388-02: the theme skip on route-level 404s rests on the framework error shell (S4a evidence: base the same); whether "stored theme not applied on a `notFound()` page" is a Classic defect worth its own issue is left to the owner (pre-existing, outside P4). R10-388-03: `/brownlow*` 404 trail reads Home > Awards (at most one trail, checked). R10-388-04..06 INFO. No work. **Owner ruling (owner, 12 Dec 2026: "accept all three rulings"): R10-388-02 / V-FR-01 accepted as is; no issue of its own** | — |
| P4-VR | — | Visual review of the S4a-final frames by workers (returns 32-34; review tiles `reports/ui-evidence/2026-12-11-issue388-p4-review/`). **Footy Record**: V-FR-02 (winners pinned columns overlap), V-FR-03 (row-header links not accent-coloured), V-FR-04 (390 pinned name column unbounded), MED, fixed in `2072ee72`; V-FR-01 (route-level 404s render light under a stored dark theme) is the framework error shell, Classic the same (R10-388-02), not a P4 defect. **Stats Desk**: V-SD-01 (family members run on one line) MED, fixed in `2072ee72`; V-SD2-01 (Hall of Fame career cell held one line, squeezing Name and Club, past the viewport at 390) MED, fixed in `cda41045`; V-SD-02 (no pinned column at 390) **ruled LOW by the orchestrator**: the SPEC pins only the profile season table and the P2/P3 Stats Desk tables do not pin either (design-consistent; flagged to the owner; **accepted by the owner (owner, 12 Dec 2026: "accept all three rulings"), no pin**); V-SD2-02 (`/seasons/1911` subline "— matches · clubs") **ruled INFO**: `SeasonYear.tsx:57` prints Classic's own `clubCount`, and Classic `src/app/seasons/[year]/page.tsx:817` renders the same text (R8-388-03 parity; the NULL season counts are a data question outside P4). Nine LOW and four INFO create no work. **Club Archive** (frames at `c8db9268`, return 36): S4a-F-006 header overlap **refuted on every frame viewed** (the R10-388-01 fix holds); V-CA-01 MED: the Rising Star round-by-round nominations table (eight statistic columns D K HB M T G B HO) ran past its region at 1440, so the last chip was cut and the B and HO columns sat behind the scroll edge (the reviewer saw only the cut chip; the orchestrator found the hidden columns on the recapture). Fixed in `7ebcacf2` plus `1f053d07`: from 900px up the player cell of that table wraps and its statistic cells and chips take a tighter inline padding; a loopback probe with the rule injected measured scrollWidth = clientWidth = 1114 at 1440 and 1280 for 2013 and 2026. From 900 to 1023px and at 834 the region still scrolls (at 834 with the row header pinned, V-CA-05 (b)); ruled LOW, design-consistent. V-CA-02..06 LOW (a P3 profile draft-table header clip, the 390 breadcrumb orphan separator, the FKG season/round spacing, the Brownlow rank gap, and the shared footer "—" wording against the CA "not rec." glyph, which is left to the owner) and V-CA-07..09 INFO create no work | E3, E4 |
| P4-E1-c8db9268 | — | E1 at `c8db9268` (cand `mBC6qpyBMtvlD6wISB5fL`): route tables identical; HTML 85/89 equal on both runs: the three seasons by the declared (8) split, and `/coaches/josh-carr-243` (base streamed its metadata and two Suspense fallbacks, the candidate resolved them in the first flush; content identical once streaming markers are set aside; INFO, the E1-early F-001 class). CSS +23,319 decoded (+6 bytes over `89d5074a` for the longer `ds-ca-scale` class names; 3.6 (1)); fonts clean; overflow 0 (CA and cand); tagged rows 4 (unchanged). Re-measured at the final head before the merge | E1 |
| P4-FINAL | — | **Final head `1f053d07`: E1 PASS under the reworded (8), and E3-E7 and E9 PASS.** Builds: cand `0I8FfQt-MjB-4YXtaITtR` and ca `pj67HBnZ5CdFZMoTxfLxU` at `1f053d07`; fr `Dw26IDlm0KUCmAsQMwDS3` at `2072ee72` and sd `o4cU4Ez4EQ5qoTDRQPz8d` at `cda41045`, whose design code is unchanged to the head. Route tables: all 4 IDENTICAL to base. HTML: run 2 86/89 equal, the three seasons by the (8) split only (cand-only `4415-*.js` 7,007 bytes plus a 135-byte page chunk; base page chunk 7,069); run 1 adds the `/coaches/josh-carr-243` streaming flake (base 13 scripts / cand 9 here; cand 13 / base 9 at `7ebcacf2`, so the direction flips; content identical). CSS: +25,075 decoded / +1,693 transferred (3.6 (1)). Fonts: 0 violations. Overflow: 0 on cand, fr, sd and ca (138 loads each). frfit 1440: 0 failures. Captures: fr 24/2/8/6, sd 22/2/7/6 (as at S4a-final), ca 24/2/8/6, all rc 0. Body/seo: 15 differ, each the five route-level 404s x 3 designs (the error shell harness limit S4a-F-004). site-design-check: PASS on fr, sd, ca and cand, 4 workers each; the first fr attempt ran against 2-worker servers and failed on worker coverage, so the fr cold slug's first render is in that attempt, design footy-record. Tagged rows: 4 (unchanged). Evidence: `p4/results/final-*`; frames under `reports/ui-evidence/2026-12-11-issue388-p4/{live,banner,profile,404}/<design>` (gitignored); contact sheets regenerated from the final frames | E1, E3-E7, E9 |
| P4-E1-LAYOUT | LOW, owner visibility | Found by the orchestrator at the final E1 (chunk byte check, not a harness gate): the shared `app/layout-*.js` chunk, which every route loads (Classic included), is 34,663 bytes on every candidate from `89d5074a` against 34,532 on base and on `34a3a72b`. The +131 bytes are the Club Archive `FILED_UNDER`/`filedPath` code added to `club-archive/nav.ts` in `89d5074a` (the `/brownlow` section trail): the design shells are client components in the layout graph and ship inert in that chunk on every route by the P1 architecture, as the design CSS does under 3.6 (1). The minifier renumbers three concatenated modules as a result, and the `app/error-*.js` chunk takes a renumbered entry module id (+2 bytes, same code). Same chunk set and script count; no DOM, HTML or rendering difference (normalised HTML equal), so it is not a 3.6 DOM difference and not a repartition, but it is a Classic JS byte change, so it is reported to the owner rather than silently passed. **Accepted as declared by the owner (owner, 12 Dec 2026: "accept all three rulings"); no change** | E1, E10 |
| P4-F-CONN | MED | 11 Dec ~12:35Z: with five loopback servers, two design builds and the E1 readers running together, the Stats Desk build at `2072ee72` failed prerendering on `afldb_dev` with `53300 remaining connection slots are reserved for roles with the SUPERUSER attribute`. The shared `afldb_dev` slots were exhausted by the P4 harness load; the live DEV service may have seen refused connections in that window (not probed: 8090 is outside the authorised reads). Handled by the orchestrator: the stale FR/SD servers stopped at once, the failed workspace deleted, and builds serialised (one at a time) for the rest of the run. Kit lesson: count server workers plus build workers against the slot budget | E10 |
| P4-DEV | — | PR #65 was merged on 12 Dec 2026 as `03411d33` (merge commit; head-SHA guard `0811c9f5`; verified through the API and a fetch; tree equal to the branch head). Merge readiness was READY. For that run `.codex/` was moved aside to `D:\tmp` with SHA256SUMS and then restored with 5/5 OK, and local `main` was fast-forwarded to `033347cb`. The verified backup is `/mnt/ssd/afldb-i388-p4-dev-20261212T0010Z/backup-20261211T140810Z`: `BACKUP-VERIFIED`, ledger 119, SHA256SUMS 3/3. `sync-dev.ps1` assess was READY, and execute exited 0: release `03411d33b4bc-_Ct0as38o_o8Zd9T1tvXJ`, `STATUS PASS`, `SITE DESIGN CHECK PASS classic` on 4 workers, migrations 119/119, `dev-v2-main` `a3dd404c` → `03411d33`. The release tool repeats the known needrestart-hold warning (ISSUE-392 L2). **E7 on the DEV cluster PASS:** (1) the live checkout and release.json name `03411d33`, and BUILD_ID `_Ct0as38o_o8Zd9T1tvXJ` is on workers 1-4; the release build.log route table (171 lines) is IDENTICAL to the loopback base and the final cand. (2) Separate site-design-check PASS classic with the spare slug `leo-ryan-8605`. Body witness: 80 routes, 0 failing. (4, 5) seo-compare DEV against the final Classic candidate (single process on 3891, `AFLDB_POOL_MAX=3`, stopped afterwards): 84/89 EQUAL. The 5 others are the route-level 404s, where every field is equal and only the error-shell h1 count flags them (S4a-F-004). Tagged rows: 4. Listeners: only 3100; 0 browser processes. All loopback servers were stopped before the deploy. Evidence: `p4/results/dev-*` | E7 |
| P4-E8 | — | **E8 PASS on the DEV cluster** (release `03411d33b4bc-_Ct0as38o_o8Zd9T1tvXJ`, through `http://localhost:3100`, Stats Desk; S4b skipped by owner ruling). First census guard (resumed run, return 41) at 11 Dec 18:52:11Z read id 21 **disabled** (the P3 deactivation): run stopped before reset, nothing written (`p4/results/dev-e8-census-after-reactivation.raw`). Owner, 12 Dec: "reactivated admin 21 on DEV". Second guard 18:58:09Z enabled, 87 / 0 / 0, PASS; reset on the existing id 21 rc 0. 5.4 item 2: `/seasons/1964` and `/clubs/fitzroy` on workers 1-4. Item 3 (18:59:04-05Z, worker 4): preview answers carry the SD witness and the page-body witness (`season-year`, `club-hub`, `brownlow-year`), anonymous answers on the same worker none, no witness on disk. Item 4: cold slug `rod-vernon-11192` (no entry before; preview wrote none; anonymous MISS wrote one, no witness). Item 3 after the window (20:02:34Z, 3,810 s later, worker 1): `/seasons/1964` and `/brownlow/2003` anonymous `STALE`, no witness; `/clubs/fitzroy` declared not repeated, on-disk entry clean. 5.5: preview 8/8, sign-out 1/1. Admin 21: 4 sign-ins, 3 sessions revoked, census 91 / 0 / 0 after-revoke PASS, secrets shredded and proven absent. **Not deactivated** (owner). No new Classic difference. Evidence `p4/results/dev-e8-*`, README "E8 on DEV" and "Admin 21" | E8 |
| P4-S6 | — | Tagged rows: 4 at 20:02:50Z (S4a-F-003), one verified transaction on `afldb_dev` (database name and expected count 4 asserted) deleted 4, recount 0. Every P4 DEV-host workspace deleted 20:03:57-20:05:15Z: 30 loopback workspaces, the deploy workspace and the kit; text evidence archived first to `D:\tmp\afldb-i388-p4-host-evidence-20261212\` (SHA-256 `5f8abade…b2de`); service unchanged and healthy. Records: `p4/README.md`, `p4/EYEBALL-20261212.md` (six contact sheets, LOW list, owner rulings), `p4/SHA256SUMS`; records PR from `claude/issue-388-p4-records`, not merged | E10 |
| Resume point (superseded) | — | **P4 STOPPED 12 Dec 2026 ~01:21 AEDT for the admin 21 reactivation (owner ruling: E8 on DEV only).** DEV serves `03411d33b4bc-_Ct0as38o_o8Zd9T1tvXJ` (Classic). The deploy workspace `/mnt/ssd/afldb-i388-p4-dev-20261212T0010Z` is kept (driver `kit/dev-deploy-host.sh`, 0600 `.env` copy). Every loopback workspace and the kit are kept until cleanup, with all servers stopped. **Next, after the owner reactivates id 21 in `/admin/admins`:** run driver `census after-reactivation`, `reset`, `isr` (SD; default DEV-cluster cold slugs `rod-vernon-11192`, `chris-yarran-2814`, `kevin-mcmahon-8258`), `pw-preview`, `pw-signout`; wait 3,600 s, then `after-window`, `revoke`, `census after-revoke`, `shred`. Then `search-count` and `search-delete <n>` (expect 4, attributed to S4a-F-003). Delete every P4 DEV-host workspace and the kit. Open the records PR (README, SHA256SUMS, EYEBALL with contact sheets, issues.md, IssuesIndex.md, CHANGELOG.md), then stop for the owner's contact-sheet acceptance and the admin 21 deactivation. Records branch `claude/issue-388-p4-records`. Returns are in `.phaneslight/returns/issue388-p4-20261211/` (00-40) | — |
| P4-A21 | — | Owner: "admin 21 deactivated; contact sheets accepted, exit P4" (12 Dec 2026). A first read-only census `after-deactivation` at 20:20:31Z (11 Dec UTC) still read id 21 enabled (no deactivation audit row yet) and held the exit; the owner deactivated it in `/admin/admins` again. **Done:** audit row 1497 `admin.deactivated` 20:20:45.075Z, actor user 4 (the owner's account), target id 21, 0 sessions revoked (the reactivation was row 1481, 18:57:16Z, same actor); read-only census `after-deactivation` PASS 20:21:11Z: disabled, 91 sessions, 0 not revoked, 0 active, audit kept (`p4/results/dev-admin21-census-{before,after}-deactivation.json`, `p4/results/dev-admin21-audit-lifecycle.json`) | E10 |
| Resume point (superseded) | — | **P4 merged, on DEV, E8 PASS; not exited (12 Dec 2026).** `origin/main` `03411d33` plus the records PR from `claude/issue-388-p4-records` (not merged). DEV serves `03411d33b4bc-_Ct0as38o_o8Zd9T1tvXJ` (Classic). E1-E9 PASS (E8 on the DEV cluster only). No ISSUE-388 workspace on the DEV host; 0 tagged rows. Admin 21 enabled with 0 sessions and no known credential. **Next (owner):** accept the P4 contact sheets (`p4/EYEBALL-20261212.md`), which exits P4; deactivate admin 21 in `/admin/admins`; rule on P4-E1-LAYOUT (+131 B shared layout chunk), V-SD-02 (no pinned column at 390) and V-FR-01 / R10-388-02 (stored theme on `notFound()` pages, Classic included); merge the records PR. Returns `.phaneslight/returns/issue388-p4-20261211/` (00-41) | — |
| Resume point (superseded) | — | **P4 EXITED 12 Dec 2026** (owner accepted the contact sheets; admin 21 deactivated by the owner and confirmed). `origin/main` `03411d33` plus the records PR #66 from `claude/issue-388-p4-records` (records and exit, not merged). DEV serves `03411d33b4bc-_Ct0as38o_o8Zd9T1tvXJ` (Classic). No ISSUE-388 workspace on the DEV host; 0 tagged rows; admin 21 disabled. Rulings P4-E1-LAYOUT, V-SD-02 and V-FR-01 / R10-388-02 accepted by the owner (owner, 12 Dec 2026: "accept all three rulings"). **Open (owner):** merge PR #66. **Next:** P5 per section 4, in a fresh session: execution plan and launch brief to draft, then the launch review first; P5's E8 needs an owner decision on a temporary admin | — |
| Resume point | — | **P5 DRAFTED 12 Dec 2026 (rev 32); not launched.** PR #66 merged: `origin/main` `0c75e90b`. Branch `claude/issue-388-p5` from `0c75e90b` carries the drafts `documentation/plans/PLAN-issue388-p5-execution.md` (P5-I-1..18, S0-S6, E1-E10) and `documentation/plans/PLAN-issue388-p5-launch-brief.md`. DEV serves `03411d33b4bc-_Ct0as38o_o8Zd9T1tvXJ` (Classic); admin 21 disabled; no ISSUE-388 workspace on the DEV host. **Next (owner):** the three launch decisions in the brief: (1) command authorisation "approve as listed" (plan section 13); (2) admin 21 for E8: loopback and DEV, DEV-only, or no E8 (also decides where `/grid-solver` design bodies are captured); (3) the end gate. **Then**, in a fresh session: `doc-index`, preflight, and the `afldb-reviewer` launch review of the P5-I list before any P5 change (dispositions in a new 7j). **Superseded by 7j.** | — |

### 7j. P5 launch review (R11-388-01 to R11-388-20; verdict PASS-WITH-MED) and P5 implementation findings

Review artifact `documentation/plans/PLAN-issue388-site-designs-REVIEW-p5.md` (0 CRIT, 0 HIGH, 11 MED, 6 LOW, 3 INFO);
execution plan dispositions `documentation/plans/PLAN-issue388-p5-execution.md` section 13 and section 15, split out to
`documentation/plans/PLAN-issue388-p5-amendments.md` (subsections 15.1-15.11; "plan 15.x" below refers there) (returns
`.phaneslight/returns/issue388-p5-20261212/`). Rulings: P5-I-6, -7, -8, -14, -17 accepted; P5-I-1, -2, -3, -5, -9, -10,
-12, -13, -16 accepted with amendment; P5-I-4 option (b); P5-I-11 struck (rate-limited state parity and unit only);
P5-I-15 no split; P5-I-18 answered by the owner (option (a)). The owner's verbatim launch decisions are in plan section 13.

| ID | Grade | Disposition | Verification |
|---|---|---|---|
| R11-388-01 | MED | Accepted: plan sections 9, 10.1, 13 and the brief corrected; one head-SHA-guarded API merge call per PR; any second attempt (a 5xx retry included) is the fallback, not authorised: stop and ask | E10 |
| R11-388-02 | MED | Accepted: reset wrapper refuses unless role exactly `super_admin`, `must_change_password` false, enabled, 0 active, id 21; asserts role, enabled state and `auth_users` count unchanged after; shred covers every workspace (plan 15.9) | E8 |
| R11-388-03 | MED | Accepted: one pacer per port across kit processes; every reader asserts the frame state (review 3.4 table); a wrong state is FAIL (plan 15.5) | E1, E3 |
| R11-388-04 | MED | Accepted: ledger reconciled to equality, census `IS DISTINCT FROM`, no `-p4` literal in `p5/tools`; logging instance lookups only through the S3 kit (plan 15.6) | E10 |
| R11-388-05 | MED | Accepted: health-beacon sink in every kit browser tool; windowed `app_health_events` count after each pass (plan 15.6) | E10 |
| R11-388-06 | MED | Accepted: cleanup checks the `parent_search_id` self-reference, reviews, feedback and health references under migration 081's locks; `--check` after every pass (plan 15.6) | E10 |
| R11-388-07 | MED | Accepted: binding run-tag check reads each worker's process environment, count only; first reading 12 Dec: **0 on all 5 processes, `.env` 0, unit 0 (A-3 does not hold)**; re-read after the deploy restart governs (plan 15.1, 15.6) | E7, E8 |
| R11-388-08 | MED | Accepted: worst-case slot budget 30 (97 usable - DEV 52 - margin 15); `AFLDB_BUILD_WORKERS=4` on every build; allowed combinations in plan 15.7 | E10 |
| R11-388-09 | MED | Accepted: branch-after-last-data-call tokens per page, resolver after `requireAudience(`, no design module imports `@/db/`, the limiter, `next/headers` or `@/lib/auth/` (plan 15.4) | E1, E4 |
| R11-388-10 | MED | Accepted: the `clientRef` UUID replaced in every occurrence; base-against-base self-compare first (plan 15.8) | E1, E4 |
| R11-388-11 | MED | Accepted: inline Classic custom properties listed in the parity table; one declared open-list frame per design for `SearchBox` and `PlayerPicker` (plan 15.5) | E3 |
| R11-388-12..17 | LOW | Accepted as amendments (P5-I-11 struck; E5 "no instance" declarations; redirect-only manifest list; legacy and `refineHref` frames; prerender-manifest witness and reserved cold id; volume reductions and a per-pass ceiling) | E3, E5, E8 |
| R11-388-18..20 | INFO | Noted; no work (R11-388-18: Classic prints `0` Brownlow votes for pre-award players, pre-existing, outside P5) | — |
| P5-O-01 | MED | Orchestrator, from the read-only A-2 check: the stored `grid_solver.audience` on DEV is `'public'` (updated 10 Dec 2026), not the default. E5 restated: anonymous 200 equal to base on every build, design nav shows the entry; non-public gate paths declared "no instance" (unchanged `audience.ts`, branch position, `tests/auth.test.ts`); `/grid-solver` design bodies captured anonymously; the setting is never changed (plan 15.3). No owner decision needed (re-review upheld). Re-review R11-388-21/-22: the legacy `refineHref` link is anonymous under `'public'` (S4b refine frame struck); `'public'` observed on the base build first; a DB-free mocked page-level gate case (non-public audiences reject before the branch, for Classic and each design) and a zero-deleted-lines guard on the eight pages carry the gate proof (plan 15.11) | E5 |
| S0 re-review | — | **PASS-WITH-MED** (review section 6): 0 CRIT, 0 HIGH, 4 MED R11-388-21..24 folded into plan 15.11 (anonymous refine link and observed audience; mocked gate case; cluster request-layer enforcement of non-logging `/search` with a total-row census; sliding pacer); LOW R11-388-25..27 taken; R11-388-28 INFO. A-3 not holding is not a material scope change (5.6 is a loopback proof; 5.4 needs no logging search) | E4, E5, E7, E10 |
| S1a / instances / S3a kit / S1b / S3b | — | Done 12 Dec on `claude/issue-388-p5` (local): S1a 47a2da80 (8 page branches, 0 Classic lines deleted, `/advanced-search` untouched and SHA-pinned; 14-file vitest 1352 passed; typecheck clean; lint:gate 338/43); kit 6f4551e9 (`kit-selfcheck` PASS); S1b b37b413d (binding parity table `PLAN-issue388-p5-parity.md`; 1321 passed, 24 todo); S3b f799ce20 (31 tests per design). S1a F-001 (type-only `@/db` imports in `types-p5.ts`) accepted; S1a F-002 (sortHrefs equal Classic) carried into S1b | E1, E3, E4 |
| E1-early (host) | — | **Classic equal** (cfa62767): base 0c75e90b `7au7cmldm-6Oh1ITwAbNn` vs cand 6f4551e9 `QbYnsJJqJDaHd39VaV9Nq`; route tables IDENTICAL; normalised HTML 177/177 equal, 0 added scripts or chunks, 29 `/search` states ok, 8 redirects equal; css-bytes 0 added; AFLW canary 0 rows; clientRef self-compare 27/27; anonymous `/grid-solver` 200 (15.3 stands); untagged-in-window 0; health 0 new; 118 tagged rows (ledger) | E1, E5 |
| E1-early F-001 (MED) | MED | layout/error chunk byte gate fails on 38 routes; bodies equal once numeric module ids and server-action ids are masked (all 138 action ids differ between ANY two builds; P4 measured the same source at 34,663 B, today 34,661 B). **Ruling (orchestrator):** the gate compares masked module bodies (ids and action ids masked); sizes are recorded INFO as build identity; E1-mid adds a same-source control (second base build) that must show the same masked equality and byte difference. Not a Classic change; reported to the owner for visibility at the S4b stop | E1 |
| E1-early F-002 (MED) | MED | ledger counted `_rsc` prefetches as logging (124 = 118 + 6 prefetch; DB 118). **Ruling:** `_rsc` prefetch is its own ledger kind, never logging; reconciliation is DB = non-prefetch logging lines, exact; the cluster abort list still aborts `_rsc` `/search` requests | E5, E7 |
| E1-early F-003 (MED) | MED | `classic-font-check` networkidle never settles on `/search?q=` (base the same; a pending `_rsc` prefetch). **Ruling:** `waitUntil: 'load'` then `document.fonts.ready` for `/search?q=` routes; font-check and overflow cand re-run on the kept builds | E1, E3 |
| E1-early F-004..F-008 | LOW/INFO | F-004 accepted (Classic has no Grid Solver nav entry; observed at S4a on design builds); F-005 (`--self`/`--rerun-from` share a directory) and F-006 (`p5-nl.json` path) fixed in the kit; F-007 expected before S4a; F-008 2 diagnostic tagged rows, ledgered, deleted with the tag at cleanup | — |
| Owner: admin 21 reactivated early | — | 12 Dec 2026, owner (relayed by the main session): "i've renabled admin 21 now as i'm busy for the day and maybe be free when you need it". S4b and DEV E8 therefore skip the reactivation stop and start with the read-only census guard (enabled, `super_admin`, `must_change_password` false, 0 active sessions); a failed guard stops with nothing written. Role, permissions and audience unchanged; the owner deactivates at the end (plan section 13). Census results: rows S4b and E8 below | E8 |
| S2 Footy Record / Stats Desk | — | Landed 12 Dec (e150ce2b): eight routes each, parity cases active and green, acceptance 1542 passed, typecheck clean, lint 338/43; manifest lists both on the eight routes (cde88d90). LOW: the null-crowd scoreboard tile keeps Classic's dash (the parity strip text is Classic's); SD adds a visually hidden "not recorded". The FR worker attempted one `git status`; the permission layer refused it and nothing executed. All visuals UNVERIFIED until S4a | E3, E6 |
| S2 Club Archive | — | Landed 12 Dec (8744b9ff): eight routes, parity cases active; with all three designs the acceptance list is 10 files, 1597 passed; typecheck clean; lint 338/43; `src/search/` guard empty; manifest lists all three designs on the eight routes. LOW F-CA-001 as FR/SD (null-crowd tile keeps Classic's dash plus a "not recorded" note) | E3, E4, E6 |
| E1-early completed (kit fixes) | — | ac6ff99b: kit fixes F-001/F-002/F-003/F-005/F-006 with self-tests; ledger 118 = DB 118 (6 `rsc-prefetch` apart); masked gate EQUAL on `app/layout` and `app/error`; html 40/40 EQUAL (non-logging); classic-font-check 0 violations on both builds; overflow cand 0 of 183; whole window tagged 206 = ledger 206, untagged 0, health 0, references 0. E1-early cand workspace deleted 23:18:46Z (3.9G) | E1, E5 |
| Admin 21 early census (informational) | — | 2026-12-11T23:22Z (UTC), read-only `admin21-census.cjs` on `afldb_dev`: id 21 `super_admin`, `disabled: false`, `disabledAt` null, `must_change_password` false, throwaway true, `auth_users` 5, sessions 91 total / 0 not revoked / 0 active, other active super admins 3; verdicts `after-reactivation` PASS and `before-reset` PASS. The owner's reactivation saved. The binding guard still runs again immediately before S4b and before DEV E8 | E8 |
| E1-early F-009 (LOW) | LOW | masked gate sensitive to minifier parameter names (`app/admin/layout`, not referenced by any gated route). **Ruling:** S4a may add a second-level, per-module canonical identifier renaming applied only after a masked difference; a difference it removes is INFO "minifier naming", one that survives is MED; the base2 control is judged the same way | E1 |
| S5 closure first pass | — | 28-closure: drift PASS (146 files, 13 commits, all disclosed), forbidden zones PASS (`src/search/`, `src/db/`, auth, middleware, root layout, `/advanced-search`, the reused Classic components untouched), Classic pages add-only (0 deleted lines; `requireAudience` before the `/grid-solver` branch), design bodies PASS, typecheck PASS, focused 1597/1597, NL 1059/1059, lint 338/43, full DB-free run 13667 passed with only environment failures (101 integration files need the test DB; 11 Windows/psycopg/data-source), modelling PASS. LOW C-001/C-002 (parity test 511 lines, capture-p5 spec 882 lines, over the soft ceiling) accepted for P5; C-003 stale plans index regenerated. VISUAL UNVERIFIED at that point | E2, E4, E6 |
| S4a (loopback) | — | 629c1338 (`29-worker-S4a`): builds cand `3ALypdBe7hnTjl0nRbbjW`, fr `5Jd2mwM5HWx_sPmY3P1U_`, sd `qos2yfB2M7vgYG2CRH7VN`, ca `uwwy5GEbuFxpmOcl-dKps`; base2 same-source control `ZbVL-H6KmKSf1aWy9twiY` (deleted). **E1 PASS**: route tables identical; HTML 176/177 equal plus the declared flush-timing instance (`coach-josh-carr-zero-games`, also differs base vs base); masked layout/error gate equal, minifier naming only (base2 shows the same class, F-009 closed); css-bytes declared (1); styles 798/798; font 0; overflow cand 0; pw-classic pass. **E4 PASS** 17/17 NL subtrees equal in all three designs. **E5 PASS** (anonymous 307 to `/beta` and beta-cookie 200 on all five builds; the earlier E1-early "200" carried the kit's beta cookie; Grid Solver nav entry seen in every design shell, F-004 closed; audience `public` unchanged). E7.1/E7.2 sdcheck 4/4/E7.4 PASS; E7.2 body and E7.5 SEO differ only on the 9 route-level 404s (accepted R10-388-02 class). E9 overflow 0 and FR fit pass. Telemetry: ledger 679 = DB 679, untagged 0, health 0, references 0; tagged total 885 | E1, E3-E7, E9 |
| S4a F-S4a-01 (MED) | MED | `/search` placeholder strings wider than the reused `SearchBox` input at 390 in all three designs (content 195/249/195 px; widest 369/428/462 px). **Ruling:** design defect; CSS-only fix per design (full-row input at phone width, `::placeholder` sized so every configured string fits, not below 11px; `SearchBox`, props and strings unchanged) | E9 |
| S4a F-S4a-02 (MED) | MED | Club Archive `/match-search` showed no trail (no nav item claims the path). **Fixed** 66b5e07f: `/match-search` filed under Search in `club-archive/nav.ts` (as P4 filed `/brownlow`), unit test for every P5 shell-trail root | E3 |
| P5-E1-LAYOUT (owner item) | MED | The F-S4a-02 fix (66b5e07f, Club Archive `FILED_UNDER` entry in `club-archive/nav.ts`) ships in the shared `app/layout-*.js` chunk every route loads, Classic included (main-session check). Orchestrator, read-only on the host: masked gate new cand (11975436, `DQpFToH1LdkVakLm82MOZ`) vs base DIFFERENT, one module (the Club Archive nav module), surviving canonical renaming; `/error.js` equal. Raw `/layout.js` 34,689 B vs base 34,661 B (+28) and vs the S4a cand 34,663 B (+26 B = the 26-character entry `,"/match-search":"/search"`). **Classic JS byte change: reported to the owner for acceptance, as P4-E1-LAYOUT (+131 B, accepted for the P4 nav code only). No merge before the owner accepts**, or the owner chooses the alternative: revert 66b5e07f and accept no section trail on Club Archive `/match-search` (R7-388-11 exception). Evidence: returns `37-main-layout-chunk-check-and-result.md`. **Owner ruling, 12 Dec 2026 (relayed by the main session), verbatim: "accept the 26 bytes, carry on". ACCEPTED (rev 34); 66b5e07f kept.** The acceptance covers this delta only (one module, the Club Archive nav entry, +26 B vs the S4a cand / +28 B raw vs base); any other masked layout/error difference or a different byte delta is a new owner item and blocks the merge | E1 |
| S4a2 (re-run after fixes) | — | 6e4af986 (`38-worker-S4a2-rerun`), HEAD 11975436: cand `DQpFToH1LdkVakLm82MOZ`, fr `w0APggD9YehVVhkYi_whW`, sd `84nz3y08dDjo1Kf96dLZt`, ca `-jy_38_4MvKfBjpE7CN5b`. F-S4a-01..06 messages remaining 0 each. E1: route tables identical, HTML exact-equal 177/177, css-bytes declared (+3656 / +46590), styles 798/798; masked layout gate DIFFERENT on the 38 layout-referencing routes = P5-E1-LAYOUT (owner item). E3 0 soft failures; E4 helper 17/17 x3 (spec's 85 soft messages were the unmasked server-action id, F-S4a2-02, harness fixed eba43ca5 with a self-test); E5 PASS; E6 PASS; E7.2 sdcheck 4/4; body/SEO differ only on the 9 accepted 404s; E9 PASS (placeholder margins at 390: fr 3.0 px, ca 2.0 px header, sd 13.4 px, INFO). Telemetry: run 546 = 546, whole window 1431 = DB 1431, untagged 0, health 0, references 0 | E1, E3-E7, E9 |
| S4a F-S4a-03..06 (LOW) | LOW | Spec/harness defects ruled and dispatched: SD full-height nav column height excluded from the shell-geometry height compare (x, y, width kept); match-search notice located by its text; empty Classic detail equals an empty design cell; `clientRef` counted only on real input elements (not the inline script text). F-S4a-08..12 INFO | E3 |
| P5 visual review (S4a2 frames) | — | Three reviews on the S4a2 frames (returns `39`/`40`/`41`; about 235/145/120 of 493 frames per design viewed; contact sheets `reports/ui-evidence/2026-12-12-issue388-p5-contact-sheets/p5-{footy-record-a,b,stats-desk-a,b,club-archive-a,b,c}.png`, gitignored). No HIGH. MED rulings below; LOW/INFO items stay as recorded in the returns (no work) | E10 |
| V-FR-01 (MED) | MED | Footy Record 390 tables lost the row label after a horizontal scroll (compare, match periods, grid board and drill-down, match-search results, legacy player/club questions, qualifying matches), while its players/squad/venue tables pin. **Fixed** fa3af3b0: `pin={1}` on ten `FrP5Table` instances (existing pinned-table CSS; reused Classic NL tables and `GridSolverForm` untouched); tsc clean, 1357/1357 focused. Re-proved by the S4a3 scoped re-run | E3, E9 |
| V-SD-02 (MED → LOW) | LOW | Stats Desk 1440 identity and date cells wrap to two lines in the three-column shell. **Ruling:** declared, not changed: the wrap is the P2-F001 / I-6 ruling (above 761 px long text columns wrap so the table fits its region); nowrap would reintroduce in-region scrolling at desktop. Owner may revisit as polish | — |
| V-SD-01 (MED, open) | MED | Stats Desk (and Footy Record, same frame) `nl-coach-record` shows an empty, focused `SearchBox` although the server HTML carries `value="who coached Richmond"` (Classic base HTML checked) and no design code alters it (`initialQuery={query}` as Classic). Diagnostic in the S4a3 re-run (Classic and Stats Desk, same URL, input value and focus after load and settle); ruling follows the evidence. **S4a3 (return 47):** not reproduced: 4 fresh anonymous loads (Classic cand and the kept Stats Desk build; the coach query and a control) each show the input `value` equal to the query after load, after settle and 3 s later, focus on `body`, 1 document request, the box filled in `vsd01-*.png`. **Ruling (orchestrator): MED → INFO, capture artefact, no design defect, no work** (the review frame came from a capture sequence with an extra navigation; the design passes `initialQuery` as Classic) | E3 |
| V-FR-02 / V-SD-08 (MED → LOW) | LOW | `/players` page 268: null Clubs/Span show a dash under an n/r key. **Ruling:** not a not-recorded value: those players have no games, so "no clubs" is the truth and the dash is Classic's own text (parity); rendering n/r would misstate the data (NULL-versus-zero rule). Key shown on a page with no n/r cell: LOW, no work | — |
| V-CA-01 (MED → INFO) | INFO | Dark-scheme 404 frames render light in Club Archive. **Ruling:** the declared R10-388-02 behaviour (stored theme not applied on `notFound()` pages, Classic included; owner accepted at P4), confirmed by the Footy Record and Stats Desk reviews (V-FR-12, V-SD-14) | — |
| S4b (loopback E8, admin 21) | — | **PASS** (`45-worker-S4b`), cand `DQpFToH1LdkVakLm82MOZ` (11975436), Stats Desk preview, four workers on :3891 (slot budget 24 of 30). Census guard PASS at after-reactivation (05:37:10Z) and before-reset (05:37:14Z: id 21 `super_admin`, enabled, `must_change_password` false, 0 active, `auth_users` 5); reset rc 0, census after-reset PASS (wrapper and standalone `--baseline`: role, enabled state, `auth_users` unchanged); after-revoke PASS (06:41:39Z: 3 sessions revoked, 0 not revoked, 0 active). 5.4 items 1-5 PASS (banner and witnesses; workers 1-4; private/no-store with anonymous HIT and no on-disk witness on `/seasons/1964`, `/clubs/fitzroy`, `/brownlow/2003`, `/matches/16726`; cold `jack-bennett-6136` and match 12906, 5 dynamic routes without ISR entry; soft navigation after Exit); item 3 repeated after the window at 06:40:48Z PASS; 5.5 preview 8 passed, sign-out 1 passed. Shred of all five workspaces' secret dirs, browser state and test results, value-pattern absence proof 0 matches (pattern file in `/dev/shm`, nothing in argv), server stopped, no 389x listener. Telemetry since 05:37:10Z EQUAL 0/0, untagged 0, health 0, references 0; tagged total stays 1431. Evidence `p5/results/s4b-*` (22 files, `s4b-sha256.txt` verified; the five `.log` files force-added). F-S4b-01..03 INFO. Admin 21 left ENABLED for DEV E8; the owner deactivates at the end | E8 |
| S4a3 (scoped re-run after V-FR-01) | — | **PASS** (`47-worker-S4a3`), HEAD 51b3c84a, stamp `20261212T0655Z`: cand `sGgJEw1af2oJWzLNw4t_G`, fr `7Q9lsxkhUBRQySTE6ONwI` (sd `84nz3y08…`, ca `-jy_38_4…` kept). **E1**: route tables identical; HTML 139 EQUAL + 38 `layout:false` with HTML exact-equal (rerun same, 0 loads); masked gate DIFFERENT only in the Club Archive nav module, raw `/layout.js` 34,687 vs 34,661 B (**+26 B, the `,"/match-search":"/search"` literal = the accepted P5-E1-LAYOUT**; S4a2's +28 was id digit width), `/error.js` masked-equal 1,320 B; css-bytes equal to S4a2, link counts 0 of 147 differ; styles 798/798 (pw-classic ran in full as `styles` needs it, F-S4a3-02). **Footy Record**: sdcheck PASS (cold `bruce-reid-2407`); body 74 PASS + the 9 accepted 404s; SEO 167 EQUAL + the 9 404s; `pw-live` p5all 35 passed, 0 failed; overflow 183 loads 0 sideways; frfit 0 failures. **V-FR-01 re-proved** visually on all seven 390 tables (first column stays after the scrolled capture; grid board leaves one full square beside the pinned row-question column). Telemetry: run 318 = DB 318; whole window 1749 = 1749; untagged 0, health 0, references 0. Evidence `p5/results/s4a3-*` (78 files), images `reports/ui-evidence/2026-12-12-issue388-p5-r3/` (2167, gitignored, `s4a3-sha256.txt` verified). INFO F-S4a3-01..04 (F-04: one read-only `git status`, within plan section 13's workstation list) | E1, E3, E4, E6, E7, E9 |
| S5 closure re-check | — | **PASS** (`51-closure-S5-recheck`, brief 48) at 636b859e over the 16-commit delta: drift PASS (334 files, 20 non-evidence, all disclosed; C-010 INFO the tenth `pin={1}` is named in the commit and 7j, not in return 43), forbidden zones and Classic pages PASS (0 deleted lines, `requireAudience` before the `/grid-solver` branch), delta scope PASS, typecheck PASS, focused 1601/1601, NL 1059/1059, lint 338/43, full DB-free 13671 passed with only the first pass's environment failures, modelling PASS; 6 frames viewed PASS (C-012 INFO: the scrolled grid board frame shows a partly scrolled square; the one full square is in the unscrolled frame). LOW C-001/C-002 as accepted | E2, E4, E6 |
| End-gate code review PR #67 | — | **PASS-WITH-MED** (`50-reviewer-endgate`; artifact `documentation/plans/PLAN-issue388-site-designs-REVIEW-p5-code.md`): 0 CRIT, 0 HIGH. **R12-388-01 (MED)** no stylesheet scoping guard at the P5 banner (a P5 rule naming only a P4 class would pass; none exists). **Fixed** 934fb00f (test only): `P5 stylesheet scoping` for all three designs; proved by a temporary probe (`.ds-fr-pin-lead` appended to the Footy Record P5 block: the P5 case failed, the P4 case stayed green; probe removed, file restored byte-equal); `tests/site-design.test.ts` 304/304. R12-388-02/-03 LOW (zero-game per-game dash read as not recorded in compare; fragment-stripped list keys, unreachable) and R12-388-04..07 INFO: no work | E3, E9 |
| Closure delta after R12-388-01 | — | **PASS** (`53-closure-delta`, brief 52): `636b859e..f55eafd7` is 4 files, none under `src/`; the test change is additive (+18, 0 deleted), each P5 banner regex matches once; `tests/site-design.test.ts` 304/304; typecheck clean; guard bite reasoned from source (`.ds-ca-rank`, first used in the P4 block, would fail the P5 case and pass the P4 case); doc-check no STALE-INDEX | E2 |
| P5-MERGE | — | PR #67 (https://github.com/stuv1983/afldb/pull/67) opened through the API 12 Dec at head 636b859e, pushed to `f55eafd7`; mergeable `clean`. **One head-SHA-guarded API merge call** (sha `f55eafd7`, merge method merge) HTTP 200 at 2026-12-12T09:13:56Z: merge commit **`216000d4`** (parents `0c75e90b` + `f55eafd7`). Verified: `git ls-remote origin refs/heads/main` = `216000d4`; the API reports `merged: true` with that SHA; merge tree `471a4bf5` equals the branch head tree. P5-E1-LAYOUT owner-accepted (rev 34); every other gate green (S4a3, V-SD-01 ruling, S5 re-check, end-gate review, closure delta) | E10 |
| P5-DEV (S6a) | — | **DEV deployed and E7 PASS** (`56-worker-dev-deploy-E7`, brief 54). Backup `/mnt/ssd/afldb-i388-p5-dev-20261212T0915Z/backup-20261212T091639Z` `BACKUP-VERIFIED` (ledger 119; about 3 min old at execute). `sync-dev.ps1` assess READY exit 0; execute exit 0 (output not redirected): release **`216000d47d6c-59UkLIDVmf1GHklNhqtij`**, `STATUS PASS`, `SITE DESIGN CHECK PASS classic` (4 workers, `alan-ruthven-174`); `dev-v2-main` `03411d33` → `216000d4`. Binding run-tag re-read after the restart: 0 in `.env`, unit, MainPID and all 4 workers (A-3 does not hold; cluster non-logging only). **E7 on the cluster:** checkout and `release.json` name `216000d4`, BUILD_ID `59UkLIDVmf1GHklNhqtij` on workers 1-4; release route table (170 lines) IDENTICAL to loopback base and cand; separate site-design-check PASS classic (`lachlan-keeffe-8368`); body 141 routes 0 failing, no `data-ds-page`; SEO cluster 155/155, DEV vs the Classic cand 155/155 EQUAL (404s included); listeners only 3100 and 8090; `nl_search_log` and `app_health_events` totals unchanged around every pass (4043 / 61); tagged 1749. LOW F-S6a-01..03 (kit data files copied into the dev workspace; DEV-vs-cand SEO compared from two runs; one read-only workstation `git status`), INFO F-S6a-04 (pre-existing needrestart warning). Evidence `p5/results/dev-backup-*`, `dev-assess-console.txt`, `dev-execute-console.txt`, `dev-run-tag-check.txt`, `dev-e7-*` | E7 |
| P5-E8 (DEV) | — | **E8 PASS on the DEV cluster** (`57-worker-dev-E8-cleanup`, brief 55), release `216000d47d6c-59UkLIDVmf1GHklNhqtij`, Stats Desk, through `http://localhost:3100`. Census guard after-reactivation 09:33:26Z and before-reset 09:33:37Z PASS (enabled, `super_admin`, `must_change_password` false, 0 active, `auth_users` 5; sessions 95/0/0); reset rc 0, after-reset PASS (wrapper console; re-check file against the saved baseline, F-E8-02 LOW). 5.4 items 1-5 PASS 09:34:04-09:34:46Z (workers 1-4 on `/seasons/1964`, `/clubs/fitzroy`; item 3 on those plus `/brownlow/2003`, `/matches/16726`; cold `ben-mckay-1114` and cold match 14154 proven absent from the release prerender manifest first; 5 dynamic routes); 5.5 preview 8/8, sign-out 1/1; after-window repeat PASS 10:40:00Z, 3,926 s after the preview. 3 sessions revoked; census after-revoke 10:41:25Z PASS (99 / 0 not revoked / 0 active; still enabled). Shred of the secret dir, browser state, test results and 6 `.env` copies; absence proof 0 files, with **F-E8-01 (LOW, accepted)**: the pattern file joined the password and TOTP lines, so those two were not individually matched; compensating marker and TOTP-shape scans 0, all sessions revoked, secrets shredded (cannot be re-derived); the owner's deactivation is the closing control. Cluster totals unchanged around every pass (`nl_search_log` 4043, `app_health_events` 61); audience `public` unchanged. **Not deactivated** (owner). Evidence `p5/results/dev-e8-*` | E8 |
| P5-S6 (cleanup) | — | Tagged rows: ledger re-derived 206 + 679 + 546 + 0 + 318 = **1749** = DB; `--check` 0 untagged children, 0 reviews, 0 feedback, 0 health references; one transaction on `afldb_dev` (database asserted, migration 081 locks) deleted **1749** at 10:43:21Z, recount 0; `nl_search_log` 4043 → 2294 (untagged untouched). Text evidence not already in `p5/results` archived to `D:\tmp\afldb-i388-p5-host-evidence-20261212\` (tar of 632 files, SHA-256 `a15519ca…b460`). Every P5 DEV-host workspace and the kit deleted 10:45:05-10:45:23Z (base 3.7G, cand 4.5G, fr 5.8G, sd 5.6G, ca 6.1G, dev 2.5G, kit 15M); none remain; service MainPID unchanged, `/api/health` 200, listeners 3100 and 8090 only. Evidence `dev-search-*`, `dev-ledger-rederivation.txt`, `dev-search-log-delete.json`, `dev-workspace-delete.txt` | E10 |
| Resume point (superseded) | — | **P5 merged and on DEV, NOT exited (12 Dec 2026).** PR #67 merged `216000d4` (verified); DEV serves `216000d47d6c-59UkLIDVmf1GHklNhqtij` (Classic); E1-E9 PASS; P5-E1-LAYOUT owner-accepted. 0 tagged `afldb-issue388-p5` rows; no P5 DEV-host workspace; host text evidence archived at `D:\tmp\afldb-i388-p5-host-evidence-20261212\`. Admin 21 ENABLED with 0 active sessions (secrets shredded). Records (this section, evidence README, `SHA256SUMS`, `EYEBALL-20261212.md`, trackers) on `claude/issue-388-p5-records` (records PR). **Next (owner):** accept the seven contact sheets (`p5/EYEBALL-20261212.md`) and deactivate admin 21 in `/admin/admins`; then the P5 exit records (read-only after-deactivation census). P6 not begun; production untouched. Returns `.phaneslight/returns/issue388-p5-20261212/` (00-61) | — |
| Owner: E10 not accepted (13 Dec 2026) | — | Owner, 13 Dec 2026, verbatim: "Continue AFLDB-ISSUE-388 P5. I have reviewed EYEBALL-20261212.md. E10 owner acceptance remains pending. I am not accepting the complete LOW list yet. Perform a targeted independent review of the following findings: V-FR-07, V-FR-08, V-CA-02, V-CA-04, V-CA-09, V-SD-06, C-012. Treat V-FR-07, V-FR-08, V-CA-02, V-CA-04 and C-012 as provisional MED findings pending verification. Specifically establish: 1. Whether the final Grid Solver square can be completely displayed and interacted with at maximum horizontal scroll. 2. Whether all Grid Solver labels, captions and controls remain readable and usable at supported widths. 3. Whether the players table retains sufficient player identity when horizontally scrolled at 834px. 4. Whether Club Archive pinned columns obscure neighbouring content or prevent users from reading data. 5. Whether the compare LEADER tie indicator can be mistaken for missing or unrecorded data. 6. Whether the Stats Desk mobile search input remains readable and usable at 390px. Inspect the actual full-resolution frames, including scrolled states. Reproduce in the browser where necessary. Do not dismiss a functional or usability defect solely because it exists in Classic or a reused component. Review the visual sampling methodology: - Explain how the 500 reviewed frames were selected. - Identify automated checks covering the remaining frames. - Confirm coverage of mobile and tablet dark mode. - Confirm the four substituted tablet states do not conceal material defects. - Verify that the later Footy Record changes cannot invalidate the Stats Desk or Club Archive evidence. Fix confirmed in-scope MED defects using the smallest correct changes and add appropriate regression coverage. Re-run affected validation and regenerate affected evidence, contact sheets and hashes. If a fix requires expanding the approved P5 scope, report it separately for an owner decision. Update the relevant plan, runbook, issue records and changelog where required. Provide the seven current contact sheets and supplementary full-resolution crops for the findings above for owner review. Preserve all existing approval boundaries. Do not record owner visual acceptance, declare E10 complete, close P5 or begin P6 until I explicitly approve the revised evidence. Production remains untouched." The 12 Dec LOW grades of the seven findings are suspended pending the review below | E10 |
| V0 plan review (visual review run) | — | **PASS-WITH-MED** (`63-reviewer-V0-plan-review`, plan `62`): 0 CRIT, 0 HIGH, 7 MED R13-388-01..07 accepted (`64`: fix commit and BUILD_ID binding of every after frame; probes only through the kit context; grades on user impact with parity/Classic/reused reasons inadmissible and V3 grades recorded unchanged; mandatory probe matrix incl. dark 390/834 and the four real 834 states; parity-row and scoping-guard rules; stop path on every exit; push/PR from the main-session brief and the 12 Dec workstation image-script method recorded as readings), LOW R13-388-08/-09 taken, R13-388-10 INFO | E10 |
| V1b/V2/V3 independent visual review | — | Artifact `documentation/plans/PLAN-issue388-site-designs-REVIEW-p5-visual.md` (V1b draft `67`; V2 probes `70`; V3 final `72`). Grades recorded unchanged from the reviewer (R13-388-03); parity, Classic and reused-component reasons were inadmissible as grade reasons. Probe-rule corrections by the reviewer, applied to every build alike: region right edge includes the left border (F-V2-03, a geometric error in the rule); P6d caret moved by click then End (F-V2-02). The 12 Dec LOW grades of the seven findings are superseded by the rows below | E10 |
| C-012 (FR, CA) | **HIGH** | **CONFIRMED.** With the catalogue's longest row question (`src/search/grid-solver-spec.ts:286`) the pinned question column fills the whole board region at 390: window 0 px (fr0) and 0.41 px (ca0, corrected rule), so no square can be seen or tapped at any scroll position; with ordinary questions FR cuts the last square (P1a 390: window 191 px, cell 160-374). Stats Desk NOT CONFIRMED (INFO; the tool counted the row-label cell as a square). Decision matrix: not deferred; dispatched to `afldb-reviewer` (V3), design-scoped fix planned: **FIX-1** (FR board `min-width: 0` and wrapping row header below 1000 px) and **FIX-2** (CA board row header 9rem, wraps). Reported to the main session as above MED | E3, E9 |
| V-FR-07 | MED / LOW | Split. (b) empty-axis caption: **CONFIRMED MED** (P1b fr0 390: window 128 px, caption 237 px; same root cause as C-012; FIX-1). (a) labels against inputs: NOT CONFIRMED, LOW (P2 (a)-(e) pass at every width and breakpoint +/-1, both schemes; minimum gap 0 px is recorded LOW polish) | E3 |
| V-FR-08 | INFO | NOT CONFIRMED: P3 `/players` 834 and 390, 50 of 50 rows keep the pinned player name visible, hit-testable and opaque at maximum scroll | — |
| V-CA-02 | MED | **CONFIRMED**: Club Archive pinned-edge rule contrast 1.66 light / 1.36 dark (needs 3:1, WCAG 1.4.11), clipped neighbour glyphs read as values. **FIX-3** (P5 rule edge `var(--text-faint)`, `club-archive.css:2734`). Same defect in Footy Record P5 tables (new **V-VR-03 MED**, 1.6 / 2.24): FIX-3 FR rule. **After (13 Dec):** V5r (`82`) found the Club Archive half NOT RESOLVED as rendered (right colour in computed style, nothing painted: an outer `box-shadow` on a sticky cell in a collapsed table). **FIX-3b** (`e8ce9d75`): `box-shadow: inset -1px 0 0 var(--text-faint)`; pixel gate (e-paint) FAIL on ca1 114/114 and PASS on fr1 36/36 before the change (`84`), then PASS on ca2 34/34 scrolling regions of the 8 P5 routes at 390 and 834, light and dark, ratio 5.95 / 5.76 (`86`). RESOLVED as measured | E3 |
| V-CA-04 | MED | **CONFIRMED in all three designs**: `leader()` (`src/app/players/compare/page.tsx:53-56`) prints `—` for a tie, and the shared footer (`src/lib/site-content.ts:740`) defines `—` as not collected. **FIX-4**: one key sentence as the career and statistics table caption in each design's compare page; Leader text and parity rows 4.5 unchanged. Changing the Leader text or the footer is an owner item (O-3, O-4) | E3 |
| V-CA-09 | LOW | NOT CONFIRMED: P2 (a)-(e) pass on ca0 at every width, both schemes | — |
| V-SD-06 | MED | **CONFIRMED in stored dark** (new ID V-VR-02): placeholder contrast 3.55:1 at 390 and 834 (needs 4.5); light 4.61 passes; all placeholders fit (P6b); a long typed question scrolls to its end by click then End (P6c, P6d corrected). **FIX-5** (P5 placeholder `color: var(--text-muted); opacity: 1`) | E3, E9 |
| Owner-decision items (visual review) | MED and below | Not made, grades kept: **O-1** (V-VR-01, MED) Stats Desk P5 tables at 390 keep no row-identifying column once scrolled (`/players` 50 of 50 rows): a P5-scoped pinned row header would reverse the owner-accepted V-SD-02 ruling; Classic has the same loss (Classic item). **O-2** (V-VR-06, MED) Club Archive P3/P4 pinned edges (`/seasons/1964`, `club-archive.css:2050, 2062, 2077, 2197, 2207`), outside P5 scope. **O-3** footer wording `site-content.ts:740` (shared; Classic footer changes too). **O-4** Leader prints `Level` for a tie (Classic compare change; parity rows 4.5). **O-5** Classic observations (`/players` loses the player when scrolled; 7 of 7 `/search` placeholders do not fit at 390). **O-6** whether 360 px is a supported width. **O-7** (end-gate R14-388-01, MED, by source, not probed) Footy Record P2-P4 pinned tables keep the faint base edge `footy-record.css:1322` (FIX-3 covers the P5 pages only); proposal `var(--text-faint)`, outside P5 scope. LOW V-VR-05/-07, INFO V-VR-08: no work | E10 |
| V5 re-validation (visual review) | — | **V5a/V5b** (`77`, `78`, fix `01d8677a`): base `UbOfdyksl5wmJmdxkeEu2`, cand1 `5MExxlrsfMri31veDiu08`, fr1 `MLsTpjFqhTcg0aRKhpuVf`, sd1 `mcqql-B4iN87bzlvjJgIl`, ca1 `YY6GlFKxOoCv4jmHL1GSK`; E1 PASS (raw `/layout.js` +28 B = accepted P5-E1-LAYOUT +26 B + 2 B id width; css-bytes +3747/+47640 declared, design CSS only); pw-live 35/36/35 passed, 0 failed; E3 0, E4 17/17, E6 0, E9 0, overflow 0. **V5r** (`82`): six findings RESOLVED, V-CA-02 not (FIX-3b). **V5d** (`86`, fix `e8ce9d75`, stamp `20261213T0206Z`): cand2 `C0GT9x0SO7bIcGpeSpO9l`, ca2 `VSDbltdB8I43db-gCFfdk`; E1 subset as V5a (css-bytes +3752/+47647, the +5/+7 from the one CA line, declared); CA pass as V5b (pw-live 35 passed, 0 failed; E3 0, E4 17/17, E6 0, E9 0, overflow 0); (e-paint) PASS 34/34; P4x `/seasons/1964` (e-paint) FAIL 80 regions = O-2, outside FIX-3b (gate read as the P4 set; orchestrator disposition in `86`); F-V5d-01 LOW (probe rule (e) does not read inset shadows; pixel rule decides). **V5c cleanup:** 868 tagged `afldb-issue388-p5` rows deleted in one verified transaction, recount 0, untagged 0, health 0, references 0; host text evidence `D:\tmp\afldb-i388-p5-vr-host-evidence-20261213\host-text-evidence-20261213.tgz` (SHA-256 `8cbcd015…3f2f`); every P5 DEV-host workspace (seven, 3.7-6.3G) and the kit deleted 2026-12-13T02:06Z-04:23Z, none remain; 3100/8090 untouched; `/api/health` 200. Contact sheets: FR/SD from r4 (`81`), CA rebuilt from r5 (`p5/EYEBALL-20261213.md`) | E10 |
| V6 closure (visual review) | — | **PASS** (`88`, brief `87`), `357d3acd..HEAD` plus the records: no drift; `src/search/`, `src/db/`, `src/app/`, `src/lib/`, middleware untouched; 4 deleted `src/` lines, all design-scoped; every added selector under a design root; `tsc` rc 0; focused vitest 10 files 1869 passed, 25 skipped, 0 failed; `lint:gate` 338/43; seven images viewed at native resolution, all PASS; contact-sheet sizes and SHA-256 equal `EYEBALL-20261213.md`; no record claims owner acceptance; no secret or HTML body in `vr-*`. INFO F-V6-01, F-V6-02 (no work) | E10 |
| V8 publish and end-gate (visual review) | — | Branch `claude/issue-388-p5` pushed fast-forward `f55eafd7..c327d244`; **PR #69** (https://github.com/stuv1983/afldb/pull/69) opened through the API (HTTP 201), base `main` `f7551a82`, merge base `357d3acd`, merge-tree clean; body says do not merge before the owner approves the revised evidence. **End-gate review PASS-WITH-MED** (`90`, brief `89`; artifact 12.8): code correct and design-scoped; **V-CA-02 RESOLVED** ((e-paint) 34/0/0, 5.95 / 5.76, seen in four ca2 crops; reading the gate as the P4 set correct); 0 CRIT, 0 HIGH. R14-388-01 MED (records only: the owner file omitted the Footy Record twin of O-2) fixed as **O-7** in `EYEBALL-20261213.md`, 7j and the trackers, CHANGELOG scoped to the search and tool pages; R14-388-02 (7j dark figure 1.36) and -03 (not-verified line for the wrapped FR link) fixed; R14-388-04..06 LOW/INFO no work. No `src/` change after `e8ce9d75`, so V5 not reopened. **Not merged; DEV not redeployed (run stop point)** | E10 |
| Resume point | — | **P5 targeted visual review DONE to the run stop point (13 Dec 2026); E10 NOT accepted; P5 open.** Branch `claude/issue-388-p5`: `01d8677a` (FIX-1..FIX-5), `e8ce9d75` (FIX-3b), records `c327d244` and the end-gate records commit; **PR #69** open to `main`, NOT merged; end-gate PASS-WITH-MED, its MED fixed (records). DEV serves `216000d47d6c-59UkLIDVmf1GHklNhqtij` (Classic), NOT redeployed; admin 21 ENABLED with 0 active sessions, not used (the owner deactivates). 0 tagged `afldb-issue388-p5` rows; no P5 DEV-host workspace or kit. **Next (owner):** review `p5/EYEBALL-20261213.md` (seven revised sheets, verdicts, crops, the six answers, methodology) and PR #69; decide O-1..O-7; approve the revised evidence (E10) or not; deactivate admin 21. **Then (only after owner approval):** merge PR #69 (head-SHA-guarded), DEV deploy through the gate, E7 on the cluster, P5 exit records. P6 not begun; production untouched. Returns `.phaneslight/returns/issue388-p5-20261212/` (62-90) | — |

## 8. Risks

- Scope: every public page times three designs. Mitigated by shared primitives and single data loading.
- Isolation by override (Classic CSS into the design frame) can regress when Classic CSS changes; the
  computed-style and CSS-scope tests guard it in every phase.
- `SiteFrame` relies on `usePathname()` matching the server's pathname; true for every rendered route; the
  static not-found is non-staff on both sides once the staff catch-alls exist (3.4).
- A database outage at build time fails the build (by design, 3.2.1); builds already prerender from it.
- Design CSS and `@font-face` rules add bytes to every page, inert unless used; measured per phase.

## 9. Execution model

T3 (multi-module). Per CLAUDE.md §15, executed by `afldb-orchestrator` after a clean re-review. Worktree
`D:\dev\afldb-issue-388`, branch `claude/issue-388-site-designs`:

```text
npm run worktree:bootstrap -- --issue 388 --branch claude/issue-388-site-designs
npm run preflight -- --mode implementation --issue 388
```
