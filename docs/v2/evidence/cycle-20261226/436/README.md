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

## 3. Results (26 December 2026)

Tables: [results/p.md](results/p.md), [results/t.md](results/t.md), [results/r.md](results/r.md); per-block data beside them (`tools/compact.py`
cut the statement texts and most plan nodes; the tables come out the same from the full files). Values are median (minimum to maximum) over blocks.
Load average per item: P 5.7 (up to 11.2), T 6.5 (up to 14.3), from other jobs on the same host.

### 3.1 Restored copy, N = 7

| | PA, no step | PB, `ANALYZE` | PC, `VACUUM (ANALYZE)` | PD, autovacuum settled |
|---|---|---|---|---|
| Validation files, failed tests of 98, per block | 9 9 8 10 7 9 9 | 0 0 0 0 1 0 0 | 0 0 0 0 2 0 0 | 0 0 1 2 0 0 1 |
| Validation, seconds | 122 (105-138) | 27 (26-61) | 26 (25-64) | 38 (26-69) |
| Match a batch of 24 names, warm, ms | 1,073 (1,056-1,129) | 56 (55-57) | 55 (54-57) | 55 (53-60) |
| Whole workload, 39 items, warm, ms | 3,702 (3,580-4,050) | 2,598 (2,489-2,982) | 2,578 (2,466-3,839) | 2,549 (2,470-2,916) |
| Non-empty tables with statistics, of 85 | 0 | 85 | 85 | 57 (the rest are under the 50-row threshold) |
| All-visible pages | 0 % | 0 % | 99 % | 98 % (89-98) |
| Step: wall s / backend CPU s | - | 4.3 (3.7-48.5) / 3.4 | 5.2 (4.1-88.6) / 3.9 | wait 19 (10-34) |
| Step: WAL MB / size change MB | - | 1.4 / +0.9 | 4.3 / -2.4 | - |

- Restore: 54 s (26 to 386) with autovacuum off, 63 s (27 to 308) with it on; the spread is the shared disk. `pg_restore` ended with exit code 1 each
  time, for the two known extension-owner errors.
- **The step helps.** Without statistics the planner reads all of `players` once per name (24 full reads in the batch) where the other arms use
  the prefix index. Warm, that is the only one of 39 items over the registered threshold. Below it, `player.matches` takes 44 against 15 ms,
  `admin.matches` 85 against 33 ms, autocomplete 135 against 89 ms; `grid.teammate_x_premier` is faster without statistics (9 against 49 ms).
- Five player-matching tests and the three club-comparison time ceilings failed in PA in 6 or 7 of 7 blocks, a sixth in 5. The single failures in PB, PC
  and PD are 5 s timeouts on three-to-five-second statements under disk load; they change from block to block.
- **Autovacuum closes the gap:** 10 to 34 s after the restore and privilege step no table was due any more, in all 7 blocks; 48 s in the one further
  restore made for R10.
- `VACUUM (ANALYZE)` shows no material improvement over `ANALYZE` here (H1).

### 3.2 Test base, N = 5

| | TA0, no step | TA, `ANALYZE` (recipe today) | TC, `VACUUM (ANALYZE)` | TD, autovacuum first, then `ANALYZE` |
|---|---|---|---|---|
| Validation files, failed tests of 186, per block | 0 4 6 4 4 | 2 9 9 11 4 | 1 0 0 0 1 | 0 0 1 5 1 |
| Validation, seconds | 111 (108-143) | 128 (57-163) | 29 (28-65) | 41 (31-105) |
| Match a batch of 24 names, warm, ms | 816 (56-869) | 807 (59-814) | 57 (53-64) | 61 (57-69) |
| `players` name index, pending pages | 0 430 430 430 430 | 0 430 430 430 430 | 0 | 0 |
| Step: wall s / backend CPU s | - | 28.5 (2.2-53.5) / 2.4 | 2.5 (2.4-41.3) / 2.2 | wait 39 (32-47), then 3.9 (2.2-9.4) |
| Step: WAL MB / size change MB | - | 0.8 / +0.4 | 3.7 / +0.8 | - |

- Rebuild: 771 s (607 to 941), `AFLDB-FINAL-VALIDATION PASSED: 91 checks` in each block.
- **Cause (H3).** The rebuild inserts names through a live GIN trigram index, whose entries first wait in a pending list. While 430 pages are pending the
  planner prices that index above a full read of `players`, and picks the full read per name. `ANALYZE` does not merge the list; `VACUUM` does.
  In blocks 2 to 5 the copy was taken before autovacuum had reached `players`; in block 1 autovacuum had been there, and TA matched as fast as TC.
- Three player-matching tests that only read ("recalls the true player for confirmed links", "raises no contradiction" twice) failed on the 5 s limit in
  TA0 and TA in 4 of 5 blocks, never in block 1, and never in TC. The conclusion rests on these three and on the plans.
- The other failures do not follow the arms cleanly and are not used. Some `release-gates` and `club-comparison` statements sit near the 5 s limit and
  exceed it under disk load, in TC too (one each in blocks 1 and 5). "matches across punctuation" also **writes** to `players`; it failed in TA in 4 of
  5 blocks and in TD in block 4, not in TA0 in any of the five, and in W1 in TA0 and TC but not in TA: cause not established. "leaves the remaining players honestly without a date"
  (not a timeout) failed only in copies where that writing test had timed out before it; likely its seeded player was left behind, not proven.
- **H4 holds only for an untouched copy.** A raw copy was never visited by autovacuum in 5 minutes (5 of 5 blocks), pending list intact. A copy that ran its own
  `ANALYZE` was visited in 4 of 5 blocks, and the list was merged: `ANALYZE` reports dead rows, which puts `players` over the vacuum threshold. So the
  recipe's base repairs itself shortly after its `ANALYZE` if autovacuum is on, but clones taken from it before that do not.
- The importers' own `ANALYZE` has no effect: they run as `afldb_import`, and PostgreSQL answers `permission denied to analyze "players", skipping it`
  (checked on a disposable database). Autovacuum did all of the statistics seen at the end of a rebuild.

### 3.3 Worst case, W1 (exploratory, one rebuild with autovacuum off, outside the rule)

The rebuild took 818 s and passed its 91 checks. No table had statistics at the end. Batch of 24 names, warm: TA0 1,764 ms, TA 804 ms, TC 78 ms. Failed tests of 186:
TA0 7, TA 5, TC 4. The three matching tests failed in TA0 and TA and passed in TC; TC's four are those described above. The step took 7.7 s
(12.1 MB WAL). Table: [results/w.md](results/w.md).

### 3.4 The contested point (A7)

Literally applied, the registered rule finds PD worse than PB on one item: `compare.averages`, cold, timed out in 2 of 7 blocks in PD and in none in PB. R10 repeated the
cold pass 10 times per arm: PB 98 ms (91 to 272), PD 98 ms (91 to 311), no timeouts, no round with a factor of 2. **Not confirmed.** In R10 PC was
the only arm with timeouts (5, on five different items), at the same disk pressure. **Limit of R10:** one restore gave the
PD database and one more gave PB and its copy PC, and all 10 rounds used these three. It repeats the cold pass, not the restore. Disk pressure was
not recorded in the P blocks, so whether R10 ran under the same pressure as they did is not known.

What the P data say about those two timeouts: whole passes were slow, not one query. In the two PD passes 3 and 17 of the 39 items took over 2 s. In block 5
the item also timed out in PD's first warm pass, where 5 items took over 2 s. The same item timed out cold in PC in block 6 (10 items over 2 s) and in
PA in the excluded block P1. The plans read nearly the same number of blocks (`EXPLAIN` medians: PB 2,983, PC 2,913, PD 2,911), and the warm medians
are equal (104 to 105 ms). That points to the disk, not to the state autovacuum leaves. It is likely, not proven.

A6 and A7 were written after part of the data had been seen; a reader who does not accept them must
take the literal result in section 4.

## 4. Conclusion under the registered rule

| Question | Criteria | Result |
|---|---|---|
| Restored copy | (1) met: name matching, and restore + step + validation at least 10 % shorter in 6 of 7 blocks. (2) met: no regression of PB or PC against PA. (3) autovacuum over 15 minutes: no (34 s at most, 48 s in R10). PD worse than the step: literally **yes** (one cold item), after A6 and R10 **no** | **Not justified as a requirement.** Literal reading without A6/A7: justified, as `ANALYZE` |
| Test base | A test fails in TA and passes in every TC block: met (the three matching tests). Material improvement: met (name matching, 4 of 5 blocks, 750 ms). No regression. Step at most 10 % of the rebuild: met (0.4 % median, 4.4 % at most) | **Justified** |
| Which step, test base | `VACUUM (ANALYZE)` is materially better than `ANALYZE`; `ANALYZE` alone does not cure the fault | **`VACUUM (ANALYZE)`** |

**Overall: justified for test bases only.** Change made: the test-base recipe in `docs/testing.md` (`VACUUM (ANALYZE)` instead of `ANALYZE`). Nothing about production was changed; see
[PROMOTION-PROPOSAL.md](PROMOTION-PROPOSAL.md).

Limits: one host, shared and with a saturated disk at times; cold times are therefore weak evidence. P measured one dump. TA was measured with autovacuum
off after its `ANALYZE`, so it is the state of a base cloned at once, not of a base left alone for a minute. Nothing here was measured on production
hardware, and production's autovacuum settings and timing were not read.
