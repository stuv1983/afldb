# AFLDB-ISSUE-436: is VACUUM / ANALYZE after a restore or rebuild justified?

Cycle 26 December 2026, stream 436. Authority: owner instruction of this cycle, section 8 ("an evidence-based performance
investigation on disposable database copies"; "Do not introduce an operational maintenance requirement without measured
evidence. Do not change production restore behaviour."). Isolated clusters on streamanator only. No contact with
production, `afldb_dev` or `afldb_test`.

## 1. Pre-registration (committed before any measurement)

Nothing below this heading was measured when it was committed. Any later change is listed in section 2 with its reason.
Known beforehand: issue entry ISSUE-436 (three `player-matching` tests hit the 5 s limit on an unvacuumed test copy), and
a 6 s restore time in the retained backup's own verification record.

### Hypotheses

- **H1** A `pg_restore`d database has no `pg_statistic` rows until ANALYZE or autovacuum runs, so some application queries are
  planned badly. `VACUUM` adds nothing over `ANALYZE` that matters, because indexes are built after the load.
- **H2** On a restored database autovacuum closes the gap by itself within minutes.
- **H3** A rebuilt test base has rows inserted through live GIN trigram indexes (pending list), and a manual `ANALYZE` does not
  flush that list. So the documented recipe (`ANALYZE` only) leaves name matching slow and `VACUUM` is needed.
- **H4** A `CREATE DATABASE ... TEMPLATE` copy does not inherit the activity counters, so autovacuum never repairs a copy.

### Arms

**P, restored copy** (the promotion runbook's restore: `pg_restore --no-owner --no-privileges --jobs=4` into a new database, then
the privilege step). Source: the retained DEV dump of 25 Dec 2026 08:29Z (ledger 120). N = 7 blocks, each with fresh restores.

| Arm | State |
|---|---|
| PA | restored, used at once (today) |
| PB | PA + `ANALYZE` |
| PC | PA + `VACUUM (ANALYZE)` |
| PD | restored with autovacuum on, used once autovacuum has settled |

**T, test base** (`docs/testing.md` recipe: rebuild, copy, bridge import). N = 5 blocks, each with its own full rebuild, autovacuum on
during the rebuild as today.

| Arm | State |
|---|---|
| TA0 | recipe without its `ANALYZE`, copied at once |
| TA | recipe as documented (with `ANALYZE`), copied at once (today) |
| TC | recipe with `VACUUM (ANALYZE)` in place of `ANALYZE`, then copied |
| TD | wait for autovacuum to settle on the rebuilt template, then the recipe as documented |
| TE | a TA copy left for 5 minutes with autovacuum on (state only: does autovacuum touch it?) |

PA, PB and PC of one block are copies of the same restore; TA0, TA and TC of one block are copies of the same rebuild. Autovacuum
is off except during the rebuild, PD, TD and TE, so that an arm cannot change while it is measured. That makes PA and TA the
state **before** autovacuum arrives; PD and TD say how long that state lasts. "Settled" = no user table is over its autovacuum or
autoanalyze threshold and no autovacuum worker is active in that database (polled every second).

### Procedure

- Order: arms in a random order within each block (seeded, logged); PD's restore first or last by the same draw.
- Workload: real application query functions called through the application's own client as `afldb_app`, `statement_timeout`
  5 s: player search and autocomplete, player matching (one source, and a batch of 24 names), club page, player page, records,
  ladder and season, club comparison, natural-language answers, grid cells, match and advanced search, admin lists. The list is
  fixed in `tools/workload.ts` before the first measured block; an item may be replaced only because it does not run, never
  because of its time.
- Cache: **cold** = cluster stopped, its data files dropped from the page cache with `posix_fadvise(DONTNEED)`, started, one pass.
  **Warm** = 5 further passes. Each pass is a new process (new connections, no reused plans), items in random order.
- Then one `EXPLAIN (ANALYZE, BUFFERS)` pass over the captured statements, and the statistics state: `pg_stats` coverage,
  `reltuples`, `relallvisible`, `last_analyze`/`last_autoanalyze`, GIN pending pages.
- Validation duration: the integration files `player-matching` and `club-comparison` on each arm, plus `release-gates` for T.
- Step cost: wall time, backend CPU, WAL bytes, blocks read and written, size before and after.
- Settings: P uses stock values, as on DEV (`shared_buffers` 128 MB, the rest PostgreSQL 16 defaults) and as the production
  install script leaves them, with the cluster pinned to 2 CPUs. T uses the values of `tools/v2/isolated-pg.ts`, not pinned.
- Load average and the number of heavy jobs are recorded per pass. Everything runs under `heavy.sh`.

### Metrics

Per item and block: the median of the 5 warm passes, and the cold time. A timeout counts as 5,000 ms and is reported as a
timeout. Reported across blocks as median and min to max.

### Decision rule

For a step S against today's arm A, an item shows a **material improvement** when either

- A / S >= 2 in at least N-1 blocks **and** the median saving is >= 100 ms (warm or cold), or
- A times out in at least 2 blocks and S never does.

A **material regression** is the same with A and S exchanged.

- **Restored copy: justified** only if all hold: (1) at least one material improvement, or restore + step + validation is at least
  10 % shorter in N-1 blocks; (2) no material regression; (3) the state can reach users: autovacuum takes more than 15 minutes to
  settle in any block, **or** PD is itself materially worse than the step. If (1) holds and (3) does not, the result is "not
  justified as a requirement", and the benefit is reported. 15 minutes is a judgement about an operator-attended runbook with several
  steps between restore and serving; it is fixed here and is not a measurement.
- **Test base: justified** only if: a validation test fails on TA in any block and passes on TC in every block, or there is a material
  improvement; and no material regression; and the step costs at most 10 % of the rebuild time.
- **ANALYZE or VACUUM (ANALYZE):** the cheaper `ANALYZE` unless the other shows a material improvement over it.
- Conclusion: justified for both, for test bases only, or not justified.

### What this cannot show

Production hardware (2 vCPU / 4 GB, its disk) is not reproduced: pinning to 2 CPUs limits CPU only, on a different CPU, SSD and
31 GB host shared with other jobs. Production's data, settings and autovacuum timing were not read. Times here are not forecasts.

## 2. Amendments after registration

Both made before the first measured block, from code reading and a validity run that recorded row counts only:

- **A1** Arm TE is a copy of the rebuilt template with `ANALYZE` but without the bridge import. The import writes three tables, and
  those writes would themselves wake autovacuum in the copy.
- **A2** TD is built from the same rebuild as the other T arms: a raw copy is taken first, then the template is left to settle.

Made after block P1 had stopped on a harness fault (a shutdown checkpoint waited more than 60 s for the shared SSD). Two of its four
arms had run, and I had seen their numbers:

- **A3** The other jobs of this cycle saturate the SSD. In P1 a restore took 116 s (6 s on the idle host on 25 December), and validation
  tests that write timed out waiting for the disk, in the vacuumed arm too. From now on `fsync` is **on** for restores,
  rebuilds, the maintenance step and the wait for autovacuum, and **off** while queries and validation files are timed. Arms,
  metrics, thresholds and N are unchanged.
- **A4** The partial block P1 is excluded and kept in `results/aborted/`. Block P8 replaces it, so N stays 7.
- **A5** Added after blocks T1 (partly) and P2 had been read: one **exploratory** rebuild, W1, with autovacuum off throughout, arms TA0, TA and TC. In
  T1 autovacuum had already processed almost every table when the rebuild ended, so T shows how often the copy race is lost here,
  not how bad losing it is. W1 shows that worst case. It does not enter the decision rule.
- **A6** Added after reading T1, P2 and P3 (P4 to P8 and T2 to T5 not yet run). Cold passes show timeouts and multi-second values in every kind of
  arm, on items that take milliseconds warm: the disk queue of other jobs, not the database state. The registered rule is still
  applied and reported literally. Beside it, a cold-only difference is reported as **corroborated** only if the item's `EXPLAIN` also
  differs: at least twice the blocks touched (hit + read) in the worse arm, median over blocks. If the two readings give different
  conclusions, both are stated.
- **A7** Added after all P blocks had been read. The literal rule and A6 disagree on one point: `compare.averages` cold timed out in PD in 2 of 7
  blocks and never in PB (warm equal, blocks touched equal; the unanalysed arm PA is also "better" than PD there). One of those two timeouts was
  already known when A6 was written. Experiment **R10** tests it: 10 rounds, each with one cold pass of PB, PC and PD in random arm order and the same
  item order, disk pressure recorded. Fixed before it runs: the difference is **confirmed** if, over the 10 rounds, PD times out on `compare.averages` in at
  least 2 rounds and PB in none, or PD / PB >= 2 in at least 9 rounds with a median difference >= 100 ms. Otherwise it is **not confirmed**, and
  the A6 reading stands. Every other item is reported as well.
