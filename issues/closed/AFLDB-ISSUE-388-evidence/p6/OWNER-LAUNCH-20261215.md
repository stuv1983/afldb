# ISSUE-388 P6 — owner launch instructions (15 Dec 2026, verbatim)

Recorded by the main session. The owner's message, verbatim:

```text
Continue AFLDB-ISSUE-388 with Phase 6 (P6).

P5 is closed. Do not repeat completed P5 work.

STARTING STATE

- Worktree: D:\dev\afldb-issue-388
- Expected main: 1d819a91
- DEV release: 574948f840c4-758OdT0rsI-9Lkq81Mgil
- DEV serves Classic.
- Admin 21 is disabled.
- PR #69 and PR #70 are merged.
- Production is excluded.

Read AGENTS.md and the relevant ISSUE-388 records.

Start with:
- issues/open/AFLDB-ISSUE-388.md
- Section 7j final resume point
- Section 4 P6 scope
- P5 execution plan and launch brief as templates

Verify the starting state and create a dedicated P6 branch
from the verified current main without disturbing unrelated
local files.

PHASE 1 — PLANNING

Draft:
- documentation/plans/PLAN-issue388-p6-execution.md
- documentation/plans/PLAN-issue388-p6-launch-brief.md

Update the issue plan, ledger, index and plans index as
appropriate.

Define measurable acceptance criteria, implementation stages,
validation requirements, evidence retention, rollback,
command authority and owner decision gates.

Conduct an independent launch review before implementation.
Resolve material findings and verify the revised plan.

P6 SCOPE

Complete all three designs:

- Footy Record
- Stats Desk
- Club Archive

Cover:
- /aflw and all nine child routes
- /about
- /privacy
- Not-found pages
- Error pages (CSS-only boundary)

Verify the actual route inventory against the issue plan.

Preserve existing application behaviour, search functionality,
data semantics, accessibility, authentication and permissions.

Classic must remain unchanged except for explicitly approved
and documented differences.

Keep /beta Classic throughout.

OWNER DECISIONS

1. COMMAND AUTHORITY

I authorise scoped repository inspection, editing, Git
operations, builds, tests, browser validation, isolated DEV
workspaces, evidence collection, push, PR creation, guarded
merge and DEV deployment under the reviewed execution plan.

Use the established deployment and rollback procedures.

No production access or changes.

2. ADMIN 21

I approve temporary use of Admin 21 for required signed-in
P6 testing, subject to the established account-management
procedure and owner-controlled reactivation where required.

Verify its actual status before relying on it.

Do not alter its permissions or access level.

Require deactivation and a verified session census before
P6 exit. Preserve audit history.

3. EXECUTION AUTHORITY

After a successful launch review, proceed autonomously
through implementation, testing, remediation, evidence,
independent closure review, push, PR, merge and DEV deployment
while retaining Classic as the active DEV design.

Readiness switches and DEV live switches each require
separate explicit owner approval per design.

Do not combine these switches into the general deployment
approval.

4. EXECUTION EFFICIENCY

Adopt the following measures to avoid the repeated delays
experienced during P5.

- Establish acceptance criteria before implementation.
- Pre-approve routine design-scoped CSS remediation that
  preserves the agreed scope and behaviour.
- Permit targeted re-captures for demonstrably isolated
  changes with documented evidence admissibility.
- Retain valid existing evidence across unchanged areas.
- Combine overlapping review stages where practical.
- Retain independent launch and final closure reviews.
- Resolve routine findings autonomously.
- Batch genuine owner decisions wherever practical.

Do not weaken acceptance standards to reduce execution time.

VISUAL AND RESPONSIVE ACCEPTANCE

360px is the minimum supported viewport.

Validate at:
- 360px
- 390px
- 760px and 761px where responsive rules change
- 834px
- 1440px

Include light and dark mode, with representative content,
empty states, long names, missing data, historical records
and error conditions.

Verify:
- No unintended page-level horizontal scrolling.
- No clipped headings, captions, controls or placeholders.
- No inaccessible table content.
- Row identity remains available during horizontal scrolling.
- Pinned columns remain readable and visually distinct.
- Long descriptive text wraps appropriately.
- Search placeholders maintain at least 12px font size
  and 4px usable clearance.
- Placeholder measurements account for actual browser
  reserved space, including native clear buttons.
- Keyboard navigation and focus remain functional.
- Missing data retains its correct meaning.
- Visual evidence includes actual scrolled states.
- Automated checks are backed by direct screenshot review.

Preserve the lessons and regression coverage from P5,
particularly C-012, F-M7-01 and F-V5b-02.

AFLW DATA INTEGRITY

Preserve existing AFLW-specific behaviour, season modelling,
historical identities, competition boundaries, statistics
availability and missing-data semantics.

Do not introduce men's competition assumptions into AFLW
designs.

Do not modify databases, importers, search semantics or
historical data as part of visual implementation without
separate approval.

KNOWN OUTSTANDING WORK

Keep ISSUE-394 through ISSUE-397 and the earlier-phase
360px retrospective review tracked separately.

Do not silently expand P6 to resolve these issues.

Where an existing defect directly prevents P6 acceptance,
document the dependency and seek a consolidated owner
decision.

DEV SAFETY

Verify backups and rollback eligibility before deployment.

Preserve the retained P5 database backup until a replacement
verified backup exists and its disposal is separately
authorised.

Never expose credentials, .env contents or authentication
tokens in evidence.

Clean up authorised temporary workspaces and tagged test
data after verification.

READINESS AND LIVE SWITCHES

Before requesting approval for each switch, provide:

- Design name and current readiness status.
- Complete route coverage.
- Outstanding defects and their severity.
- Current visual evidence.
- Regression and Classic parity results.
- Exact switch procedure.
- Rollback procedure.
- Expected impact on every DEV worker.
- Verification that /beta remains Classic.

After approval, prove the active design on every DEV worker
and verify rollback capability.

STOP CONDITIONS

Stop only for:

- A material scope expansion.
- An unresolved HIGH or MED defect preventing acceptance.
- A failed safety gate that cannot be resolved within scope.
- A genuine owner-controlled account action.
- Readiness or live-switch approval.
- An unexpected production or data-integrity risk.

Continue independent authorised work while awaiting any
decision where safe.

REPORTING

Provide concise milestone updates covering progress,
findings, validation and outstanding decisions.

Maintain accurate issue records, changelog entries, evidence
hashes and execution-plan state throughout.

Do not classify failed checks as passing.

Do not declare P6 complete until every applicable exit
criterion is evidenced and all mandatory owner approvals
are recorded.

Begin with planning and independent launch review now.
```

## Starting state verified by the main session (15 Dec 2026)

- `git ls-remote origin refs/heads/main` = `1d819a91d33dac269017924226993070758d2086`; worktree HEAD was detached at the same commit.
- Working tree: only the untracked `.codex/` (not ISSUE-388; left untouched).
- No `claude/issue-388-p6*` branch existed locally or on origin; `claude/issue-388-p6` was created from `1d819a91` with `git switch -c`.
- Not yet verified by the main session (left to the plan's preflight): the DEV release, Classic served on DEV, admin 21 status.
