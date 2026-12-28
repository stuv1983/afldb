# AFLDB-ISSUE-445: test tools, and real alarms kept out of test runs

How it works: `docs/testing.md` sections 5, 9, 10 and 14. Host runs: Linux, Node 22.23.2, 28 December 2026. Workstation runs: Windows PowerShell 5.1.

## File-walking tests: measured, no limit raised
The tests that had timed out were timed on the host's SSD, before (`59b22cdb`) and after (`bfe7a5ba`), once with the page cache of the clone
dropped and once warm. Load average 5 to 6. Every test passed.

| Test | Limit | Before, cold / warm | After, cold / warm |
|---|---|---|---|
| `db-test-rebuild`: tracked AFL API data files | 30 s | 1,052 / 1,042 ms | below 150 ms |
| `db-test-rebuild`: markers in tracked source | 30 s | 1,112 / 1,452 ms | 277 / 273 ms |
| `v2-module-boundaries`: whole tree | 60 s | 1,287 / 1,262 ms | 1,165 / 1,127 ms |
| `v2-module-boundaries`: every real edge | 60 s | 1,673 / 1,632 ms | 1,047 / 1,058 ms |
| `v2-module-boundaries`: ESLint on forbidden imports (not changed) | 60 s | 2,842 / 2,750 ms | 2,755 / 2,442 ms |
| `integration-suites`: manifest contract (not changed) | 30 s | below 150 ms | below 150 ms |

Cold and warm times are alike, so the cost here is processor time, not disk. Every test is 20 times or more below its limit. The timeouts of cycle
c1227 were **not reproduced**; heavy load on the machine remains the likely cause, not proven. The changed tests now do less work, which does not
prove that they can never time out.

## An old Node
On the host's default Node 18.19.1, `npm run test:unit` started no test. Before, vitest itself exited 1; the reported "exit 0 with no tests run" was
**not reproduced**, and a wrapper that lost the code is the likely cause. Now the command refuses with exit 2 and names the reason.

## The false alarms of 27 December
Three event-log entries (ID 352) at 08:44, all `CONFIG: unusable value for remote_dir`. The program had been started by hand with a test
configuration. After all runs below the log still holds exactly these three, and no AFLDB archive task exists.

## Results
| Run | Revision | Passed / failed / skipped | Exit |
|---|---|---|---|
| Full DB-free suite, Linux | `dce98c94` | 15,518 / 6 / 24, all skips declared | 1 |
| The file of the 6 failures and five others, Linux | `4fc219b9` | 538 / 0 / 1 | 0 |
| Archive tool harness, Linux | `90e6b944` | 103 / 0 / 0 | 0 |
| Workstation harness and contracts, Windows | `4fc219b9` | 86 / 0 / 0 | 0 |
| Workstation mutants, 3 new ones on the alarm guard, Windows | before `290e5ea5` was committed, same files | 79 run, 0 survived | |
| `npm run test:proxy-links`, both repository Caddyfiles | `dce98c94` | 86 / 0 / 0; forms 12 of 12 | 0 |
| The same, SIGTERM and then SIGINT to the runner alone | `dce98c94` | 3 ports listening before, 0 after | 143, 130 |

The 6 failures were a fault of the test folder: its DraftGuru snapshot had no `parsed/` half, which the preflight did not check. It does now, and
`npm run test:unit` without that file refuses with exit 2 and names it. The full suite was not repeated after that one-entry change.

**Not run:** `test:e2e:designs`, `test:a11y`, `test:admin-components` and `test:integration:all` in full. Their verdicts were tested with made-up reports and
runners, and the skip reporter with a small Playwright project. The floor of 191 is the last measured count; 83 comes from Playwright's test list.

## Second round, after the review
The review found that `run-vitest.mjs`, reached through a junction or symlink, did nothing and exited 0: its start guard compared the typed path with the resolved
one. **46 programs** in `tools/` and `deploy/` had such a guard. All now compare the real files, and a test refuses the old form. Programs that look only at
their own file name were not affected. A workstation `Fetch` or `Watch` without `-Operational` also ended with 0 while all was well; it now does nothing and
ends with 4 every time, and `TestAlarm` names an installed task that lacks the switch.

| Run | Revision | Passed / failed / skipped | Exit |
|---|---|---|---|
| Reviewer's full DB-free suite, Linux | `fdef08b5` | 15,524 / 0 / 24 | 0 |
| Reviewer's `test:e2e:designs --designs classic --with-a11y` | `fdef08b5` | 191 / 0 / 3; accessibility 83 / 0 / 0 | 3, partial by request |
| Reviewer's `test:admin-components` | `fdef08b5` | 10 / 0 / 0 | 0 |
| Full DB-free suite after the fixes, Linux, ladder witness not staged | `9b4c6da6` | 15,526 / 1 / 25, all skips declared by title | 1 |
| Eight files, with the failed one, after the correction and the merge with `main` | `e521073c` | 513 / 0 / 1 | 0 |
| Workstation tests, Windows | `6763ce6c` | 88 / 0 / 0 | 0 |
| All workstation mutants, Windows | `9b4c6da6` | 83 run, 0 survived | 0 |

The one failure was the generated stage map in `docs/v2/architecture.md`: it holds line numbers, which the start-guard change moved by one. It was generated again. The full suite was
not repeated after that. After the runs the event log still held the same three entries.
