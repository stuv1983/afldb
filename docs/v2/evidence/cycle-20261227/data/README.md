# ISSUE-419 and ISSUE-426: decisions under interruption, first use (cycle 27 Dec 2026, stream data)

Nothing was written to shared DEV, no real discrepancy was decided and no birth date was changed. Production was not contacted. No migration.

## 1. The 42 passed / 1 failed page run of 26 December

**The application was right and the expectation was wrong.** The check said that after the worker is killed at the activity row, "only the activity row is missing".
PostgreSQL does not promise that.

What PostgreSQL 16 documents ([protocol flow, Termination](https://www.postgresql.org/docs/16/protocol-flow.html)): when a client disappears, "any open transaction is rolled back, not committed", but
"the backend will probably finish the query before noticing the disconnection. If the query is outside any transaction block ... then its results might be committed". By default a running
query does not look at its connection at all ([`client_connection_check_interval`](https://www.postgresql.org/docs/16/runtime-config-connection.html) = 0).

Which of the two happens is decided by what the server had received. postgres.js 3.4.9 sends an already prepared statement in one piece (Bind, Execute, Sync). A new statement with
parameters is sent in two: Parse and Describe first, the rest after the answer. A process killed while the server waits for the table lock in Parse never asked for execution.

| The client is killed while its session waits | New statement | Prepared statement |
|---|---|---|
| Autocommit INSERT, waiting for the table | not stored | **stored** |
| Autocommit INSERT, waiting at its own commit | **stored** | (same case) |
| In BEGIN ... COMMIT, waiting for the table | not stored | executed, then rolled back: not stored |
| In BEGIN ... COMMIT, COMMIT already sent | (same case) | **stored** |

## 2. Does the design keep the audit guarantee?

Yes. The required audit is the ledger row (`data_issue_adjudications`: who, why, on what evidence; migration 120: "an audit failure rolls the decision back"). It, the resolved issue and, for a birth
date, the `data_edits` row and the disputed flag are **one transaction**. The activity row (`auth_audit_log`) is a separate, later statement on another role's connection. After a kill it can be missing,
or be stored although the process was dead. It never exists without the decision, and never twice. No transaction was changed. To put it in the same transaction, `afldb_import`
would need write access to `auth_audit_log`: a migration and a wider role, for a record that repeats the ledger.

Now a repository test: `tests/integration/player-discrepancy-durability.test.ts` (34 tests), real functions, real restricted roles, SIGKILL only after the lock wait has been seen. For both
kinds, accept and reopen: killed at each write before COMMIT, inside COMMIT, and at the activity row (new and prepared); then the same decision is tried again. After every kill it checks
the whole state: no decision without its ledger row or the reverse, one open issue at most, no duplicate, no birth date written.

## 3. LOW-1 and LOW-2 of the 26 December review: fixed

| | Before | Now |
|---|---|---|
| LOW-1 | The birth-date stage had read the old date; an administrator then corrected it and accepted; the stage filed the accepted issue again (gone on the next run) | The stage reads the stored dates again after it has locked the open issues, and judges those |
| LOW-2 | A connection **reset** during COMMIT said "could not be recorded" although the decision was stored | Once COMMIT was sent, only an error answered by the server is reported as a failure. Everything else says that the outcome is not known. A refusal stays the refusal |

The stage's lock on the open issues has its own case: an acceptance that is not committed yet when the stage arrives.

Both tests fail on the old code ([controls](results/mutants.txt)).

### A new defect, found by the suite: the latest decision was chosen by text

`SELECT id::text AS id ... ORDER BY id DESC` sorts by the **output** column, so ledger decision 9 came after 10, and 99 after 100. When the decisions on one subject crossed such a number, the application took
the older one as the latest. Effect: a further acceptance of that subject was refused ("could not be recorded", from the unique index of migration 120) on every try, reopening its newest acceptance was refused
too ("a later decision has been recorded"; by reading), and the replay after a promotion read a superseded decision as the current one: it could report a newer, standing acceptance as `reopened` or `superseded` and leave its issue open.
The promotion check, which orders correctly, would have shown that. Nothing wrong could be stored: the unique index and the replay's own check on superseded decisions both refuse it. First seen as 2 failures of 32 on the rebuilt base; an earlier 32 of 32 on another
database had simply not crossed such a number. Now fixed in the application's query and in three queries of the replay tool, by naming the table's column (no migration). A test
moves the id sequence to the boundary on purpose, for both kinds, and puts it back. **The release DEV served on 27 December (`ef78be21`) has the defect**; the first use makes decisions 1 to 3 and is not affected. The frozen candidate
`3439bb3f` does not contain this code.

**Noted, not changed.** When the server closes the connection in the middle of a transaction, postgres.js 3.4.9 still writes its ROLLBACK to the closed socket and throws outside every promise. Next logs
it (`router-server.js`) and the page answers correctly; a command-line tool would end there, with nothing stored. It affects every transaction in the application, not this page alone.
The two legacy birth-date passes still use the dates they read at the start; they cannot run on a rebuilt database (no `legacy_player_id`).

## 4. First use on DEV

[`419/FIRST-USE-DEV.md`](419/FIRST-USE-DEV.md): three commands (`prepare`, `run`, `after`) and one decision, instead of seven. The script now compares the dry run and the counts with the expected
figures itself. DEV, read-only, 26 Dec 20:50Z, release `ef78be21`: the 26 December checks pass (the script now refuses that release: it lacks this cycle's fixes); 0 issues, 0 decisions ([`results/dev-readonly.txt`](results/dev-readonly.txt)).
Rehearsed from its own code blocks on a private restore of a fresh DEV dump: [`results/standin.txt`](results/standin.txt).

## 5. ISSUE-426

- **Preservation holds.** On DEV: 0 rows, 0 players with a legacy id, so nothing to preserve. The register pass keeps an adjudication while its evidence is unchanged (integration tests, section 6). The export
  tool was run again on synthetic rows (section 4's rehearsal).
- **No migration-free correction is left.** A decision of this type cannot be carried across a promotion without a ledger type (a migration) or a new meaning for existing ledger evidence, and after the
  first promotion nothing can file the type. The promotion check already refuses to lose a decision silently and warns with the counts.
- **Outstanding, unchanged:** the production count and export before the first promotion ([procedure](../../cycle-20261224b/data/426/PRESERVATION-PROCEDURE.md)), on separate owner approval.

## 6. Checks

Code revision `568b8e38`, host streamanator, Node 22, unless stated. Only documents changed after it.

| Check | Result |
|---|---|
| `player-discrepancy-durability` | 34 passed, 0 failed, exit 0. Before the ordering fix (`ae0c8917`): 30 passed, 2 failed, exit 1 |
| `dob-enrichment-issues` | 39 passed, exit 0, alone in a heavy slot. First run (`ae0c8917`) under disk load: 36 passed, 3 failed: two 30 s timeouts and what followed them |
| Full DB-free suite | 15,245 passed, 2 failed, 25 skipped, exit 1. Both failures came from the test checkout: its snapshot files were links, which the tools refuse. With real files the two test files: 208 passed, exit 0. The full suite was not run again |
| Typecheck; lint gate | exit 0; exit 0 (existing debt 338, unchanged) |
| Old code against the new tests | every control fails as intended |
| The real page, production build | 43 passed, 0 failed. The worker killed at the activity row left one activity row, a permitted outcome. The first attempt did not start: its build hit the 5 s statement timeout on one player page under disk load |
| First use, reopen, refusals, rollback and back; ISSUE-426 export and verify on synthetic rows | all as the procedure says, on a private restore of a DEV dump (`fsync` off there). The page was the build DEV served, `ef78be21`; the checkout, and so the stage, was `568b8e38` |

**Not run:** the 26 December killed-writers script (`d-kill.mts`), `draftguru-import`, `privileges` and `release-gates` on a populated base.
Results: [`durability`](results/durability.txt), [`checks`](results/checks.txt), [`page`](results/page.txt), [`standin`](results/standin.txt), [`mutants`](results/mutants.txt), [`dob run 1`](results/dob-enrichment-run1.txt).

## 7. After the review (27 December)

Main merged up to `0d25c92c`. Streamanator; all output in [`review-fixes`](results/review-fixes.txt).

| Check | Result |
|---|---|
| Durability suite twice on ONE database (`451818f5`) | 34 passed, 34 passed. The ledger sequence went 1, 37, 74: it is put back after the digit test |
| Durability suite on its own copy, the per-file mode of `test:integration:all` (`75173717`) | 34 passed, exit 0 |
| `dob-enrichment-issues` (`aae00045`) | 40 passed, exit 0 |
| Control: the stage without its lock on the open issues | only the new case fails: the accepted issue is filed again, against `1990-01-01` |
| `player-link-mutations`; typecheck; lint gate | 222 passed; exit 0; exit 0 |
| `integration-suites` (`75173717`) | 40 passed on `83dab04b`; then 39 passed, 1 failed by its 30 s limit under disk load; alone again: exit 0 |
| First use and rollback, the revised page and script (`451818f5`) | as the page says, now also: a wrong or missing release id refused, a settle job waited for or refused, a failed settle unit noted, the site started again after the way back |

Three attempts at the lock test did not prove the lock. The first could not see the wait. The second passed without the lock, because a player's first evidence row already waits for the player. The third starts from existing evidence, as every
run after the first does. The suite was also first registered in the profile `schema-only`, where it failed (11 failed, 16 skipped): it needs two `sources` rows. It is now in `tier-p` and `seeded`. **Not run:** those two whole profiles.
