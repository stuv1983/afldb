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

## 2. Deviations

- The host's disk was saturated. `fsync` was turned **off** on these disposable clusters, on cluster A in the middle of the first rebuild of X1 (arm N, block 1). Block 1's
  rebuild **times** are therefore not comparable and are not used.
- X1 block 3 and all of X3 were **not run**, because the owner asked for less usage. So the rebuild time rests on one pair, and the registered three-pair test was not completed.
- X4's `before` state is an artificial reset of every `match_id`, the same preparation as `tools/dev/prepare-brownlow-clean-clone.ts` without its `ANALYZE`.

## 3. Results

Tables: [results/analysis.md](results/analysis.md), raw events beside it, made by `tools/analyse440.py`.

- **Cause.** The importers connect as `afldb_import`, which owns no table. PostgreSQL 16 lets only the table owner, the database owner or a superuser analyze a table; otherwise it
  skips it with a warning (SQLSTATE 01000) and reports success. No importer shows server messages.
- **Callers (X0, X1).** DraftGuru, awards, Brownlow season and derived: 17 statements, 17 skipped, nothing in their output. A full rebuild sends 24
  and all 24 are skipped: 0 of 47 non-empty tables had statistics at the end with autovacuum off; 18 with the effective variant. By reading only: `import_legacy_afl.py` (retired path) and
  `tools/aflw/load_staging.py` use the same role. `ANALYZE pg_ctx` in `rebuild_derived.py` works: it is the session's own temporary table. No rebuild stage depends on the step: both arms passed 91 checks.
  **One exception:** `db:test:rebuild --allow-owner-import-dsn` runs the importers as the table owner, so there the calls did work and 18 tables now wait for autovacuum. The effective variant of X1 approximates that case; no material difference.
- **Rebuild time (X1, one valid pair):** 767 s against 737 s with an effective step, 4 % (threshold 10 %).
- **Queries straight after a rebuild (X1, 2 blocks):** no material item. An effective step would not replace the `VACUUM (ANALYZE)` of `docs/testing.md`: matching 24 names still took about a second, because the pending
  index list remains (ISSUE-436).
- **Routine re-import (X2, 5 blocks):** 49 items, 0 material differences in either direction. Autovacuum had analyzed every due table 16 to 17 s after it was turned on (with `fsync` off).
- **ISSUE-427:** its fix does not depend on statistics, and this step ran after that import's commit, so it could not have helped the import that hung. X3 was not run.
- **Timing failures:** the known ones come from copies taken before autovacuum (ISSUE-436) and from disk load. None was traced to this step.
- **Brownlow round-vote plan (X4, 3 blocks), the one place it matters.** `refreshBackfillStatistics` is skipped in the same way when the caller is `afldb_import`, the role that
  `tools/v2/brownlow-season-attach.ts` documents. After a bulk change of `match_id`:

| Scope | as `afldb_import` | as `afldb_owner` |
|---|---|---|
| One season | 148, 167, 156 s | 0.6 s each |
| All seasons | stopped at 300 s, 3 of 3 | 4.6 to 5.4 s |

  The one-season result is identical (same digest): slow, not wrong. Normal use of the attachment tool was not reproduced.

## 4. Decision and change

**Removed**, not made effective: no material benefit was measured, and making it work needs a new grant or an owner credential in the importers. The comments now say that autovacuum owns statistics.
Two tests hold it: no Python tool may analyze anything but its own temporary table (DB-free), and `afldb_import` owns no table (integration). For X4 only the comments were corrected; the query was not changed.

After the change (`6ab7ada0`, Node 22, streamanator): derived, awards (2 groups), Brownlow season and DraftGuru imports each exit 0 with no refusal logged; `privileges.test.ts` 47 passed / 0 failed / 0 skipped, exit 0;
full DB-free suite 15,249 / 0 / 23, exit 0; typecheck and lint gate exit 0. No full rebuild and no full integration suite was run on the changed code.
