# Owner request, 2026-12-21 (verbatim): test infrastructure and regression reliability

I want the 92 failing tests, one test-runner error and incomplete
integration testing properly addressed.

Do not reopen ISSUE-388. This is a separate test infrastructure
and regression reliability task.

Do not simply record the failures as an accepted baseline.

1. PRESERVE AND RECORD THE INVESTIGATION

Recover the complete final report from afldb-worker
ab7f5459649ea3803.

Preserve the relevant evidence, including:

- Original 92 failures and one error.
- Before-and-after P6 comparison.
- Python dependency findings.
- Missing source-file findings.
- Windows-specific failures.
- Integration database findings.
- Test execution order differences.
- Exact revisions and environments tested.

Search existing open and resolved issues for matching test
infrastructure problems.

Update existing issues where appropriate or create a dedicated
tracked issue using the next available ID.

Do not classify these as application regressions without evidence.

2. AUTHORISATION

I explicitly authorise scoped shell commands, Git, GitHub,
SSH to DEV, isolated Linux workspaces, disposable databases,
dependency installation within isolated environments, source
inspection, test infrastructure changes, regression tests,
documentation updates, commits, pushes, PR creation and merging.

No production access.
No shared DEV application or database changes.
No modification of existing shared afldb_test databases.
No interference with ISSUE-350, its pending G0c check, its
workspaces or recovery evidence.

Use a fresh disposable Linux workspace on streamanator.

3. PYTHON DEPENDENCIES

Investigate the 80 failures caused by missing psycopg.

Determine:

- Which Python interpreter the tests actually invoke.
- Whether required dependencies are correctly declared.
- Whether the documented setup installs those dependencies.
- Whether tests consistently use the intended virtual environment.
- Whether fresh workspaces can reproduce the correct configuration.

Implement a reproducible dependency setup using existing project
conventions.

Do not modify global Python packages.

Verify all seven affected Python-backed suites.

4. MISSING SOURCE FILES

Investigate the six failures affecting:

- draftguru-acquisition
- fitzroy-core-import

Identify the exact required source files and their provenance.

Determine whether these are genuinely integration tests or unit
tests incorrectly relying on external gitignored data.

Where appropriate, implement small representative deterministic
fixtures for unit tests.

For tests requiring real source data, establish a documented
and reproducible integration setup.

Do not commit restricted source datasets, sensitive information
or unnecessarily large generated files.

Do not silently skip tests when required data is absent.

5. WINDOWS AND LINUX COMPATIBILITY

Investigate:

- b1a-successor-lib
- prune-not-found
- db-test-rebuild

Confirm the reported Windows-specific symlink, chmod, Bash and
source-map behaviour.

Linux remains the authoritative execution environment.

Where practical, make test harnesses portable without weakening
the behaviour being tested.

Where a test genuinely requires Linux, classify and document that
requirement explicitly.

Do not change production behaviour merely to accommodate an
unsupported Windows test environment.

6. SEEDED INTEGRATION DATABASE

This is a priority.

Investigate the existing database rebuild tooling, migration
runner, seed process and source-data requirements.

Establish how a fresh isolated integration database can be
reproduced reliably.

Use an isolated database whose name ends in _test.

Implement appropriate database identity safeguards.

Determine the minimum legitimate seed data required by the
integration suites, including:

- Clubs and historical identities.
- Organisations.
- Source records.
- Seasons.
- Players.
- Matches and statistics.
- Draft and award reference data.
- Other directly required reference records.

Prefer existing approved seed and rebuild tooling.

Do not assume a migrated empty database represents a valid
integration testing environment.

Do not copy production data without separate authorisation.

If a suitable source dataset is unavailable, identify the exact
missing files and continue independent remediation.

7. TEST ISOLATION

Investigate the two reported differences caused by test execution
order.

Establish whether tests:

- Depend on previous tests.
- Leave database records behind.
- Share mutable fixtures.
- Depend on sequence-generated IDs.
- Modify environment variables without restoring them.
- Interfere through parallel execution.

Fix confirmed isolation defects without weakening assertions.

Run affected tests individually and in different execution orders
to demonstrate deterministic behaviour.

8. FINAL VALIDATION

Run the complete database-free suite in the correctly provisioned
Linux workspace.

Run the integration suite against the isolated seeded database
where available.

Report separately:

- Passed tests.
- Failed tests.
- Skipped tests.
- Runner errors.
- Unexecuted suites.
- Missing prerequisites.
- Genuine application regressions.
- Remaining test infrastructure defects.

The objective is zero unexplained failures and zero runner errors.

Do not achieve this by deleting tests, weakening assertions,
excluding failing suites, swallowing exceptions or increasing
the accepted failure baseline.

Any remaining blocked tests must have a specific documented reason.

9. DEVELOPMENT WORKFLOW

Establish a repeatable test workflow for future development
sessions.

Document:

- Required runtime versions.
- Required Python dependencies.
- Workspace bootstrap.
- Required source files.
- Test database creation and seeding.
- Database safety checks.
- Exact database-free test command.
- Exact integration test command.
- Expected results.
- Cleanup procedure.

Where appropriate, provide a preflight command that identifies
missing dependencies and prerequisites before a lengthy test run.

The final workflow should prevent future sessions spending hours
rediscovering known environment problems.

10. CLEANUP OF THE ORIGINAL WORKER

I authorise cleanup of the original worker's resources after
preserving and verifying useful evidence:

- D:\tmp\afldb-i388-p6-winrun
- Its specifically identified associated log files.
- /mnt/ssd/afldb-i388-p6-tests-20261217T0714Z
- The worker's tests-reconcile scratchpad.

Verify exact paths, ownership, database identity and that all
dependent processes have finished.

Confirm whether the stale background-worker indicator represents
any actual remaining activity.

Do not terminate unrelated Claude, Codex, SSH or database
processes.

Do not remove unrelated workspaces or protected .codex/ files.

11. REVIEW AND COMPLETION

Perform a focused independent review of the resulting test
infrastructure and database safety controls.

Resolve material findings.

Update:

- issues.md
- IssuesIndex.md
- CHANGELOG.md where appropriate.
- Relevant testing and development documentation.

Commit, push, create reviewed PRs and merge validated changes.

No production deployment.

12. EXECUTION EXPECTATIONS

Proceed continuously through investigation, implementation,
validation and cleanup.

Do not stop after producing an assessment or proposal.

Do not wait for ISSUE-350 G0c to commence this work.

If an external dataset is unavailable, complete all independent
work before reporting that blocker.

Do not leave background agents or temporary databases running
after completion.

Provide a final before-and-after results table, issue IDs,
root causes, fixes, remaining blockers, PR numbers and storage
reclaimed.
