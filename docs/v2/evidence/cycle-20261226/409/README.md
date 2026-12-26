# AFLDB-ISSUE-409: the 2026 coach assignments were written to shared DEV (26 December 2026 AEDT)

**Outcome: `COMMITTED_VERIFIED`, exit 0, one run.** The owner approved the packet
[`APPROVAL-PACKET.md`](../../cycle-20261224b/data/409/APPROVAL-PACKET.md) in writing ([verbatim](OWNER-APPROVAL.md)). The coordinator ran it as printed.
No rollback was needed. No timer, service or existing row was changed. Production was not contacted.

| Step (UTC, 25 Dec) | Result |
|---|---|
| Scripts at `cf34d812`; ceremony code at `5ef8bff7`; `core.tar` | the three pinned SHA-256 values, the revision and the archive hash all matched ([prep](results/01-prep.txt)) |
| 20:26:39 `capture` | target OID 202860, system identifier 7673872117032104869, ledger 120; fingerprint equal before and after the dump; dump SHA-256 `8dff6c08…65955f` |
| 20:26:52 `verify` | private restore exit 0, 18 table counts equal, ledger 120 |
| 20:27:54 `plan` | `a3428dbf…4b553d`; 436 rows, 218 matches, new-rows digest exactly the approved `4e7ca699…2e808`; stored 32,045 / 386 / 218 / 17; all 20 coach totals as in the packet |
| 20:28:25 `state` | `BASELINE` ([log](results/02-readonly.txt)) |
| 20:28:52 `approve`, 20:28:53 `apply` | `COMMITTED_VERIFIED`, exit 0; serving release `a654b3836a3d-mDnU2GK8vzyCLKgdwG1p2` ([log](results/03-apply.txt)) |
| 20:29:59 `state … present` | `PLANNED RESULT PRESENT` |

**Independent check** ([script](independent-check.py), [output](results/05-independent.txt)); it uses none of the ceremony's code. It compared DEV, read-only,
with the plan's row list and with the private copy restored from the dump taken before the write:

- the 436 stored 2026 rows equal the plan's rows exactly: 218 matches, two sides each, one new batch (id 202);
- DEV's `match_coaches` minus the copy is exactly those 436 rows; no earlier row is missing or changed;
- `coaches`, `matches`, `data_overrides`, `data_issues` and `data_edits` are identical in content;
- the 308-line database fingerprint differs in three lines only: `match_coaches` 32,045 to 32,481, `import_batches` 134 to 135, and the sequences.

The first run of that script reported four tables as different. Cause: the two servers print timestamps in different time zones. With both sessions in UTC they are identical.

**Pages on DEV** (HTTP GET only, by the documented DEV smoke method):

| Page | Expected | Seen |
|---|---|---|
| `/coaches/josh-carr-243` | 23 games, 7–16–0 | as expected at 20:31Z |
| `/coaches/josh-fraser-293` | 16 games, 12–3–1, 1 final | as expected at 20:31Z |
| `/coaches` (cached up to 1 h) | Carr 2026, 23; Fraser 2026, 16 | old at 20:31Z; as expected at the second reading |
| `/clubs/port-adelaide`, `/records/coaches` (cached up to 24 h) | Carr 2026; Clarkson 472 games | old at 20:36Z; as expected at 26 Dec 13:31Z, after the DEV deployment of `ef78be21cfed-269cml85JbJifzk4IrNIR` ([capture](results/07-pages-after-deploy.txt)) |

**Kept:** on the DEV host `/mnt/ssd/afldb-409-dev` (backup, plan, approval, evidence, rollback script and its checkout); a private copy on the workstation. The exact rollback refuses by itself once anything
it depends on has changed, for example a later edit of a 2026 assignment. The whole-database restore was not authorised and not used.
