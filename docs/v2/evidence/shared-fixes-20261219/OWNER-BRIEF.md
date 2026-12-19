<!-- Owner instruction for the shared-fixes run of 19 December 2026, recorded verbatim. Authority record; do not edit. -->
# Owner brief, shared application fixes run (19 December 2026), verbatim

Baseline verified by the main session before launch (19 Dec 2026, read-only): `origin/main` = `40a24823`; DEV
`/home/arm/afldb-releases/current` = `releases/c0696402165f-6JMvTHwB5DFXw-6e6Zp4c`, `previous` =
`releases/8cac2953a4a6-lGt3nUklaZtsbW2xsln5s`; `/api/health` ok (database ok); `afldb.service` active; backups
`/home/arm/backups/afldb-i388-p6-dev-20261218T201327Z` and `…-20261219T090224Z` present; `/mnt/ssd` 49% used.
Worktree `D:\dev\afldb-shared-fixes-20261219`, branch `claude/shared-fixes-20261219` from `40a24823`.

---

Begin a fresh development session to resolve the outstanding AFLDB
application defects identified during ISSUE-388 closeout.

ISSUE-388 is resolved and must remain closed unless genuinely
contradictory evidence emerges.

Baseline:
- PR #80 merged.
- Expected origin/main: 40a24823.
- DEV application revision: c0696402.
- Classic is the only LIVE design.
- Footy Record, Stats Desk and Club Archive are READY.
- ISSUE-405 owns future activation.
- Production remains untouched.

Verify current state before commencing.

OBJECTIVE

Investigate, implement, validate and resolve as many of the following
issues as legitimately possible in one coordinated development cycle:

- AFLDB-ISSUE-395
- AFLDB-ISSUE-396
- AFLDB-ISSUE-399
- AFLDB-ISSUE-400
- AFLDB-ISSUE-401
- AFLDB-ISSUE-403

Conduct a separate read-only assessment of AFLDB-ISSUE-404.

Avoid unnecessary approval cycles, repeated builds and individual
deployments for related defects.

AUTHORISATION

I explicitly authorise scoped shell commands, Git and GitHub
operations, SSH, Playwright MCP, repository changes, focused tests,
Linux builds, disposable test workspaces, read-only DEV database
queries, issue tracking, commits, pushes, PR creation, merges and
one consolidated normal DEV deployment.

Use an isolated development branch and workspace based on current main.

Follow existing repository, testing and deployment safeguards.

Do not:

- Access or modify production.
- Activate any new design.
- Change readiness flags or stored design selection.
- Enable admin 21 or reset credentials.
- Modify existing application data on DEV.
- Modify the protected .codex/ files.
- Remove the retained ISSUE-388 worktree or archives.
- Begin ISSUE-405 execution.
- Reopen completed ISSUE-388 work without evidence.

BATCH 1 — ERROR HANDLING AND RECOVERY

ISSUE-399 — Try again

Reproduce and identify why the existing retry mechanism does not
recover from transient failures.

Inspect the affected Next.js error boundaries, data-fetching
behaviour, caching and retry lifecycle.

Implement the smallest reliable solution.

Acceptance requirements:

- A transient failure can recover when the underlying problem clears.
- Retry performs the necessary fresh request or render.
- Persistent failures remain understandable and recoverable.
- No automatic infinite retry loops.
- No unnecessary cache invalidation.
- No exposure of internal errors or sensitive information.
- Existing navigation and user context are preserved where practical.

Test both transient and persistent failures using controlled fixtures
or isolated fault injection.

Do not introduce faults into the shared DEV service.

ISSUE-401 — Error and not-found pages

Investigate and correct:

- Saved dark theme being lost.
- Incorrect light/dark rendering.
- Missing AFLW navigation or context.
- Inconsistent navigation and design presentation.
- Accessibility and keyboard usability on affected pages.

Cover applicable route-level and global error boundaries and
not-found pages.

Maintain functional fallback rendering where application providers
or layouts are unavailable.

Verify across Classic, Footy Record, Stats Desk and Club Archive.

BATCH 2 — SHARED UI AND ACCESSIBILITY

ISSUE-395 — Footer wording

I approve correcting the shared footer so it accurately explains
missing historical statistics across all four designs.

Preferred wording, subject to actual display conventions:

"Statistics that were not recorded are shown as — or n/r, depending
on the site design. A zero indicates that the statistic was recorded
and the result was zero."

Adapt this wording if necessary to remain accurate.

Preserve NULL versus zero semantics.
Do not change underlying statistical data.

ISSUE-396 — Classic mobile presentation

I approve scoped improvements to Classic to resolve the documented
mobile usability defects.

Address:

- Player row identity when horizontally scrolling /players.
- All seven documented /search placeholder failures.
- Directly related accessibility and overflow problems.

Preserve the existing Classic visual identity.

Verify applicable mobile widths including 360, 390 and 430 px,
as well as tablet and desktop regressions.

Ensure sticky or pinned elements do not obscure text, interactive
controls or keyboard focus.

ISSUE-400 — AFLW missing club labels

Implement defensive handling for missing club names.

Never render literal "null" or "undefined" to users.

Use an appropriate contextual fallback where necessary.

Do not fabricate club identities or change historical data.

Use controlled test fixtures to prove the missing-data case even
if current DEV data contains no affected rows.

ISSUE-403 — Shared reading and accessibility defects

I approve resolving all documented sub-findings.

Apply the following product decisions:

1. Hall of Fame filters
   Remove or appropriately disable genuinely empty filter choices.
   Preserve legitimate filtering and existing URL behaviour.

2. Grid Solver
   Improve unclear labels, accessible names and instructions.
   Preserve solver logic, eligibility and generated results.

3. Compare tray
   Prevent irrelevant AFL comparison controls appearing on AFLW
   pages where comparison is unsupported.
   Preserve existing selections when navigating where practical.

4. Unfinished seasons
   Use accurate wording distinguishing an incomplete season from
   a completed historical season.
   Do not infer completion solely from the calendar year.

5. Reduced motion
   Respect prefers-reduced-motion across the affected shared
   components and designs.
   Preserve functionality and meaningful state feedback.

Read the authoritative issue entry for any additional documented
sub-findings and address those within the same scope.

RELATED MAINTENANCE

While making the approved application changes, address the small
deferred maintenance items carried into ISSUE-405 where directly
appropriate:

- C-06 stale readiness comment.
- Obsolete ISSUE-388 evidence-path comments.
- C-07 API registry regeneration, if required by repository workflow.

Record their disposition in ISSUE-405 without commencing activation
work or closing that issue.

ISSUE-404 — READ-ONLY DATA ASSESSMENT

Separately investigate:

- Hall of Fame career information.
- Incorrect separators.
- Apparent duplicate listings.
- Zero-game coaches.
- The four surnames missing apostrophes.

For each finding:

- Identify the exact affected records.
- Establish whether the problem is source data, imported data,
  identity mapping or presentation.
- Check authoritative external sources where appropriate.
- Preserve links and supporting evidence.
- Distinguish genuine defects from legitimate historical exceptions.
- Recommend precise corrections and validation requirements.

No database writes, importer changes, identity merges or historical
data corrections are authorised under ISSUE-404.

Update its investigation records and prepare a decision table for me.

Do not let this investigation delay completion of the six application
issues.

IMPLEMENTATION AND VALIDATION

Before editing, read the current issue entries and existing evidence.

Use existing regression suites wherever sensible.

Work in logical commits grouped by issue or shared root cause.

Run focused checks during development, followed by consolidated
validation of the final candidate.

Validation must cover applicable:

- Unit and integration tests.
- Production-mode Linux build.
- Error recovery.
- Error and not-found pages.
- AFL and AFLW context.
- Light and dark themes.
- Mobile and desktop layouts.
- Keyboard navigation and focus visibility.
- Reduced-motion preferences.
- Missing-data handling.
- All four site designs.
- Existing release and design-selection safeguards.

Use isolated Linux workspaces and appropriate test databases.

Reuse valid ISSUE-388 tooling and evidence where applicable.

Do not repeat the entire P6 visual campaign unless the actual
changes justify it.

Investigate regressions caused by this work and fix them before
merging.

Do not weaken tests, hide failures or silently accept new exceptions.

REVIEW AND DEPLOYMENT

Perform a focused independent review of the combined candidate
before merging.

Resolve material findings within scope.

Create the appropriate PR or PRs, verify their contents and reviewed
heads, and merge once validation supports doing so.

Perform one consolidated DEV deployment using the established
release tooling and recovery safeguards.

Confirm:

- Exact deployed revision and release identity.
- Backup and rollback availability.
- Successful health checks.
- All four workers serving Classic.
- Stored design selection remains classic.
- All three alternative designs remain READY.
- No administrator account changes.
- No unexpected data changes.
- Targeted post-deployment checks pass.

Private-build validation of alternative designs remains separate
from shared DEV activation.

CLEANUP

Remove temporary resources only after confirming and recording that
every dependent worker, browser, test and process has finished.

Preserve required evidence before cleanup.

Do not delete retained backups, managed releases, protected
worktrees or unrelated resources.

DOCUMENTATION AND CLOSURE

Update:

- issues.md
- IssuesIndex.md
- CHANGELOG.md
- Relevant issue plans and evidence
- ISSUE-405 maintenance references where applicable

Resolve each issue independently when its actual acceptance
requirements are met.

Keep partially resolved issues open with precise remaining actions.

Commit, push, review and merge the final records.

EXECUTION EXPECTATIONS

Continue autonomously through the authorised work.

Do not return for approval after every routine investigation, CSS
change, test, commit or deployment-preparation step.

Batch related work and avoid unnecessary rebuilds.

If one issue becomes blocked, continue the remaining independent
issues.

Stop only for a genuine owner decision, material safety concern,
contradictory requirements or work outside this authorisation.

FINAL REPORT

Provide:

1. Before-and-after status for all seven issues.
2. Root causes and implemented fixes.
3. Validation totals and remaining failures.
4. Independent review findings and dispositions.
5. PR numbers and merged revisions.
6. DEV release and rollback identity.
7. Final design readiness and live status.
8. ISSUE-404 evidence and recommended data decisions.
9. Cleanup completed.
10. Remaining open issues and recommended next task.

Do not commence production release preparation or design activation.

Begin now.
