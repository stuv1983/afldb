# 30 December: final validation, DEV release and closeout

This completes the cycle of [29 December](../cycle-20261229/README.md) and corrects its validation record. Production was not contacted. Candidate CAND-M `3439bb3f` is unchanged.

## Release

| Item | Value |
| --- | --- |
| Released revision | `b2ccfb52ed4871270287bcaf5be487d65ac72036` |
| Now serving | `b2ccfb52ed48-MbaNQ7-Lth4wnBFhZC7Am` |
| Rollback | `23d30c7e3fd0-gwQPzv8zsFofh_zeMyQoj` |
| Migration ledger | 120 before, 120 after |
| Design | Classic |
| Restart | 29 December, 22:12:10Z to 22:12:16Z |

One deployment was run, once, exit 0. Before it, promotion, rollback and roll forward were rehearsed, and the backup of 21:52:32Z was restored and verified.

## Validation before the release

| Suite | Revision | Passed | Failed | Skipped | Exit | Finished (UTC) |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| Integration, seeded, third attempt | `846d8e740` | 4068 | 0 | 8 | 0 | 21:08:03 |
| Integration, all 11 profiles | `846d8e740` | 8300 | 0 | 13 | 0 | 21:08:03 |
| Type check | `b2ccfb52e` | n/a | 0 | n/a | 0 | 21:17:11 |
| Lint gate (338, the baseline) | `b2ccfb52e` | n/a | 0 | n/a | 0 | 21:19:33 |
| Database-free | `b2ccfb52e` | 15587 | 0 | 24 | 0 | 21:38:43 |

Between the two revisions only five Markdown files differ. The integration, browser, accessibility and isolated restart suites were not repeated at `b2ccfb52e`; their results are those at `846d8e740`.

A first try of the gate at `b2ccfb52e` ended with exit 20. The wrapper lacked the pinned test inputs, so the database-free suite refused to start, and it called the plain lint command instead of the lint gate. The second try is in the table.

**Order.** Every suite that was required passed before the deployment. The one requirement that was not met is the cause of ISSUE-451. The owner waived it, for this one DEV release only.

### The seeded profile

Three attempts. No test, assertion or limit inside the suite was changed.

| Attempt | Result | Reason |
| --- | --- | --- |
| 1 | Interrupted, exit 143 | Most likely the outer limit of 7,200 s, which covered the preparation and two profiles. Seeded had about 40 minutes. |
| 2 | Interrupted, exit 143. 24 files finished: 16 passed, **8 failed** | The disk of the test host was about 80 % busy, most likely with other work. The outer limit ended the run. |
| 3 | **Passed**, exit 0. 100 files, 4068 / 0 / 8, in 69 min 28 s | Outer limit 16,200 s, a quiet disk. |

The timeout is resolved for this run: the profile needs about 70 minutes on a quiet host and was given too little time. A busy disk can still cause it again. The other ten results were kept; the runner checked each report against the revision and the prepared database.

## Correction: eight failed files that the record of 29 December left out

That record called attempt 2 interrupted and said that no count from it was used. It did not say that eight of the 24 finished files were marked as failed. These were failures of the test run, and they should have been reported.

| File in `tests/integration` | Tests that ran in attempt 2 | Attempt 3 (passed / failed / skipped) |
| --- | --- | --- |
| `gridley-corpus.test.ts` | all passed, 3 skipped | 1220 / 0 / 3 |
| `awards-reload-links.test.ts` | all passed | 110 / 0 / 0 |
| `import-link-races.test.ts` | all passed | 41 / 0 / 0 |
| `v2-fixture-writer.test.ts` | all passed | 119 / 0 / 0 |
| `player-discrepancy-durability.test.ts` | all passed | 34 / 0 / 0 |
| `dob-enrichment-issues.test.ts` | all passed | 40 / 0 / 0 |
| `gridley-aa-oracle.test.ts` | all passed, 1 skipped | 72 / 0 / 1 |
| `gridley-height-oracle.test.ts` | all passed, 1 skipped | 72 / 0 / 1 |

**Cause: very likely the clean-up step, not proven.** In each file every test was ticked and only the file was marked failed. After a file, the suite drops the file's own database. PostgreSQL first forces a checkpoint and waits for it, and the step has 30 s. The server's log for attempt 2, matched to the files by order and time, shows:

- `player-discrepancy-durability`, `dob-enrichment-issues`, `gridley-aa-oracle` and `gridley-height-oracle`: the forced checkpoint took 69, 41, 50 and 42 s.
- `gridley-corpus`, `awards-reload-links`, `import-link-races` and `v2-fixture-writer`: the drop had to queue behind a running checkpoint. Together the two took 99 s or more each time. The log does not hold the moment of the request, so the exact wait is not known. For `awards-reload-links` and `v2-fixture-writer` the forced checkpoint alone took 204 s and 134 s, so those two were over the limit in any case.
- Of the 16 files that passed, 13 had a wait that can be read directly: 8 to 21 s, all under the limit. Two queued behind a running checkpoint. One uses no database of its own.

The text of the eight errors is lost: the run was ended before it printed its summary.

**Resolved?** Yes for this release: all eight passed in attempt 3 with the same code, tests and limits. The weakness of the test tooling stays: a slow disk can fail a file in which every test passed.

**Effect on the release:** none found. The failures lie outside the tests' assertions, and attempt 3 ended before the deployment.

## After the release

All checks ran between 22:12Z and 23:12Z on 29 December against the release above, read-only and without an administrator session.

| Check | Result |
| --- | --- |
| Release identity, link to the current release, files of the release | Pass. The rollback release also verifies. |
| Four workers | All four answer with the new build, at the start and an hour later |
| Database, all 106 tables before and after | 0 differ. Ledger 120 |
| Accounts, sessions, invitations, audit log | Unchanged |
| Settings, live design | Unchanged, Classic |
| ISSUE-409 correction (436 coach rows of 2026) | Pass, rows equal the approved plan, five pages read |
| Career displays | 19 of 19 |
| Fixture navigation | Club links 10 of 10, fixture, season and club pages 11 of 11, club panels 18 of 18 |
| Fixture settle tool, four synthetic snapshots | Pass, no connection opened |
| Search for readers, with and without the beta claim | Pass |
| Beta gate return address | 7 of 7 and 17 of 17 |
| Focused checks of earlier corrections, including axe | 161 of 161, no violation |
| Focus rings, contrast, sideways scroll, two browsers, light and dark | Pass |
| Wide tables on a phone (season, grid solver and comparison pages) | 36 loads, all 1,688 wide tables reached and scrolled by keyboard |
| Club pages at 390 px | 76 of 76 |
| Keyboard walk, 1,809 steps in two browsers | No focused element covered |
| Browser smoke | 175 passed, 0 failed, 3 skipped, as before the release |

**Not checked:** pages behind an administrator sign-in. The fixture administration and the player link pages were checked only for the redirect to the sign-in, and the fixture rules through the application's own read-only functions. So the new attach panel in the player editor (ISSUE-447) has not been seen on DEV: **VISUAL: UNVERIFIED**. Its tests passed in isolation.

**Known, unchanged:** on DEV's proxy the one-time link pages still send the full address within the site (ISSUE-430). The prepared configuration is not installed.

## ISSUE-446: resolved

| | 28 December, old supervisor stopped | 30 December, corrected supervisor stopped |
| --- | --- | --- |
| Refused | 1.6 s, then 6.0 s | 5.859 s, once |
| Refused in total | about 7.7 s | 5.859 s |
| Old build answers again | 3.2 s | never |
| From first refusal to the new build | 10.8 s | 5.859 s |

- The poller asked every 100 ms on the host itself. It went from the old build to refused to the new build, with no other change of state.
- The journal shows the stop signal, `all workers stopped` 43 ms later, and no `restarting in`. After the start no request was answered by the old build.
- About 5 s of the gap are the fixed wait of the service manager. **The owner keeps that wait at 5 s and accepts the 5.9 s for this release.**
- Not measured: how long the proxy's own health check went on refusing after this restart. On 28 December, in isolation, that took up to about 40 s in 17 of 58 restarts. The wait of the service manager and the proxy were not changed.

## ISSUE-451: open

The cause is still unknown. The owner allowed this one DEV release without it. The exception covers no later DEV release and no production release. For those the requirement stands again. Remaining risk: a visitor may meet a delay of about 10 s on the club comparison page, or the browser gate may fail again.

## Still open

Nothing of this cycle is on production and no backup is installed. The owner's decisions on the registration rule (332), the backup policy (352) and the external review (351) are unchanged.
