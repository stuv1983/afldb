# AFLDB-ISSUE-422: `club-comparison` warm-median ceiling under host load (stream T, cycle 23 Dec 2026)

Branch `claude/c23-422` (from origin/main `8aaf8be0`). Host streamanator (24 cores, 31 GB), Node v22.23.2, npm 10.9.8,
PostgreSQL 16.16 (Ubuntu package; `jit = on`, `jit_above_cost = 100000`, the defaults), private cluster on port 55740,
seeded base rebuilt for this stream (`dbchain.txt`: `AFLDB-FINAL-VALIDATION PASSED: 91 checks`, DraftGuru bridge
imported, `ANALYZE`). Every run is `tests/integration/club-comparison.test.ts` alone, shared mode, on a fresh copy of
that base (`scripts/cc.sh`), unless stated.

## 1. What the test measures

A genuine performance budget, not incidental scheduling. The ceilings are the AFLDB-ISSUE-144 runbook's performance
contract (`issues/closed/AFLDB-ISSUE-144.md`, "Performance contract": each warm query under 250 ms, each parallel group
under 750 ms, the route under 1.5 s), gated by Stage 5 (completed 6 Sep 2026). Stage 5 measured
`getClubBrownlowHistory` at a 100.9-110.9 ms warm median after its own reshape, from a Windows client over a forwarded
connection. The functional assertions of the file are separate tests and were never involved.

## 2. Root cause: a code regression took the headroom, JIT made it load-sensitive

On a quiet host `getClubBrownlowHistory` measured a flat ~200 ms for every organisation (`captures/timing-tables.txt`,
runs q1-q3: medians 199.4-216.4 ms), while every other measured query was 0.5-72 ms. A flat cost independent of the
organisation is a full-table cost.

`auto_explain` on a disposable copy (`scripts/explain.sh`, `captures/auto-explain-totals-statement-jit-on.txt`) shows each
of the six statements the function issues in parallel:

- the accepted-row reader `acceptedBrownlowRowsSql()` applied the season acceptance predicate **per vote row**
  (`Filter: ((hashed SubPlan 2) OR (SubPlan 3))` over all 16,120 `brownlow_season_votes` rows), which the planner
  costed at 134,277 for the scan and 138,433 for the statement, above `jit_above_cost` (100,000);
- so every statement JIT-compiled 91 functions (`Timing: ... Emission 74.860 ms, Total 84.333 ms`), plus a nested-loop
  anti join with `Rows Removed by Join Filter: 499720`.

JIT compilation is CPU-bound LLVM work, six backends at once per call, which is why co-tenant load pushed the median
over 250 ms. The per-row form came in with `4a2eea89` (21 Oct 2026, ISSUE-316 "preserve pending Brownlow authority"),
after Stage 5.

Controls (same base, quiet host):

| Measurement | Result | Evidence |
|---|---|---|
| `getClubBrownlowHistory` medians, current code | 199.4-216.4 ms (q1-q3) | `cc.txt`, `captures/timing-tables.txt` |
| same with `ALTER DATABASE ... SET jit = off` | 118.2-122.8 ms (j1) | same |
| one statement (totals, Adelaide), server, per-row form | 194.9-232.8 ms, cost 138,433, JIT 91 functions | `bench.txt`, `captures/bench-v0-plan.txt` |
| the same statement, season-set form | 37.5-46.5 ms, cost 3,889, no JIT | `bench.txt`, `captures/bench-v1-plan.txt` |
| accepted-row sets, per-row vs season-set | 16,120 and 16,120 rows; 0 in either EXCEPT direction; statement results identical (`2341|35|0|0`) | `bench.txt` |

## 3. Fix (commit `c1fb530c`)

`src/db/queries/brownlow-readiness.ts` `acceptedBrownlowRowsSql()` now selects the vote rows whose season is in the set
of accepted seasons, evaluating `brownlowAcceptedSql` once per season:

```sql
(SELECT * FROM brownlow_season_votes WHERE brownlow_season_votes.season IN (
    SELECT accepted_season.year FROM seasons accepted_season WHERE <brownlowAcceptedSql('accepted_season.year')>))
```

Equivalence: `brownlow_season_votes.season` is `smallint NOT NULL REFERENCES seasons(year)`
(`src/db/migrations/005_brownlow_awards.sql:13`) and the predicate depends on the season only, so the row set is
identical (also measured: section 2). The shared predicate `brownlowAcceptedSql` (Python parity,
`tools/migration/brownlow_readiness.py`) is unchanged. Every public reader of the helper (awards, brownlow, club
comparison, db-health, grid-solver, player-derived, players, seasons) gets the cheaper plan; no caller's SQL changed.

Caller-shaped check (`bench2.txt`, `scripts/bench2.sh`; `EXPLAIN (ANALYZE, TIMING OFF)`, best of 3, identical result
hashes for every pair):

| Shape | per-row form | season-set form |
|---|---|---|
| one player's seasons (`player_id =`, the busiest player) | cost 262, 0.53 ms | cost 310, 0.57 ms |
| Grid Solver winners (`p.id IN (... WHERE is_winner)`) | cost 1,214, 1.33 ms | cost 1,348, 1.41 ms |
| per-season totals (full table) | cost 135,624, **JIT**, 89.3 ms | cost 1,804, 8.0 ms |
| career leaders (full table) | cost 136,313, **JIT**, 102.2 ms | cost 1,956, 10.4 ms |

Selective shapes are unchanged (within 0.1 ms); full-table shapes no longer JIT and run about 10x faster.

The test file gains one **load-independent** gate in the Stage 5 block: "keeps the accepted Brownlow reader planned below
the JIT threshold (load-independent)". It reads `jit_above_cost` (must be positive), plans
`SELECT count(*) FROM <reader>` with `EXPLAIN (FORMAT JSON)`, requires its total cost below the threshold, and, as a
control, requires the per-row form built from the same predicate to plan above five times the reader's cost (relative,
after review RT LOW-1; at 6058a76c it required the per-row form to exceed the threshold). After review RT LOW-2 it also
requires `EXCEPT ALL` in both directions between the two forms to count 0 rows, pinning the equivalence premise
(`season NOT NULL REFERENCES seasons(year)`). A planner estimate is deterministic for a given base and does not depend
on host load or on JIT being installed.

**Unchanged:** `PERF_QUERY_CEILING_MS` 250, `PERF_GROUP_CEILING_MS` 750, `PERF_ROUTE_CEILING_MS` 1,500, the warmup and
median method, and every functional assertion. No ceiling was raised; nothing was skipped or gated off.

## 4. Validation (streamanator, Node 22.23.2)

| Run | Code | 1-min load at start | `club-comparison` passed / failed / skipped | exit | `getClubBrownlowHistory` medians (ms) |
|---|---|---|---|---|---|
| q1, q2, q3 (quiet baseline) | `8aaf8be0` | 2.2-4.7 | 70/0/0 each | 0 | 199.4-216.4 |
| j1 (JIT off, diagnosis only) | `8aaf8be0` | 2.6 | 70/0/0 | 0 | 118.2-122.8 |
| f1, f2, f3 (quiet, fix) | `c1fb530c` | 1.8-2.7 | **71/0/0** each | 0 | **38.2-80.8** |
| d1 (quiet, old reader + new test: discrimination) | `c1fb530c` with `8aaf8be0` reader | 2.9 | 70/**1**/0 | 1 | 201.1-205.3; the new gate fails: "accepted reader planned at 135059.42 against jit_above_cost 100000" |
| sold1, sold2 (22 CPU busy loops + co-tenants) | old reader | 14.2-23.7 | 69/**2**/0 each | 1 | 309.3-387.0: the 250 ms ceiling fails AND the plan gate fails |
| snew1, snew2, snew3 (same load) | `c1fb530c` | 21.6-26.0 (29.7 at the end) | **71/0/0** each | 0 | **80.1-115.5** |

The stress was 22 `sh -c 'while :; do :; done'` loops, each capped by `timeout 480`, started and killed by recorded PID
inside one `heavy.sh` slot (`scripts/load2.sh`; `load2.txt`: "remaining busy loops: 0"; checkout clean afterwards).
Run `load.txt` was a first attempt whose stressed runs never started (a tag with `-` is not a valid database name:
`create-* rc=2`); its quiet d1 discrimination run is valid. Run headers in `cc.txt` show `dirty=1` exactly for the
old-reader runs. Full-suite results on the branch head are in the stream return (`final.txt`).

## 5. Sibling wall-clock ceilings (report only)

Searched `tests/` for `performance.now()`/`Date.now()` elapsed assertions. Most bound a lock or timeout behaviour with
a generous margin (functional). The performance-budget ones, measured alone on fresh copies, quiet (load 7.9) and under
the same stress (load ~29) (`captures/siblings.txt`):

| Test | Ceiling | Quiet | Under load | Same flaw? |
|---|---|---|---|---|
| `club-comparison-route` Stage 7 warm median | 1,500 ms | 122.9 / 150.5 | 250.9 / 313.8 | no: 5x headroom under load |
| `grid-solver` ISSUE-103 cells, single sample | 1,000 ms each | test 1,283 ms for 3 cells + oracle | 1,612 ms | no failure; per-cell values not printed |
| `query-builder` "matches x match.player_stats EXISTS club_is_participant IS FALSE", **single sample** | 1,000 ms | 617.9 (683.2 in a second run) | **947.9** (passed, 5% headroom) | same class (load-sensitive, little headroom), different cause: JIT off measured 655.9, so it is real scan work, not JIT. Not fixed; proposed as a follow-up in the stream's LEDGER-PROPOSAL |

## 5a. Branch-head validation (streamanator, Node 22.23.2)

`final.txt` (`scripts/final.sh`, head `78f6ee79`, every code change of 422 and 414 N-1):
- test preflight READY, typecheck exit 0, lint gate exit 0 (338 in 43 = ratchet baseline);
- DB-free `npm run test:unit` (no source root): 14,770 passed / 0 failed / 24 skipped, exit 0;
- integration list per-file on a fresh copy of the seeded base (`captures/integ-seeded-per-file.txt`): 105 files,
  3,846 passed / 3 failed / 84 skipped, exit 1. The 3 failures are exactly G-a, G-b and N7 of `gridley-corpus`, which
  need the tier-P overlay (testing.md section 5). `v2-coleman-publication` refuses by design on the seeded base (an
  existing Coleman 2001 row): 28 skipped. No other file failed.

`post.txt` (`scripts/post.sh`, head `3cb03205`, after review RT; no `src/` file changed since `78f6ee79`):
- typecheck exit 0, lint gate exit 0, `db-test-rebuild` 1,221 / 0 / 1 (includes the new LOW-3 test), reproducer 61/61;
- on a fresh seeded copy, per-file, exit 0: `club-comparison` 71/0/0, `brownlow-pending-projection` 17/0/0,
  `brownlow-pending-coverage` 8/0/0, `brownlow-season-attachment` 5/0/0, `club-honours` 11/0/0, `database` 76/0/0,
  `derived-rebuild-parity` 1/0/0, `grid-solver` 228/0/0, `v2-brownlow-eligibility` 47/0/0;
- `brownlow-pending-populated` skips itself outside its dedicated step (4 skipped there) and ran in that step:
  `run-dedicated-suite.sh --profile brownlow-pending-populated`, 4 passed / 0 failed / 0 skipped, VERIFIED, exit 0.

## 6. Files

`cc.txt` (every run: head, dirty flag, load, counts, exit), `bench.txt`, `explain.txt`, `load.txt`, `load2.txt`,
`dbchain.txt`, `setup.txt`, `bench2.txt`, `final.txt`, `post.txt`, `captures/` (timing tables, plans, siblings), `scripts/` (every host script as run).
