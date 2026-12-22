<!-- DOC: AFLDB-ISSUE-418 evidence (overnight 22-23 Dec 2026, stream C): the ladder label contract versus the 2026 witness -->

# AFLDB-ISSUE-418: ladder label contract (1,622 pairs) versus the 1897-2026 witness

Host streamanator, Node v22.23.2, Python 3.12.3 (in-tree `.venv`, psycopg 3.3.4). Branch `claude/on-418` from origin/main
`4c39faa9`. The witness bytes are a read-only copy (`cp -a`) of the approved staging
`/mnt/ssd/afldb-rem3-rebuild-20261114/cand/data/sources/afltables/fitzroy_core/c2-2026-final-ladder-v1` (130 files, every
sha256 equal to the tracked manifest); the predecessor `ladder-20260828` bytes were read in place at
`/mnt/ssd/afldb-close-20261108T061620Z/data/sources/afltables/fitzroy_core/ladder-20260828` (129 files, every sha256 equal).
Nothing was written to either source. Logs in [`output/`](output/), scripts in [`scripts/`](scripts/).

## What each (label, season) pair means

A pair is one row of the fitzRoy 1.8.0 `fetch_ladder_afltables` output: the **modernised** club label (one per
organization across all time: `Sydney` back to 1897, `Footscray` forward past 1997, `Brisbane Lions` back to 1987,
`North Melbourne` across the Kangaroos era) for one season in which that club played home-and-away matches. The witness
is LOCALLY COMPUTED by fitzRoy from AFL Tables results (contract `datasets.ladder.provenance`), not a published ladder.
A club that did not play has no row (wartime withdrawals 1916-1918, Geelong 1942-1943): absence, never a zero row.

## Original source and expected coverage of the 1,622

`tools/rebuild/fitzroy/ladder-source-labels.json` records the exhaustive probe of 2026-08-28 (AFLDB-ISSUE-095 D5):
1897-2025, 129 seasons, 20 labels, 1,622 pairs, stored as spans plus reviewed gaps. The predecessor witness
`ladder-20260828` (requested 1897-2025, 1,622 rows) equals it exactly (`output/evidence418.txt`).

## Current authoritative coverage and the 2026 effect

The accepted witness is now `c2-2026-final-ladder-v1` (ISSUE-316 C2 successor; requested 1897-2026, extraction
2026-10-21; contract `datasets.ladder.coverage` 1897-2026, 130 seasons, 1,640 rows; `full_history.season_range` and
`seasons.json` (2027 in progress) put the completed boundary at 2026). Measured on the bytes:

- 1897-2025: exactly the 1,622 tracked pairs; all 129 files are identical to the predecessor's after line-ending
  normalisation (predecessor CRLF, successor LF: the only byte difference; zero field or value differences).
- 2026: 18 new pairs, the same 18 labels as 2025. Only-acquired = those 18; only-tracked = none.
- Per-season manifest row counts equal the label contract for every season 1897-2025.

So the failure is a **stale test expectation**, not an ingestion defect: the label contract was never extended when the
rollover re-pointed the accepted witness at the 2026 successor (nothing in the rollover owns that file), and the
contract test compared the fixed 1897-2025 measurement with the whole witness. On origin/main `4c39faa9`, with the bytes
staged, `ladder_identity_contract.py` exits 1 with exactly one failure, "the tracked label contract matches the acquired
witness exactly", only-acquired `('Adelaide', 2026), ('Brisbane Lions', 2026), ('Carlton', 2026) ...`
(`output/baseline-4c39faa9-with-bytes.txt`). Nothing ran the script automatically, so it was unseen.

## Future seasons

Each completed season adds one witness season. Pinning a new total each year would be the same defect again. The fix
derives the expected universe instead (below), so a 2027 successor witness passes with no edit if 2027 holds exactly
the lineage's clubs under their 2025 labels, and fails if a club joins, leaves, is renamed or relabelled (for example a
Tasmania licence): those need a reviewed change to `clubs.json` and the label contract.

## The fix (tests only; no application or data change)

`tests/python/ladder_identity_contract.py`:

- Section 2 keeps the measured contract pinned (span 1897-2025, 129 seasons, 1,622 pairs, 20 labels) and adds: no pair
  declared twice, every declared season non-empty, every reviewed absence inside its label's span.
- New section 5b, bytes-free: the expected identities for every season = clubs.json lineage (a nested era such as
  Kangaroos 1999-2007 displaces North Melbourne) minus the label contract's reviewed absences, over the accepted
  coverage range, which must equal the completed boundary (`seasons.json`, `full_history`). It must reproduce the label
  contract exactly over 1897-2025, the coverage and accepted-witness row totals (1,640, derived, not pinned), the season
  count, and every per-season row count in the tracked hash-bound manifest; every later identity needs a reviewed label.
- Section 8 (bytes present): no duplicate pair; acquired seasons = coverage range exactly; EXACT comparison with the
  label contract over its own span; every later season holds exactly the lineage's clubs, each under the label that
  identity carried in 2025, resolving through the real ClubResolver inside its era, no collision; acquired rows = the
  derived total.

`tests/fitzroy-acquisition.test.ts` now runs the script (DB-free suite) and requires the 5b checks; where the bytes are
staged it requires section 8 to have run and passed. `ladder-source-labels.json` gains a `$scope` note only.

## Results

| Run | Result |
|---|---|
| Fixed contract, bytes present | exit 0; 132 PASS, 0 FAIL, 0 SKIP (`output/fixed-with-bytes.txt`) |
| Fixed contract, bytes absent | exit 0; 126 PASS, 0 FAIL, 1 SKIP (section 8, declared) (`output/fixed-without-bytes.txt`) |
| `validate_ladder_witness.py --label c2-2026-final-ladder-v1` | exit 0, all checks passed (`output/validator.txt`) |
| `vitest run tests/fitzroy-acquisition.test.ts`, bytes present / absent | 24 passed, 0 failed, 0 skipped, exit 0 each |
| Baseline 4c39faa9 contract, bytes present | exit 1, the single failure above |

## Corruption evidence (scratch copies only)

`scripts/corrupt418.py` copies a plain extract of the branch plus a copy of the bytes per case, corrupts the copy, and runs
the fixed contract there; byte cases re-hash the copy's manifest and re-bind the copy's contract so the contract's own
checks must catch them. Control exit 0; all 22 corrupted cases exit 1 (`output/corruption-418.txt`). Cases the
pre-existing checks did NOT catch and only the new checks do: B07 2026 `Footscray` relabelled `Western Bulldogs`, B08
2026 `North Melbourne` relabelled `Kangaroos` (the validator passes both), C08 a boundary that no longer matches
`seasons.json`. C05 and C10 also end in a traceback after their FAIL lines (section 7's fixture or the real resolver
refusing the corrupted clubs.json), which is a fail-closed exit 1. The real staged bytes re-validated afterwards.

## CAND-M

No effect on CAND-M (`3439bb3f`) qualification: the defect is a test expectation only, no qualification gate runs this
script (it was run by hand in the ISSUE-416 r2 stream), and the rebuild's ladder-witness stage passes on the same bytes.
CAND-M's own copy of the script still has the old exact check and would report this one failure if run with bytes staged.

## Review fixes (stream RC review, 23 Dec 2026), commit `9902506d`

Changes:

- **B-M1.** The acquired-witness checks are now a separate `it.skipIf(!bytesPresent)` case. It shares one run of the
  script with the bytes-free case. Without the witness bytes, that case is now reported as **skipped**, not passed.
- **B-L2.** The four section 8 scenario strings are now matched with the `PASS  ` prefix.
- **B-L1.** The `$scope` note now names the reviewed path for a post-2025 label: re-measure the source, then move the
  section 2 pins in the same commit.

Linux results (streamanator, Node v22.23.2, Python 3.12.3, rev `9902506d`). Run outputs are in
`output/review-fixes/`.

| Run | Result |
|---|---|
| Contract, bytes staged | exit 0, 132 PASS, 0 FAIL, 0 SKIP |
| Contract, bytes not staged | exit 0, 126 PASS, 0 FAIL, 1 SKIP (declared) |
| `vitest run tests/fitzroy-acquisition.test.ts` (heavy.sh), bytes staged | 25 passed, 0 failed, 0 skipped, exit 0 |
| same, bytes not staged | 24 passed, 0 failed, **1 skipped**, exit 0 |

In the verbose output, the skipped case shows as `[blocked: witness bytes not staged] passes its acquired-witness
section (8)`. The witness bytes were restored after the run (130 entries).
