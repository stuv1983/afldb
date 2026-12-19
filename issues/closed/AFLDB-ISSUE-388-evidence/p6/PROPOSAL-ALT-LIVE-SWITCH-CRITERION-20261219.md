<!-- DOC: ISSUE-388 P6 proposal: alternative to the DEV live-switch exit criterion (L1-L3), no design activated -->
<!-- UPDATED: 2026-12-19 -->
# Proposal: an alternative to the DEV live-switch exit criterion (19 December 2026)

**Status: PROPOSED, not approved, not complete.** Nothing in this proposal has been run. No live switch, no stored-setting change,
no readiness-flag change, no DEV deploy, no production action.

## 1. Why the original criterion cannot stand

The owner's instruction of 19 Dec: no design is authorised to go live; Classic must remain the only live design. The original
criterion makes each design live on the DEV service and then restores Classic:

| Original | Where | What it requires |
|---|---|---|
| L1 | execution plan section 5 (`PLAN-issue388-p6-execution.md:180`) | the owner's live-switch approval, verbatim |
| L2 | same, and plan 9.3 / issue plan 5.7 | the 5.7 sequence: save the design in `/admin/settings`; two gate refusals without `-AcceptSiteDesign` (exit 48); `sync-dev.ps1 -AcceptSiteDesign <d>` builds and promotes the design on the DEV service; `site-design-check --expect <d>` on four workers |
| L3 | same (`:181-182`) | restore Classic through the same route, rollback capability against a named release, census of `site.frontend_design` |
| Section 4 P6 row | `issues/open/AFLDB-ISSUE-388.md`, phase table | "DEV live switch (5.7)"; exit "live path proven on all DEV workers" |

Every one of L2 and L3 changes the stored design and makes a non-Classic design live on DEV for a time. That is now forbidden.

The exit rule already has a way out (`PLAN-issue388-p6-execution.md:182-183`): P6 exits when, for each design, R1-R5 and L1-L3
are met **or the owner has recorded a decision not to switch it**. Using that alone would leave the switch mechanism untested
by P6. This proposal keeps the owner's decision and adds evidence that the mechanism is sound, without activation.

## 2. Proposed replacement criteria (LA1-LA6), per design FR, SD, CA

| ID | Criterion | Evidence (existing, or what would have to run) | Activates a design? |
|---|---|---|---|
| LA1 | The owner's decision not to switch any design live in P6 is recorded verbatim, and the owner approves this alternative verbatim | Exists: `p6/OWNER-DECISIONS-20261219-READINESS.md`. Needed: the approval of this proposal | No |
| LA2 | Live path of each design proven off the DEV service (issue plan 5.6 items 1-5 = E7 loopback): route table per design equals base; `site-design-check --expect <design>` with caching; anonymous captures; unmatched URL with no hydration error; title, canonical, robots, `h1`, JSON-LD equal to Classic. At the final code head of each design | Recorded for the readiness tree (7k "P6-S7 sweep and R3") and later heads (7k R-rows). **The independent readiness assessment (`p6/READINESS-ASSESSMENT-20261219.md`, in progress) decides whether it is current for each design** (FR and CA at `11eabb7a`; SD at `a557e41b`, the C1 change). If not current, the remedy is a loopback re-run on the kept builds (`/mnt/ssd/afldb-i388-p6-{fr,ca,sd}-20261217T1340Z`, `-sd-20261218T0829Z`): no new build, no DEV service change; needs separate authorisation | No (loopback only) |
| LA3 | The release gate refuses a design switch unless it is explicitly accepted: `release.mjs promote` refuses a design change without `--accept-site-design` (`tests/deploy-release.test.ts:811`); the DEV gate always refuses `env-unready` and needs `-AcceptSiteDesign` naming the resolved design (`:829`); the four-worker check fails a worker serving another design (`:931`); `sync-dev.ps1` refuses with exit 48 on each refusal path (`tests/sync-dev-static.test.ps1:178`); the remote payload end to end (`tests/sync-dev-remote.test.sh`) | The tests exist and ran in earlier phases. Proposed: one focused run of these three suites at `cfd27c9b` on the DEV host (Linux), read-only to DEV and its database. Needs separate authorisation (CLAUDE.md section 9) | No |
| LA4 | Saving is gated, and preview is the only way a non-live design is shown: `saveSiteDesign` refuses an unready design; Draft Mode preview answers are private, no-store and never cached for anonymous readers | Code and tests (`tests/site-design.test.ts`, admin settings actions tests); E8 on DEV 18 Dec (`p6/results/e8-dev-20261218/README.md`) and the signed-in Stats Desk preview on DEV 19 Dec (`p6/results/c1dev-sd-preview-20261219/README.md`): ISR proof ALL PASS, 8/8, 1/1 | No |
| LA5 | Classic is the design DEV serves, on all four workers, and the stored selection is Classic | `site-design-check --expect classic` PASS on four workers at the C1 deploy (`p6/results/c1dev-*`, 18 Dec 20:24Z); `site.frontend_design` = "classic" (read-only, 19 Dec 01:19:37Z). **Repeat both read-only at the P6 exit** | No |
| LA6 | No readiness flag, stored setting or production setting changed by P6's exit step | `SITE_DESIGN_READINESS` unchanged (`src/lib/site-design-names.ts:35`; code diff `8cac2953..cfd27c9b` empty); the readiness flag change is a separate owner decision (readiness assessment deliverable); no P6 record contains a production action. Production state is not read by P6 (no production access is authorised): the claim is "no production action taken" | No |

## 3. What is replaced, and what is not

- **Replaced:** L1, L2 and L3 for all three designs; the section 4 P6 row's "DEV live switch (5.7)"; and its exit wording "live
  path proven on all DEV workers", which becomes "Classic proven on all DEV workers (LA5) and each design's live path proven on
  loopback DEV-host builds (LA2)".
- **Not replaced:** E1-E12; issue plan 5.6 (it is LA2); R1-R5 (readiness, including the flag change R5, a separate decision);
  plan 5.7 and execution plan 9.2/9.3 stay in the plans as the procedure for any future live switch.

## 4. What this does not prove (declared residual risk)

- No non-Classic design has been built and promoted on the DEV service through the ISSUE-392 release route
  (`sync-dev.ps1 -AcceptSiteDesign`, exit codes 48-57, automatic rollback exit 54, restore). That path is proven by tests only.
- The negative gate run with a saved non-Classic selection (9.3 step 4) is not run: it needs the stored setting changed.
- **Proposed carried condition** (to be recorded on ISSUE-388 or a new tracked issue, owner's choice): before any design is made
  live anywhere, the full 9.3 sequence runs on DEV under its own owner approval, before any production release that could carry
  the switch.

## 5. Options for the owner

| Option | What it adds | Exposure |
|---|---|---|
| **A (recommended)** | LA1-LA6 as above; LA3 focused test run and the LA5 census repeated at exit; carried condition recorded | None: tests and read-only checks; no DEV service or setting change |
| B | A, plus a release-route rehearsal in a disposable DEV-host workspace with an isolated database restored from the verified backup: build and promote a design into a disposable release tree on loopback, then restore | No DEV service, stored setting or production change; about 2-3 hours of host time and an extra build per design; needs its own plan and approval |
| C | The plan's existing path only: record "no switch" per design and exit | Mechanism untested in P6 beyond the existing tests |

## 6. Approval needed

The owner approves (or not) Option A, B or C, and the wording of the carried condition. Until then this criterion is not met and
not marked complete.
