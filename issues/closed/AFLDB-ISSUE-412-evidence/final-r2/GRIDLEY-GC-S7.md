# G-c (N7) disposition, ISSUE-412 round 2 S7 (22 Dec 2026)

**Classification: obsolete test assumption.** N7 asserted the RAW strict-parity finding list empty, so it failed by
construction on every base while the 118 owner-approved ISSUE-373 findings exist, and could not detect a 119th.
- Not an application defect: the 78 `unsupported` are exactly the approved deferrals
  (`data/reference/gridley-approved-deferrals.json`); the 40 `criterion disagreement` are the owner-approved brother
  differences (D-GAP029-21, D-GAP029-D3, D-GAP029-D4W; `has_brother` requires games > 0); policy conformance 0 unapproved.
- Not incorrect expected results: Gridley keys are the source of record; the disagreements are evidenced and approved.
- Not missing reference data: no overlay changes the 118 (tier S 183, tier P 118).

**Evidence (streamanator, Node 22.23.2, clean tier P overlay `afldb_v2_rb_i412r2p_overlay_test`, fingerprint
`053847e5…2b58`).** Run 1 at `f3ed9f2b` (unmodified N7): 1,212 passed, 1 failed (N7); report 10,209/10,287 cells
solved; strict findings 118 over 113 cells; keyed on board, cell, row, col, category, blocking criterion and Gridley
player: 118 each side, 0 only-in-report, 0 only-in-CSV, 0 duplicates. EQUAL to
`docs/v2/evidence/backlog-20261121/issue373-gc-investigation/failing-cells-118.csv` (sha256
`ab7c94ab02601df85c17f0a801dd8ab1db7163767fde6e78912387b1c8c39bb1`).

**Fix.** `tests/gridley-accepted-residual.ts` (pure helper: reads the tracked CSV, pins its LF sha256 with CRLF
normalised, multiset compare on the full key, enforces 118 findings / 113 cells / no duplicate keys / exact header).
N7 (acceptance mode only) asserts added = [], removed = [], 118 findings, 113 cells; title "…has no failing cells
beyond the accepted ISSUE-373 residual". Diagnostic mode unchanged. Report write, 4 s slow-cell check, G-b and every
`tests/gridley-compat.test.ts` pin untouched; 8 DB-free tests appended there (added, removed, player-swapped and
duplicated findings each fail; CRLF hashing).

**After.** Tier P copy: gridley-corpus 1,221/1,221 (1,213 + the 8 imported DB-free tests). Plain seeded base: 1,218
passed, 3 failed (G-a, G-b, N7: 183 strict findings = the 118 + 65 dataset/coverage gaps, as ISSUE-373 measured for
tier S). Windows `tests/gridley-compat.test.ts` 70/70. tsc and eslint clean.

This supersedes owner decision 7 of 2026-11-22 ("N7 unchanged", ISSUE-373) under the owner authorisation of
2026-12-22; the accepted-residual decision itself is unchanged and the owner may have the test change reverted.
