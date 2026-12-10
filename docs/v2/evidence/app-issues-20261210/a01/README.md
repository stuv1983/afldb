# AFLDB-ISSUE-384 follow-up A-01: verification evidence (10 Dec 2026)

Commit under test: `9dcf8714a21467af48b71568877422c289ca5e9b` (branch `claude/issue-384-a01`), run on the DEV
host `streamanator` in the disposable workspace `/mnt/ssd/afldb-i391-a01-20261210T0458Z` (built from `git archive`
of the pushed commit, `npm ci`, deleted afterwards). No live DEV file, service or release was touched; no data was
written.

| File | What it shows |
|---|---|
| `a01.sh` | The driver: fresh workspace, `npm ci`, the focused unit suite, the first-kick-goal integration suite. |
| `unit.txt` | `tests/player-link-mutations.test.ts` **187/187 passed** (Linux, Node 22.23.2). |
| `integration.txt` | `tests/integration/first-kick-goal-reload-links.test.ts` **23 skipped**: the suite needs `AFLDB_TEST_IMPORT_DATABASE_URL` (the import-role DSN), which the DEV `.env` does not carry. Not a pass; recorded as a gap. |
| `a01-readonly.test.ts.txt` | A throwaway read-only vitest (one connection, `default_transaction_read_only = on`, database name asserted) that runs the new 2024+ shape query and `findMatchForRound` against the stored first-kick-goal rows. Never committed under `tests/`. |
| `a01-readonly-dev.txt` | Against `afldb_dev`: shape counts arrive as numbers (`::int`); 2024 `{4,9,194}`, 2025 `{4,9,194}`, 2026 `{5,9,193}` all read `opening-round`; **all 18 linked 2024+ rows reproduce their stored `match_id` (0 mismatches)**, including fkg-320 on 16626. **PASS.** |
| `a01-readonly-test.txt` | Against `afldb_test`: 2024 and 2025 read `opening-round`; 2026 has no matches there (`{0,0,0}`, `undecided`, so the resolver returns null rather than guessing). 1 of 14 rows differs: fkg-320 is stored on **16829** and the resolver derives **16626**. That is the ISSUE-384 Defect 2 row: `afldb_test` was never reloaded with the fixed importer, so it still carries the old exact-first link. The difference is the 384 fix, not an A-01 regression. |

Unit coverage of A-01 itself (in the commit): the three 2027 `resolveLink` cases (round 2 partly loaded gives
`match_id` null and no fallback query; a complete Opening Round season shifts; a season whose round 1 is as large as
round 2 takes the exact round) and four `openingRoundVerdict` cases (including that string counts throw, which
guards against int8-as-string). Negative control on the workstation: the five new resolver cases fail against the
`origin/main` resolver.
