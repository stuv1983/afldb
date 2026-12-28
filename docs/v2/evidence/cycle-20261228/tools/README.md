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

