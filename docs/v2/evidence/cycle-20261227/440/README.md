# AFLDB-ISSUE-440: the importers' `ANALYZE` has no effect

Cycle 27 December 2026, stream stats. Authority: owner instruction of this cycle, section 11 ("I approve a scoped correction where its benefit or
correctness is demonstrated"). Isolated clusters on streamanator only. No contact with production, `afldb_dev` or `afldb_test`.

## 1. Plan (committed before the first measurement)

Known beforehand: [the ISSUE-436 record](../../cycle-20261226/436/README.md) and the ISSUE-440 entry. Not measured there: each caller, a statistics step that
does take effect, and routine imports on a database that already has statistics.

**Arms.** `N`: as today, connected as `afldb_import`. `E`: the same code and connection, but the statement takes effect, because in that disposable
cluster only `afldb_import` is made a member of `afldb_owner` (a test device, not a proposal). `O`: arm N, then `ANALYZE` of the same tables as `afldb_owner`.
Autovacuum is **off** while an arm is measured, so differences are the largest the step could make; experiment X2 also times autovacuum when on.

| Experiment | What | Repeats |
|---|---|---|
| X0 | Each caller on a seeded base: server messages, `last_analyze`, `n_mod_since_analyze`, before and after | 1 per caller |
| X1 | Full rebuild, N against E: total and per-stage time, final validation, tables with statistics, then the ISSUE-436 workload | 3 pairs |
| X2 | Routine re-import on a base with statistics (DraftGuru, awards, Brownlow season, derived), N against O: workload times and plans; then autovacuum on, time until no table is due | 5 |
| X3 | DraftGuru unbridged then bridged (the ISSUE-427 state), N against E: importer times | 3 |
| X4 | Brownlow round-vote plan after its `match_id` values were reset, statistics refreshed as `afldb_import` against as `afldb_owner` (300 s limit) | 3 |

**Rule** (as in ISSUE-436): a material improvement is a factor of 2 or more in all but one block **and** a median saving of at least 100 ms, or a timeout in at
least 2 blocks that the other arm never has; for a rebuild or an importer, at least 10 % shorter in all but one block.
- X1, X2 or X3 material and autovacuum does not close the gap by itself within 15 minutes: make the step effective where the connection owns the tables.
- Otherwise: remove the calls that cannot work and correct the comments.
- X4 is judged separately, because those callers say they need the statistics inside the transaction.
