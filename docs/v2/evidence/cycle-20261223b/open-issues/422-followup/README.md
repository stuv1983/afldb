# ISSUE-422 follow-up: the `query-builder` 1,000 ms single sample (cycle 23 Dec 2026 b, stream O)

**Proposed ID:** a new Low issue for the coordinator to allocate (the follow-up was kept inside ISSUE-422 with no ID; text in
the stream return's `LEDGER-PROPOSAL.md`). Commit `8bbc759f` on `claude/c23b-open2` (merged in PR #119, `a19b50a6`; it supersedes `a4dd7447` on the deleted `claude/c23b-open`).

## 1. What ISSUE-422 left open
`tests/integration/query-builder.test.ts` times one sample per shape against `BOUND_MS = 1000`. The ISSUE-422 record put
`matches x match.player_stats EXISTS club_is_participant IS FALSE` at 618–948 ms under load: about 5% headroom on a
single sample. Its instruction: inspect the plan of that shape, then either reshape it or measure it like the ISSUE-144
block; do not raise the bound without that evidence.

## 2. Plan inspection (seeded tier S base at `79c755ae`, auto_explain on a disposable copy)
Captures: [`captures/plan-base-exists-club_is_participant.txt`](captures/plan-base-exists-club_is_participant.txt) and
[`captures/plan-reshaped-exists-club_is_participant.txt`](captures/plan-reshaped-exists-club_is_participant.txt).

- **Base (887 ms):** `Hash Semi Join` of `matches` against a hash built over `player_match_stats ⋈ players ⋈ clubs`. All
  695,499 `player_match_stats` rows are joined to `players` (13,365) and `clubs` (24) and hashed (704 ms of the 887 ms)
  before the predicate is applied. The predicate `(r_pms.club_id IN (m.home_club_id, m.away_club_id)) IS FALSE` reads only
  `r_pms` and the anchor. The joins exist only so that conditions on partner columns (`r_p.*`, `r_cl.*`) can be written.
- **Cause:** `RELATIONSHIPS['match.player_stats'].subqueryFrom` (and `player.match_stats`, the mirror) used inner joins,
  which the planner must execute (an inner join can drop or duplicate rows unless it knows otherwise).
- **Reshaped (562 ms instrumented):** the same `Hash Semi Join`, hashing `player_match_stats` alone; the partner joins are
  gone from the plan.

## 3. The change
`src/search/query-builder-spec.ts`: in the two `player_match_stats`-target relationships the partners are reached by
`LEFT JOIN` instead of `JOIN`, listed in a new exported `FK_PARTNER_LEFT_JOINS` with the premise in a comment.

- **Equivalence:** `player_match_stats.player_id`, `match_id` and `club_id` are `integer NOT NULL REFERENCES <partner>(id)`
  (migration `004`), and each partner's `id` is its primary key. So every row has exactly one partner: the LEFT JOIN and
  the inner join return the same rows. PostgreSQL removes a LEFT JOIN to a relation that is unique on the join column and
  whose columns are not used, including inside an `EXISTS` pulled up to a semi-join; when a condition does name a partner
  column, the join stays.
- **Unchanged:** the 1,000 ms bound, the single-sample method, the compiler, every functional assertion and every expected
  count. The ordered totals of the whole cost-gate file were identical in every base and reshaped run (md5 `9a975351…`).

## 4. New tests (they do not use the clock)
- **DB-free** (`tests/query-builder-spec.test.ts`, T-A5): the `player_match_stats`-target relationships are exactly
  `match.player_stats` and `player.match_stats`; each `subqueryFrom` starts with `player_match_stats r_pms`; and its LEFT JOINs
  are exactly the listed `FK_PARTNER_LEFT_JOINS` (alias, column, partner), with no other join.
- **Integration** (`tests/integration/query-builder.test.ts`, nested in the cost gate):
  1. *Premise:* for every listed column, `attnotnull` is true and exactly one validated foreign key goes from that single
     column to the partner's primary key.
  2. *Plan:* for an `r_pms`-only predicate, under `EXISTS` and `NOT EXISTS` and for both relationships, `EXPLAIN` shows no
     partner beyond what the anchor itself scans. The inner-join form of the same statement (the control) still scans the
     partner. A predicate on `r_p.display_name` keeps `players`.
  - An earlier draft also checked row equality (`EXCEPT ALL`, both directions, ids of `r_pms` and every partner) on the
     seeded base. It returned 0 in runs t1–t3 (logs below) and was then removed. It cost about 5 s per run, and the premise
     test proves the same thing for any data. It is recorded here, not kept as a test.
- **Discrimination:** with the LEFT JOINs reverted to `JOIN` (workspace `c`), T-A5 fails (1 failed / 24 passed). The plan
  test fails (1 failed / 28 passed, exit 1), and the premise test still passes, as it should
  ([`captures/qb-int-c1.txt`](captures/qb-int-c1.txt)).

## 5. Timings (streamanator, Node 22.23.2, private cluster on :55880, host shared with the other streams at load 5–11)
Single samples from the cost-gate file itself. Base and reshaped runs were interleaved (b1 t1 b2 t2 b3 t3, then t4 t5, then
b6 t6 b7 t7 b8 t8). Each run used a fresh copy of the seeded base.

| Shape | Base (6 runs) | Reshaped (8 runs) |
|---|---|---|
| `matches x match.player_stats EXISTS club_is_participant IS FALSE` | 620–857 ms (630, 626, 620, 857, 631, 620) | 418–632 ms (420, 632, 517, 420, 418, 422, 419, 428) |
| `matches x match.player_stats NOT EXISTS club_is_participant IS FALSE` | 557–629 ms | 300–427 ms |
| `players x player.match_stats EXISTS` | 254–290 ms | 25–27 ms |

The reshape removes the partner-join work, so the flagged shape's worst sample dropped from 857 ms (948 ms in the
ISSUE-422 record) to 632 ms. Its typical sample dropped from about 625 ms to about 420 ms. The remaining time is the hash
over 695k `player_match_stats` rows, which the predicate needs. **The single-sample noise remains:** t2 and t3 were 632
and 517 ms at loads of 8–9. The headroom is now about 37% at the worst observed sample, not 5%. That is enough not to
need the ISSUE-144 median method today. It does not make the gate load-proof, which is why the two new tests above do not
use the clock. Medians of 15 samples without instrumentation are in §5a.

### 5a. Medians (15 samples per shape, scratch test, no auto_explain)
Runs on fresh copies, in the order base, reshaped, base, reshaped, 18:38–18:41 AEDT, at loads of 5.7–14.7. Logs:
`captures/qb-median-*.txt`.

| Shape | Base run 1: median (min–max) | Base run 2 | Reshaped run 1 | Reshaped run 2 |
|---|---|---|---|---|
| EXISTS `club_is_participant IS FALSE` | 776.6 (686.0–932.7) | 627.9 (624.3–687.1) | 450.9 (431.6–504.5) | 412.5 (409.8–500.9) |
| NOT EXISTS `club_is_participant IS FALSE` | 712.1 (595.9–772.9) | 557.8 (550.3–580.3) | 321.8 (299.9–401.1) | 300.2 (297.3–305.7) |
| EXISTS `disposals >= 30` (index path, control) | 50.1 (35.4–60.4) | 35.8 (33.9–41.6) | 28.7 (28.0–34.3) | 28.6 (26.6–31.4) |

All four runs returned the same totals (0, 17,056, 7,437). The base reached 932.7 ms in one of 15 samples of run 1, which is
the 5% headroom ISSUE-422 recorded. The worst reshaped sample in these 60 was 504.5 ms.

## 6. Test runs of the cost-gate file
| Run | Workspace | Result | Exit | Note |
|---|---|---|---|---|
| b1, b2, b3, b7, b8 | base `79c755ae` | 27/27 | 0 | |
| b6 | base | 27/27 | **1** | `Hook timed out in 30000ms` at `tests/setup.ts:69` (per-file database teardown) |
| t1, t3, t4, t7, t8 | reshaped | 29/29 | 0 | t1–t3 with the earlier `EXCEPT ALL` draft |
| t2, t5, t6 | reshaped | 29/29 | **1** | the same teardown hook timeout |
| c1 | control (JOIN) | 28/29 | 1 | the plan test fails, as designed |

**The teardown timeout is not caused by this change.** It happens on the base too (b6), on 4 of 14 runs overall, always in
the `afterAll` that drops the per-file database copy (`dropPerFileDatabase`, `DROP DATABASE … WITH (FORCE)`), and only at
load 7–11 on the shared host (the slow step inside the teardown was not isolated). Every test in those runs
passed, the reaper removed the copy, and vitest reported exit 1. Under §9 of the cycle brief a non-zero exit is reported,
not passed. It is a host-load property of the per-file mode's 30 s hook timeout (ISSUE-363 area), recorded here as an
observation. It is not raised as a new issue without a run on a quiet host.

Logs: `captures/qb-int-*.txt` (credential-free; checked), the scratch timings `captures/qb-base1.txt` and `captures/qb-t1.txt`
(auto_explain on, which inflates those numbers).
