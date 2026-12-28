# ISSUE-446: the old release answered again inside a restart (stream cluster, c1228)

Files changed: `deploy/server-cluster.mjs`, `tests/deploy-release.test.ts`, `docs/deployment.md` section 5. No migration, no unit or proxy change.

## Cause, reproduced
Next's signal handler closes the server and calls `process.exit(143)` (130 on SIGINT). The primary took only an exit *by signal* for a stop, so each worker
that ended was forked again after 1 s, 2 s and 4 s, until the primary left 5 s after the signal. The rehearsal shows the same shape as the DEV restart of 27 December.

| Question (owner section 12) | Finding |
|---|---|
| Deployment sequence | build, verify, `promote` (moves `current`), SIGTERM to the primary, wait for a new MainPID, readiness, `status --expect` |
| Which tree does a worker forked during the stop load? | The old one: the primary's directory was resolved when it started. Its answers named the old build after `current` had moved |
| SIGTERM to the primary, or `systemctl restart` | The same path: with `KillMode=mixed` systemd also signals only the primary. `systemctl restart` skips `RestartSec=5` |
| Can two revisions take writes at once? | No. In 58 restarts the old build never answered after the first answer of the new one: one process owns the port and systemd starts the next only after it has gone |
| Did the old release take writes during the stop? | Yes: about 34 of the test's writes in each uncorrected restart, all answered 200 and all in the database. They ran old code on the current schema, as before the signal |
| Old answers after acceptance | None in 58 restarts. `status --expect` checks the process's directory, the new build's manifest (200) and the old one's (404) |
| Could a check be fooled? | A `/api/health` read by hand could: the returning old build answers it 200. The deployment tool waits for the new MainPID first |
| Caddy | 502 at once while the port is closed. A 30 s health check that falls into the gap keeps it at 503 until the next one: 17 of 58 restarts, 34 to 39 s away |

**Operational risk: low.** No lost or doubled write and no mixed service was seen. The cost was a longer restart and a few seconds of old answers.

## Correction
1. The primary knows that it is stopping: no fork, a waiting re-fork is cancelled, exit 0 with the last worker, SIGKILL after the same 5 s as before. A second signal is ignored.
2. A stopping worker answers with `Connection: close` and closes connections as they fall idle. The first rehearsal showed the need: with step 1 alone, a connection that
   Caddy was using kept the old release answering through Caddy for 5 s, and every other client refused (run 1 row 27, run 2 row 8).
3. A worker ended by a signal while the primary is serving is now replaced. Before, a worker that died of a SIGTERM or SIGINT itself was not.

## Restart rehearsal
Two real production builds (copies of DEV releases `8a308a86a2b8` and `ef78be21cfed`; only the supervisor file and its manifest line differ), a transient systemd *user* unit with the
installed `Restart`, `RestartSec`, `KillMode` and start limit, 4 workers, own PostgreSQL with an empty migrated schema, own Caddy with the repository's `reverse_proxy` settings. The links
were moved by `release.mjs promote` and `rollback` (host state from a fixture), the process restarted by sync-dev's own `afldb_rr_restart` or `systemctl restart`. Polled every 50 ms; a write
every 100 ms. All rows: [results.txt](results.txt); script: [rehearse.mjs](rehearse.mjs).

| Supervisor that stops | Restart | n | First refusal to first new answer | Of it unanswered | Old release came back |
|---|---|---|---|---|---|
| before | SIGTERM to the primary | 7 | 10.5 to 10.8 s | 7.0 to 7.3 s | 7 of 7, about 3.5 s |
| before | `systemctl restart` | 5 | 5.5 to 5.6 s | 2.0 to 2.1 s | 5 of 5, about 3.5 s |
| corrected (final) | SIGTERM to the primary | 12 | 5.6 to 5.7 s | the same | 0 of 12 |
| corrected (final) | `systemctl restart` | 4 | 0.56 to 0.61 s | the same | 0 of 4 |

All 58 restarts (30 and 28): `status --expect` PASS, 4 of 4 workers on the target build, no answered write missing, no old answer after acceptance. Half of the final 16 were rollbacks.
Column `reforksAnnounced` counts log lines; the last one of a stop was usually announced for 8 s and never happened.

## The first deployment that carries this
The old supervisor stops it, so that one restart looks as before (10 mixed-pair restarts, 5 of them from old to corrected: 10.5 to 10.7 s). On DEV expect: refused about 1.5 s, the **old** build for
about 3.5 s, refused for about 5.5 s, then the new build only. Old answers in that window are not a failed deployment; an old answer after the first new one would be. The next restart is the first clean one.
A rollback to a release without the change is stopped cleanly by the corrected supervisor; the restart after it is not.

## Tests (streamanator, Node 22.23.2)
`tests/deploy-release.test.ts`: 9 tests with the real supervisor and a stub server (SIGTERM, SIGINT, repeated signals with a request in progress, kept-alive connection, stop during boot, ignored signal,
crash during the stop, back-off and ordinal, crash loop). At `b37d3516`: 142 passed, 0 failed, 0 skipped, exit 0. Against the uncorrected file the 7 tests of the first commit failed (7 of 7); against
the first correction alone the kept-alive test failed and the other 8 passed. The Linux-only tests do not run on Windows.

## Limits
Not run: DEV's or production's installed service, production's 2 workers, a real browser load, a build of this branch through the release route. A request that needs more than 5 s after the signal is still cut, as before.
