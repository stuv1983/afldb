<!-- DOC: Owner brief of 20 Dec 2026 for the ISSUE-404/ISSUE-406 run, recorded verbatim (authority for every action of the run) -->
<!-- UPDATED: 2026-12-20 -->

# Owner brief, 20 December 2026 (verbatim)

Recorded by the main session at launch. The text between the rules is the owner's instruction exactly as given.
Pre-launch actions already taken by the main session are listed after it.

---

Continue AFLDB development with ISSUE-404 and ISSUE-406.

The previous development cycle is accepted as complete.

Expected baseline:
- origin/main: e042beca
- Application revision: 9393220a
- Classic remains the only LIVE design.
- Footy Record, Stats Desk and Club Archive remain READY.
- Admin 21 remains disabled.

Verify the current state before beginning.

OBJECTIVE

Resolve the confirmed historical data and presentation defects under
ISSUE-404 and the site-wide keyboard accessibility defect under
ISSUE-406.

Complete the work efficiently, using one consolidated application
deployment to DEV where practical.

AUTHORISATION

I authorise scoped shell commands, Git and GitHub operations, SSH,
Playwright MCP, source research, repository changes, test execution,
isolated Linux builds, disposable test databases, commits, pushes,
PR creation, merges and normal DEV deployment.

I authorise the specific read-only production investigation described
below and no other production access.

I authorise controlled DEV data corrections for the explicitly
approved ISSUE-404 items below, subject to the verification, backup,
transaction and rollback requirements in this prompt.

No production writes, production deployments or design activation.

Do not change readiness flags, enable admin 21 or modify protected
.codex/ files.

1. PREVIOUS WORKSPACE CLEANUP

I approve removal of:

D:\dev\afldb-shared-fixes-20261219

and its completed branch:

claude/shared-fixes-20261219

Before removal verify:

- The exact registered worktree and branch identity.
- All intended commits are merged.
- No unique uncommitted or untracked material requires preservation.
- The retained evidence archive exists and verifies.
- No active process or worker depends on the workspace.
- No protected .codex/ files would be affected.

Use normal Git worktree and branch removal procedures.

Do not force removal or discard unexpected files.

Retain the existing ISSUE-388 worktree and all external archives.

2. ISSUE-404 — EVIDENCE AND SOURCE REVIEW

Read the authoritative issue entry and the existing decision table
under docs/v2/evidence/shared-fixes-20261219/.

Reuse established evidence where valid.

Identify the exact source records, stable identifiers, database
relationships, importers and rendering paths involved.

Distinguish source-data defects, incorrect identity relationships,
derived-data errors and presentation defects.

Use authoritative sources including relevant AFL official records,
Australian Football Hall of Fame records, AFL Tables and appropriate
historical football databases.

Record sources and any material discrepancies.

Check whether each correction would survive the next normal import
or data refresh.

3. LIMITED PRODUCTION READ-ONLY AUTHORISATION

I approve a strictly read-only production database investigation
limited to the 2026 senior coaching records for:

- Josh Carr
- Josh Fraser

The purpose is to establish the recorded coaching totals and compare
them with the reported AFL Tables figures of 23 and 16 respectively.

Independently verify the external figures before relying on them.

Use the established read-only access method and a read-only
transaction.

Query only the necessary identifiers, clubs, seasons, match counts
and directly relevant records.

Do not use SELECT *.

Do not expose credentials or connection strings.

Do not inspect unrelated production data.

No writes, repairs, migrations, refreshes, service operations,
deployments or production configuration changes are authorised.

If the approved read-only access method is unavailable, record the
blocker and continue the remaining work.

4. ISSUE-404 — OWNER DECISIONS

A. Haydn Bunton Jr.

Approved for correction.

The public Hall of Fame entry must never resolve to his father's
player record.

Verify the identities using stable IDs, career histories, dates,
clubs and authoritative sources.

Link Bunton Jr. only if the correct canonical person exists.

Otherwise remove the incorrect relationship and retain an accurate
unlinked Hall of Fame entry.

Do not fabricate a player record or match by name alone.

Check the underlying matching or import logic so the incorrect
relationship cannot be recreated automatically.

B. Duplicate Legend entries

Approved for correction.

Farmer, Bunton Sr. and Kennedy Sr. should each appear once in the
appropriate consolidated Hall of Fame presentation.

Preserve both original induction and subsequent Legend elevation
information.

Determine whether these are legitimate distinct historical events,
duplicate source rows or a rendering problem before changing anything.

Do not delete legitimate historical records to remove a duplicate
presentation.

C. Debbie Lee and Erin Phillips

Approved for correction.

Restore appropriate club separators and verify that career
information is presented consistently.

Fix the underlying formatting or import cause.

Check directly related records for the same deterministic defect.

D. Jim Adamson

Approved for correction subject to authoritative verification of
the missing 11 games.

Establish precisely which matches, competition, role, season and
club are affected.

Do not add 11 to an aggregate without proving the underlying
historical basis.

Preserve legitimate distinctions between coaching, playing and
other historical records.

E. Peter Hudson

Approved for correction subject to source confirmation.

Restore the missing 1977 Hawthorn playing stint.

Preserve the intervening career gap.

Do not represent separate playing periods as one continuous career.

F. AFLW season labels

Retain S6 and S7.

These are legitimate season identifiers and must not be removed
or incorrectly combined.

Record this as verified expected behaviour.

G. Missing apostrophes

Apply the following naming policy:

- Preserve original imported source values.
- Preserve stable player identities.
- Prefer verified conventional spelling for public display where
  supported by authoritative evidence.
- Support searches with and without apostrophes.
- Use the existing alias or display-name mechanism where available.
- Do not globally rewrite surnames or introduce speculative
  punctuation changes.

Identify and verify the four affected people individually.

If implementing this requires a substantial new identity architecture
or broad search changes, document the requirement separately and
continue the remaining work.

H. Josh Carr and Josh Fraser

Compare source, DEV and the authorised read-only production evidence.

Establish whether the discrepancy is caused by incomplete data,
missing imports, role classification, season coverage or another
verified cause.

Report any required correction separately.

No coaching-data writes for these two individuals are authorised
until the discrepancy and proposed correction are established.

5. DATABASE SAFETY

For each approved historical data correction:

- Establish exact before-state records.
- Prepare deterministic and repeatable repair logic.
- Prefer existing migration, importer or enrichment conventions.
- Preserve source provenance.
- Include exact expected row counts and stable IDs.
- Include before-state guards.
- Provide a rollback procedure.
- Validate on an isolated test database first.
- Rehearse application and rollback.
- Confirm repeat execution is safe.
- Verify a current recoverable DEV backup.
- Apply only the approved corrections to DEV transactionally.
- Re-read affected records independently after application.
- Verify affected public pages and related queries.
- Confirm no unrelated rows changed.

Stop the affected repair if identities, expected counts or source
evidence disagree.

Continue other independent approved work.

Prepare a separate future production repair packet where necessary.

Do not execute that production packet.

6. ISSUE-406 — SITE-WIDE KEYBOARD ACCESSIBILITY

Investigate the sticky header and Classic mobile tab bar obscuring
keyboard-focused elements.

Trace the responsible shared layout, scrolling, CSS and focus
management behaviour.

Resolve the root cause across applicable designs and routes.

Acceptance requirements:

- Keyboard focus remains visible below sticky headers.
- Keyboard focus remains visible above fixed bottom navigation.
- Forward and reverse keyboard navigation work correctly.
- Existing pinned table columns continue to work.
- Nested scroll containers remain usable.
- Skip links and anchor navigation remain functional.
- Focus is not unnecessarily stolen or moved.
- Pointer and touch scrolling remain unaffected.
- Reduced-motion preferences remain respected.
- Existing design appearance is preserved.

Investigate whether the previously recorded initial hydration focus
limitation on large Club Archive pages shares the same cause.

Resolve it within scope if practical.

Cover representative routes including:

- Home
- Players
- Player profiles
- Clubs
- Matches
- Search
- Draft
- Records
- Hall of Fame
- Grid Solver
- AFLW
- Error and not-found pages

Test Classic, Footy Record, Stats Desk and Club Archive using
isolated builds.

Include representative widths of 360, 390, 430, 768, 1024 and
1440 px, with appropriate light and dark coverage.

Include keyboard-only navigation, reverse navigation, zoom or
reflow checks and interaction with pinned table cells.

Use existing browser tooling and regression suites where possible.

Record browser coverage accurately.

7. VALIDATION AND REVIEW

Run focused tests during implementation.

Then perform consolidated validation covering:

- Data repair correctness and rollback.
- Identity and historical record preservation.
- Hall of Fame rendering.
- Search alias behaviour where changed.
- Keyboard focus visibility.
- Existing sticky-column regressions.
- Typecheck and lint baseline.
- Relevant unit and integration tests.
- Linux production-mode builds.
- All four designs.
- Release and design-selection safeguards.

Perform a focused independent review of the combined candidate,
including the database repair logic.

Resolve material findings before application or deployment.

Do not weaken existing tests.

8. MERGE AND DEV DEPLOYMENT

Create logically separated commits for data repairs,
presentation changes, accessibility changes and records.

Create and merge the appropriate reviewed PRs.

Perform one consolidated normal DEV application deployment using
the established release process.

Coordinate data repairs and application changes in an order that
preserves compatibility and rollback capability.

Verify:

- Exact deployed revision.
- Backup and rollback availability.
- Health checks.
- All four workers serving Classic.
- Stored design selection unchanged.
- All three alternative designs remain READY.
- Targeted corrected historical records.
- Targeted keyboard accessibility behaviour.
- Admin 21 remains disabled.
- No unexpected changes.

Do not activate another design or commence ISSUE-405.

9. RECORDS AND CLEANUP

Update:

- issues.md
- IssuesIndex.md
- CHANGELOG.md
- Appropriate issue evidence and repair documentation.
- Future production repair requirements.

Resolve ISSUE-404 and ISSUE-406 independently only when their
actual requirements are satisfied.

Where historical production corrections remain necessary, explicitly
record their pending status and ensure they have a tracked home.

Archive required evidence and verify checksums.

Confirm all dependent workers and processes have finished before
removing temporary workspaces.

Complete the final records PR and merge.

10. EXECUTION EFFICIENCY

Continue through the authorised work without repeated routine
approval requests.

Batch related fixes and validation.

Reuse established evidence.

Do not run another complete ISSUE-388 visual campaign.

If one repair is blocked, continue all remaining independent work.

Do not spend time producing multiple proposals when the correction
is already explicitly authorised and its conditions are met.

11. FINAL REPORT

Provide:

- ISSUE-404 decision-by-decision results.
- Josh Carr and Josh Fraser source, DEV and production comparison.
- Exact DEV data changes and row counts.
- Repair and rollback verification.
- Future production corrections required.
- ISSUE-406 before-and-after accessibility results.
- Validation totals and review findings.
- PR numbers and merge revisions.
- DEV deployment and rollback identity.
- Cleanup results.
- Remaining open issues, grouped by severity and priority.
- Recommended next development or release task.

Do not commence production deployment or design activation.

Begin now.

---

## Pre-launch actions by the main session (20 Dec 2026)

1. **Baseline verified:** `git fetch origin`; `origin/main` = `e042beca` (Merge PR #82), its parent chain `d756db9d`, `9393220a` (Merge PR #81).
2. **Section 1 cleanup DONE.** Checks: the worktree `D:/dev/afldb-shared-fixes-20261219` was registered at `d756db9d` on branch
   `claude/shared-fixes-20261219`; `git merge-base --is-ancestor claude/shared-fixes-20261219 origin/main` true (no commit ahead of
   origin/main); `git status` showed no tracked modification and no untracked file, only ignored material (`.next/`, `.phaneslight/registry/`
   17 generated files, `.phaneslight/returns/` 20 files, `reports/` 762 files, `__pycache__`, `next-env.d.ts`, `tsconfig.tsbuildinfo`); no
   `.codex/` in that worktree; archive `D:\afldb-retained\shared-fixes-20261219\` `sha256sum -c SHA256SUMS` 3/3 OK; file counts match the
   archive (`reports/` 762 = `ui-evidence-2026-12-19-shared-fixes.tgz` 762; returns 20 = `returns-shared-fixes-20261219.tgz` 20; no local
   file newer than its archive); no process command line referenced the workspace (only the probe itself). Removal: the `node_modules`
   junction removed first with `cmd /c rmdir` (target `D:\dev\afldb\node_modules` confirmed intact afterwards), then `git worktree remove`
   (no `--force`), `git branch -d claude/shared-fixes-20261219` (was `d756db9d`), `git push origin --delete claude/shared-fixes-20261219`.
   The ISSUE-388 worktree `D:\dev\afldb-issue-388` (branch `claude/issue-388-p6`) and all external archives are retained.
3. **Run worktree:** `npm run worktree:bootstrap` refused twice ("must run from the primary main checkout"; the primary checkout
   `D:\dev\afldb` is on an unrelated branch and was not switched). Created instead with `git worktree add -b claude/issue-404-406
   D:/dev/afldb-issue-404 origin/main` from `D:\dev\afldb-main` (fast-forwarded to `e042beca` first). `node_modules` is a junction to
   `D:\dev\afldb\node_modules` (identical `package-lock.json` hash `984b44221f8f7256…`). No `.env` in the worktree.

## Owner decisions after launch

- **20 Dec 2026, coach-list presentation (plan §1 "Presentation (F-R3v-y-04 PRES)"), relayed by the main session to the
  orchestrator, verbatim:** "approved, show "not recorded" instead of 0". Effect: where a coach has no match-assignment rows,
  the coach list shows "not recorded" instead of 0 in Classic and the three designs; no counted total changes; the "people have
  coached a match" sentence is adjusted only as far as needed to stay true.
- **21 Dec 2026, answer to plan-review finding S0-01 (override actor), relayed by the main session, verbatim:**
  "Approve Option 1 — dedicated disabled attribution-only actor.- Follow the established ISSUE-235/237 pattern.- Use a descriptive,
  reusable system identity for automated data corrections.- Use the minimum role permitted by the existing schema and override
  mechanism. Use super_admin only if required by the established implementation.- Create it disabled, without usable credentials, TOTP
  or active sessions.- Verify that authentication and password recovery cannot inadvertently enable access.- Ensure creation is
  idempotent and existing identities are never silently repurposed.- Record the actor's purpose and ID in the repair evidence.-
  Preserve individual override reasons, source references and issue IDs.- Leave admin 21 and all existing administrator accounts
  untouched.- Include equivalent guarded creation in the unexecuted production packet.- Do not execute any production
  writes.Proceed with all remaining previously authorised work."
  (Option 1 as put to the owner: one dedicated attribution-only `auth_users` account on DEV, no password, no TOTP, disabled at
  creation, ISSUE-235/237 pattern; admin 21 untouched; the production packet carries the same guarded creation, not executed.)
- **21 Dec 2026, Peter Hudson career (decision E, hall_of_fame id 87 / hof:87), relayed by the main session, verbatim:**
  "approved, keep Hudson's other career ranges unchanged". Effect: the only change is adding 1977 to the Hawthorn stint as a
  separate period; the New Norfolk and Glenorchy ranges and their order stay as stored (expected
  '1967-1974, 1977, 1963-1966, 1975-1976, 1978-1979, 1981'); no other Hall of Fame career string is re-sorted.
