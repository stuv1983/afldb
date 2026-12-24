# AFLDB-ISSUE-427 — DraftGuru backlog writer: cause, fix and verification (cycle 24 Dec 2026, stream G)

Owner decision (24 Dec 2026 instruction §5): "I approve implementation of the previously measured performance
correction, subject to verification of its actual behaviour." This records that verification. Production was not
contacted; shared DEV was not touched (one read of the latest verified DEV backup file, restored into this stream's own
cluster without authentication data). Every database here is a disposable `afldb_v2_g427*_test` database in this stream's
private PostgreSQL 16.16 cluster on streamanator (port 55925), Node 22.23.2, Python 3.12.3 + psycopg 3.3.4.

## 1. Verdict

- **Cause (precise).** `tools/rebuild/draftguru/backlog_issues.sql` runs inside the importer's batch transaction, before
  `draft_persons` is ANALYZEd. On a base whose committed statistics show no matching backlog (`is_matching_backlog` MCV
  `{f}` = 1.0, the documented bridged base), an unbridged import creates ~3,500 backlog persons in the transaction and the
  planner still estimates **1** row for the `backlog` CTE. The single-reference `accepted` CTE is inlined into `desired`
  (PostgreSQL ≥ 12). For a 1-row outer side, the hash anti join and the nested-loop anti join over the inlined `accepted`
  cost almost the same (**808.27 vs 808.38** cost units in this state, `plans.txt`), so the choice is a near-tie that small
  physical and statistical changes decide. When the nested loop wins, the whole `accepted` computation (one sequential
  scan of `data_issues` per backlog person, ~3.6 s here) is re-run for **every** actual outer row: ~3,519 × 3.6 s ≈ 3.5 h
  (stream V observed 74 min before cancelling).
- **Triggers reproduced here.** (a) Growing `data_issues` physically, with no ANALYZE (aborted row versions, as earlier
  test transactions leave behind): the original plan flips from Hash Right Anti Join to Nested Loop Anti Join at
  **1,291 pages** (fresh base 751 pages; reltuples unchanged at 3,523) and the flipped original did not finish within a
  300 s diagnostic cap, while the fix in the same state ran in 5.8 s with `accepted` executed once (`measure/flip.json`).
  (b) VACUUM's reltuples re-estimate after repeated aborted runs: in an early attempt that reused one copy, the original
  took the nested loop in two runs (cancelled after 6 min and capped at 120 s). (c) Forcing nested loops (transaction-local
  `SET`): original 0 of 7 runs completed within 120 s.
- **Fix.** `accepted AS MATERIALIZED` (one keyword, plus a header comment). `accepted` is then computed exactly once
  whatever the estimate; `desired` reads it through a CTE Scan. Worst case becomes linear in the backlog (one lookup per
  backlog person), never quadratic.
- **Output.** Identical in every state tested (writer result row, row and open counts, content digest of the resulting
  `unlinked_player_with_games` rows, compared on the host), and for the full importer on the bridged base (3 reps) and on
  the DEV-shaped copy (§5, §6): every affected non-auth table has the same content.
- **The hazard is real on DEV-shaped data, not only in the test fixture (§6).** On a copy restored from the latest
  verified DEV backup, the ORIGINAL writer in the stale state took the quadratic plan with the default planner every time
  and, run once to completion, took **1,255 s (20.9 min) with 12,383,361 = 3,519² lookup loops**; the fix took **286 ms**.
  The real importer's unbridged run on that copy took **1,543 s with the original vs 42 s with the fix**, same output.
- **Cost on the safe path.** None measurable in four of five states (medians within ±4 %, overlapping ranges); ~9 %
  slower (5.2 s vs 4.7 s) where 421 documented acceptances exist, because the planner, still estimating 1 backlog row,
  joins the materialized set by nested loop instead of by hash. That is the price of the bound.
- **Recommendation:** resolve ISSUE-427 once the coordinator's review accepts this (see the ledger proposal).

## 2. Setup

- Workspace `/mnt/ssd/afldb-cycle-20261224/G/src`: fresh clone at `4930000b`, sources copied read-only with tree sha256
  equal to stream V's (`setup.txt`); `npm ci`, in-tree `.venv`.
- Seeded template `afldb_v2_rb_g427_test`: rebuild rc 0, 522 s, `AFLDB-FINAL-VALIDATION PASSED: 91 checks`; bridge child
  exported; bridged base `afldb_v2_g427base_test` (bridged import 46 s, then ANALYZE) per `docs/testing.md` §4
  (`rebuild.txt`). The base: 5,057 persons, backlog 0, `data_issues` 3,523 rows of which 3,516 resolved
  `unlinked_player_with_games` ("linked to player …"), statistics `{f}` = 1.
- The writer variants: O = the file at `4930000b`, M = the file at `260a92d4` (identical apart from the fence and comment).
- The "stale" state (the importer's in-transaction state, simulated as stream V did): in one transaction, every reviewed,
  played, linked DraftGuru person is unlinked and put in the backlog (3,519 rows), no ANALYZE; then the writer. Rolled back.

## 3. Method (load-independent where it matters)

- `scripts/run-measure.sh` + `scripts/measure.mjs`: **every measurement on its own fresh copy of the base** (a rolled-back
  run leaves aborted row versions that VACUUM does not give back, and that alone moves the knife-edge, so reusing a copy
  makes "same state" impossible). Per copy: pass 1 (first execution on that copy), VACUUM (never ANALYZE), pass 2. Variant
  order alternates per rep. 7 reps per state (cold: 3, with a cluster restart before pass 1; the OS page cache cannot be
  dropped without sudo). EXPLAIN (ANALYZE, BUFFERS, SETTINGS, FORMAT JSON); before each execution the plain plan of the
  same state is recorded; the original is executed under a **diagnostic** `statement_timeout` (120 s; 300 s in flip.mjs),
  and a capped run is reported as not completed, never as a time. Host load (1-min) is recorded per run.
- States: `stale`; `stale_acc` (plus synthetic documented acceptances: 500 at the current games, 327 at other games, 277
  persons also with an open row); `rerun` (the writer's second run in the same transaction: idempotency); `forced`
  (`enable_hashjoin`/`enable_mergejoin` off, transaction-local); `committed` (ANALYZE draft_persons inside the
  transaction, the "fresh statistics" case); `scale4` (four extra resolved histories per backlog person: data_issues
  21,111 rows).
- Equivalence: per state, on its own copy, the plain writer for O and for M; compared: result row, total/open row counts,
  rows resolved by this run, and an md5 over every `unlinked_player_with_games` row (pre-existing rows by id, new rows by
  issue_key; timestamps as "set by this run" booleans). Digests stay on the host; this file records EQUAL/DIFFER.

## 4. Measurements (medians; min–max; ms)

Writer, fresh copy per run, 7 reps × 2 passes (`measure/base/summary.md`; raw host `measure/base/`):

| state | O pass 1 | O pass 2 | M pass 1 | M pass 2 | O plan | M plan | lookup loops (all runs) | M accepted loops |
|---|---|---|---|---|---|---|---|---|
| stale | 3729 (3641–3987) | 3849 (3658–3949) | 3865 (3691–3904) | 3745 (3626–4003) | Hash Right Anti | NL Anti over CTE Scan | 3,519 | 1 |
| stale_acc | 4719 (4633–4860) | 4760 (4634–4977) | 5223 (5043–5286) | 5159 (5015–5302) | Hash Right Anti | NL Anti over CTE Scan | 3,519 | 1 |
| rerun | 9360 (9110–9715) | 9156 (8971–9708) | 9438 (9221–9726) | 9265 (9018–10134) | Hash Right Anti | NL Anti over CTE Scan | 3,519 | 1 |
| committed | 6529 (5308–6891) | 6125 (5217–7090) | 6427 (5812–6569) | 6095 (5441–6730) | Hash Right Anti | Hash Anti | 3,519 | 1 |
| scale4 | 17091 (16114–19810) | 16847 (15636–21007) | 17301 (16553–18724) | 17319 (16697–18752) | Hash Right Anti | NL Anti over CTE Scan | 3,519 | 1 |
| forced | 0/7 completed (120 s cap) | plan only | 3903 (3750–4724) | 3826 (3700–4768) | NL Anti, inlined | NL Anti over CTE Scan | 3,519 (M) | 1 |

Planning time 1.0–1.6 ms for both everywhere. Shared-buffer hits are equal to within 0.4 % between O and M in every
completed state (about 2.69–2.71 M in `stale`; the lookup's per-person scans dominate). Plan shape was stable across all
7 × 2 runs of each variant in each state (one shape per variant per state). Host load (1-min) 6–15 (other streams).

Cold (cluster restarted before pass 1, 3 reps; `measure/cold/summary.md`): `stale` O 3596 / 3572 (2 runs: the first cold
O run lost its connection to the restarting cluster, no data, environmental), M 3673 / 3583; `committed` O 5000 / 4858,
M 5034 / 4993. Cold and warm do not differ materially: the working set is small and stays in the OS page cache.

Knife-edge (`scripts/flip.mjs`, `measure/flip.json`): data_issues grown in 500-row aborted steps, plain EXPLAIN per
step; Hash Right Anti Join up to 1,272 pages, Nested Loop Anti Join from 1,291 pages; there: M executed 5,773 ms
(accepted loops 1, lookup loops 3,519), O did not finish within 300 s. VACUUM alone does not flip a fresh copy
(`measure/probe-*.json`).

## 5. Full importer A/B (`scripts/imports.sh`, `imports-base.md`, `imports-explain.txt`)

Per variant and rep, a fresh copy of the bridged base; O runs the importer from a checkout at `4930000b`, M from a
checkout at `e0a14182`; three steps, each the real `import_draftguru.py`: **unbridged** (the test's hazard state: every
reviewed person re-matched and put in the backlog inside one transaction), **repeat** (the same import again:
idempotency), **bridged** (restores the documented base). After each step a fingerprint of the affected non-auth tables
(`players`, `draft_persons`, `draft_picks`, `external_identities`, `data_overrides`, `data_issues`, `sources`, `clubs`,
`import_batches`, `import_rejections`: player identity, draft selections, historical club mappings, manual overrides,
confirmed-unlinked decisions, provenance), timestamps reduced to NULL-ness, digests on the host only. Diagnostic cap
30 min per statement (session `PGOPTIONS`). Variant order alternates per rep.

- All 18 imports rc 0. Wall time (s), median (min–max) of 3: O unbridged 42.4 (41.7–43.9), repeat 45.6 (45.0–46.6),
  bridged 46.3 (46.1–47.4); M unbridged 42.9 (38.9–43.9), repeat 46.7 (38.3–48.7), bridged 48.2 (37.3–50.1). On this
  base the original finished as fast as the fix in all three runs (it did not take the quadratic plan there), so there is
  no time difference to see.
- O vs M, every rep and step: 9 of 10 tables EQUAL by full-row digest. `data_issues` (7,039 rows) differs only in which
  `id` each row received: per-column digests ordered by `id` differ for `entity_id`, `description`, `details` and
  `issue_key`, while the digest of every column except `id`, as an unordered set, is EQUAL (`imports-explain.txt`). The
  plan inserts the same rows in a different order. Nothing reads a `data_issues.id` value across imports.
- Idempotency (unbridged vs repeat, each variant, each rep): no table changed except `import_batches` (+1 row, the new
  batch) and `draft_picks.import_batch_id` (each pick is re-stamped with the latest batch; every other column EQUAL).
  This is the importer's existing behaviour and is the same in O and M.
- Determinism: each variant and step gives identical content across its 3 reps.

## 6. DEV-shaped copy (`scripts/restore-dev.sh`, `measure/dev/summary.md`, `plans-dev.txt`, `measure/devlong.json`, `imports-dev.md`)

The latest verified DEV backup (`afldb_dev` dump of 23 Dec 2026 15:54Z, from the `cycle-20261223b` DEV deploy) was
**read**, and restored into this stream's own cluster as `afldb_v2_g427dev_test`. Table data was **not** restored for
`auth_*`, `beta_*`, `admin_invites`, `nl_search_*`, `app_health_events`, `data_submissions`, `data_submission_rows`,
`data_edits` and `data_issue_adjudications`. pg_restore rc 1, with 9 errors, all expected: foreign keys to the
unrestored `auth_users` rows, and extension ownership. Then ANALYZE. Shared DEV itself was not touched.

- **The precondition holds on DEV.** DEV has **0** matching-backlog persons (5,057 DraftGuru persons;
  `is_matching_backlog` MCV `{f}` = 1.0), 70 `data_issues` rows (7 pages), and no `unlinked_player_with_games` rows. Stream
  V wrote that DEV's statistics carry an open backlog. On this backup they do not: DEV is in exactly the
  "committed statistics say no backlog" state that makes an in-transaction backlog estimate 1 row.
- Writer, fresh copy per run, 5 reps × 2 passes, ms:

  | state | O | M | plans |
  |---|---|---|---|
  | as restored (backlog 0) | 0.2, both passes | 0.2 | NL Anti, both; 0 rows; EQUAL |
  | stale (3,519 unlinked) | **0 of 10 completed** within 120 s | 289 (243–294) / 277 (240–282) | O: NL Anti over inlined `accepted`, every run, default planner |
  | forced | 0 of 10 completed | 302 (292–2,159) / 465 (295–2,620) | |
  | committed | 313 (295–336) / 296 (283–306) | 321 (294–340) / 299 (290–311) | Hash Anti, both; EQUAL (3,519 opened) |

  With only 7 `data_issues` pages, the default planner chose the nested loop over the inlined `accepted` for the original
  in all 10 runs (estimated cost 16.06; `plans-dev.txt`). On a DEV-shaped database the quadratic plan was the default
  in every run, not a knife-edge.
- **Run to completion once** (one run each, the stale state, the default planner, a 60 min diagnostic cap, load ~7):
  O **1,255,371 ms**, lookup loops **12,383,361 = 3,519²**, 2.32 × 10⁹ shared-buffer hits. M **286 ms**, `accepted`
  loops 1, lookup loops 3,519, 74,400 hits.
- **The real importer** (unbridged, repeat and bridged steps as in §5, 1 rep each, grants applied to the copy with
  `tools/db/privileges.ts --target test`, which the no-privileges restore omits): O unbridged **1,543 s**, M unbridged
  **42 s**. Repeat: O 48 s, M 45 s. Bridged: O 58 s, M 46 s. All rc 0, and all 10 tables EQUAL at every step.
  Idempotency is as in §5.
- What this does and does not show. A routine DEV pull is bridged, and leaves the backlog near 0, so it takes the fast
  path whichever variant runs. The quadratic path needs an import that, in one transaction, creates a large backlog on
  top of committed no-backlog statistics: an unbridged import, or a source or bridge change that withholds many
  persons. Production was not examined (no access this cycle). It is presumably in the same no-backlog state, but that is
  unverified.

## 7. Regression coverage

- `tests/integration/release-gates.test.ts` "computes the accepted set once, even on pre-import statistics and a
  nested-loop plan (AFLDB-ISSUE-427)": on the bridged base, in the stale state with nested loops forced (transaction-local
  `SET`, rolled back): the plan has exactly one `CTE accepted`, which owns the latest-resolution lookup, and `desired`
  reads it only through CTE Scans; the same text with the fence removed is the in-test control (no `CTE accepted`, lookup
  inside `desired`). Then executed (rolled back): `accepted` loops = 1, lookup loops ≤ backlog, open issues + accepted =
  backlog. No clock, no threshold.
- `tests/draftguru-import.test.ts` (DB-free source contract): pins `accepted AS MATERIALIZED (`.
- **Proved to discriminate** (Linux, Node 22.23.2, branch head `e0a14182`; `tests/`):
  - integration negative control: with the original file put in place of the fixed one in the checkout, `-t "AFLDB-ISSUE-427"`
    gives **1 failed / 87 skipped, rc 1**. The test fails at `release-gates.test.ts:978` ("expected [] to have a length
    of 1": no `CTE accepted` node). The file was then restored, and the tree is clean.
  - positive control (fixed file): **1 passed / 87 skipped, rc 0**.
  - DB-free negative control (the same swap, `-t "one tracked statement"`): **1 failed / 55 skipped, rc 1**, failing on the
    MATERIALIZED pattern. Fixed file: 56/0/0, rc 0.

## 8. Tests (`tests/`; streamanator, Node 22.23.2, branch `claude/c24-427` at `e0a14182`, every job under the cycle semaphore)

| run | command (per `docs/testing.md`) | passed / failed / skipped | exit |
|---|---|---|---|
| integration `release-gates` | per-file mode, copy of the bridged base | 88 / 0 / 0 | 0 (15 s) |
| integration `draftguru-import` | per-file mode, copy of the bridged base | 35 / 0 / 0 | 0 (1,406 s) |
| integration `player-matching` | per-file mode, copy of the bridged base | 27 / 0 / 0 | 0 (16 s) |
| negative control, integration | original SQL in place, `release-gates -t "AFLDB-ISSUE-427"` | 0 / 1 / 87 | 1 (expected: `:978`, no `CTE accepted`) |
| positive control, integration | fixed SQL, the same filter | 1 / 0 / 87 | 0 |
| negative control, DB-free | original SQL in place, `draftguru-import -t "one tracked statement"` | 0 / 1 / 55 | 1 (expected: MATERIALIZED pattern) |
| DB-free `draftguru-import` | fixed SQL | 56 / 0 / 0 | 0 |
| full DB-free suite, with the retained 2025 rehearsal source root | `vitest run --exclude "tests/integration/**"` | 14,856 / 0 / 22 (220 files passed, 1 skipped) | 0 (953 s) |
| full DB-free suite, without the root | the same | 14,854 / 0 / 24 (220 files passed, 1 skipped) | 0 (878 s) |

The DB-free totals equal the main baseline (14,856 / 0 / 22 and 14,854 / 0 / 24). The new DB-free assertion sits inside
an existing test, so the counts do not change. The skips are the existing environmental ones: the whole
`special-records-replay-parity` file (19 tests, environment-gated) and single cases in `db-test-rebuild`,
`fitzroy-core-import`, `external-grids-import`, and, without the root, 2 more in `v2-brownlow-production-correction`.
Each negative control swapped the file in the stream's own checkout and restored it with `git checkout --`; the
checkout was clean afterwards. No V-2 statement timeout occurred in this cycle's `player-matching` run, so no re-run
was needed.

## 9. Not done, and why

- The issue's suggested async, time-bounded `spawn` in `draftguru-import.test.ts` was not added. With the fence the hang
  mechanism is gone; a wall-clock bound on importer runs (40–333 s observed, load-dependent, V-2) is exactly the kind of
  threshold the owner asked not to add, and killing the Python child would not stop a backend still executing the
  statement (it only notices the closed socket when it next writes), so it would not prevent the cascade either.
- The residual linear cost (one `data_issues` scan per backlog person, O(backlog × data_issues), present before and after
  the fix: `scale4`) is unchanged. An index for resolved rows by `(issue_type, issue_key)` would remove it but needs a
  migration (≥ 121), which must not merge to `main` before the CAND-M release (RR3); not proposed as part of this issue.
