# Owner request, 22 Dec 2026 (verbatim)

Continue AFLDB-ISSUE-412 through to the fullest legitimate
resolution possible.

PR #90 and the improvements to the test infrastructure are accepted.

The objective is a reproducible, trustworthy test environment
with zero unexplained failures and no unnecessary dependencies
on historical development environments.

1. BROWNLOW TEMPLATE DECISION

I do not authorise use of the retained Brownlow templates from:

/home/arm/afldb-v2-brownlowverify-20261028/xfer/

Preserve the existing ISSUE-331 quarantine decisions.

Do not open, inspect, copy, restore, hash, modify or delete the
quarantined material or its retained derivatives.

Instead, investigate how to reproduce the required test state
from clean, authorised sources.

Inspect the two affected Brownlow suites and establish:

- Exact database state required.
- Tables and relationships used.
- Required historical data.
- Required vote and eligibility scenarios.
- Whether synthetic deterministic fixtures are sufficient.
- Whether the existing clean seeded integration database can
  provide the required baseline.

Implement a clean, reproducible solution wherever possible.

Preserve the original test intent and assertion strength.

Do not substitute synthetic data for a historical parity test
where doing so would invalidate its purpose.

The goal is to remove the dependency on the retained templates
permanently.

2. REMAINING INTEGRATION FAILURES

Resolve the two Gridley tests requiring additional seed data.

Include the required data layer in the supported test workflow
and ensure preflight identifies its absence.

Investigate the persistent Gridley failure associated with
ISSUE-118.

Establish whether the failure represents:

- An application defect.
- Incorrect expected results.
- Missing reference data.
- An obsolete test assumption.

I authorise a scoped fix where the correct behaviour can be
established from authoritative evidence and existing requirements.

Update ISSUE-118 independently.

Investigate and resolve the OD-5 database-name dependency.

Preserve all database safety checks. Do not weaken the _test
database requirement or destructive-operation safeguards.

3. WINDOWS DEADLOCK TESTS

Investigate the dedicated Windows runner requirements for
settle-promotion-deadlock Phase B.

Execute the 11 tests using a fresh isolated environment if
supported without modifying shared databases or protected stores.

If the existing runner strictly requires the shared afldb_test
database, prepare a safe isolated alternative or report the
specific remaining requirement.

4. LEGACY ARCHIVE TEST

Investigate the dependency on:

D:/dev/sports_data_lab/data/afl/afl.db

Do not access unrelated projects or external databases.

Determine the original purpose and required coverage.

Where possible, replace the external dependency with a small,
authorised, reproducible test fixture that preserves the test's
original purpose.

If the test genuinely requires independent archived historical
data, document that requirement separately.

Do not delete or disable useful regression coverage.

5. NODE 26 AND WINDOWS FAILURES

Investigate the newly exposed db-test-rebuild failure under
Node 26.

Establish the supported Node versions and correct any verified
compatibility defect.

Provide a breakdown of the 122 Windows failures.

Distinguish missing dependencies, missing datasets, deliberately
Linux-specific tests and genuine cross-platform defects.

Linux remains the authoritative test environment.

Do not weaken Linux coverage to improve Windows totals.

6. REVIEW ALL SKIPPED TESTS

Reconcile the 90 skipped integration tests and 21 database-free
skips.

For each distinct group identify:

- Why it is skipped.
- Whether the prerequisite exists.
- Whether it runs elsewhere.
- Whether the skip is legitimate.
- Whether it can be eliminated safely.

Do not treat a skipped test as passing.

7. AUTHORISATION

I authorise scoped shell commands, Git, GitHub, SSH to DEV,
isolated Linux and Windows workspaces, disposable test databases,
isolated dependency installation, test infrastructure changes,
focused application fixes for confirmed ISSUE-118 defects,
regression tests, documentation, commits, pushes and PR merges.

No production access.
No application deployment.
No shared DEV database modifications.
No shared afldb_test modifications.
No access to ISSUE-331 quarantined material.
No interference with ISSUE-350 or its recovery workspaces.

8. FINAL VALIDATION

Run the corrected database-free and seeded integration suites
using the documented supported workflow.

Validate test:preflight against both complete and intentionally
incomplete isolated environments.

Confirm test isolation and reproducibility.

Report exact totals for passed, failed, skipped, blocked and
unexecuted tests.

Compare results against PR #90.

Perform a focused independent review of the final changes and
resolve material findings.

9. RECORDS AND CLEANUP

Update ISSUE-412, ISSUE-118 where applicable, issues.md,
IssuesIndex.md, CHANGELOG.md and docs/testing.md.

Resolve issues individually only when their acceptance criteria
are satisfied.

Commit, push, review and merge the completed changes.

After confirming evidence retention, merged commits, absence of
unique files and inactive consumers, I authorise removal of:

- D:\tmp\test-infra-20261221\
- D:\dev\afldb-issue-412
- The completed claude/issue-412 branch locally and remotely.

Preserve protected .codex/ files and unrelated work.

10. EXECUTION EXPECTATIONS

Continue through all authorised work without repeated routine
approval requests.

Do not stop because one legacy dependency remains unavailable.
Complete every independent fix first.

Do not leave unnecessary temporary databases or workers running.

Provide the final results, outstanding limitations, PR numbers,
issue closure decisions and remaining release risks.

Begin now.
