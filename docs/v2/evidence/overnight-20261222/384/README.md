# AFLDB-ISSUE-384 follow-up A-01 residual / reviewer B2-006: verification evidence (overnight 22-23 Dec 2026, Stream F)

Branch `claude/on-384` from `origin/main` `4c39faa9`; fix commit `94a16c48`. Host `streamanator`, Node v22.23.2.
Workspaces: the `4c39faa9` tree (`git archive`) plus the branch diff (`t384`), or plus only its test diff (`b384`,
the "before" run); `node_modules` from one `npm ci` of the identical lock (sha256 `b00efd0c…`). Database: a private
PostgreSQL 16 cluster (127.0.0.1:55690) holding a seeded base built by `tools/db/rebuild-test.ts --target isolated`
(`AFLDB-FINAL-VALIDATION PASSED: 91 checks`, first_kick_goal_rows 334) plus the DraftGuru bridge child and `ANALYZE`,
per `docs/testing.md` section 4. No DEV or production database was read or written.

| File | What it shows |
|---|---|
| `unit-before-384.txt` | New tests against the base resolver: **8 failed, 187 passed** (exit 1). The 8 are the 4 new B2-006 `resolveLink` cases (2027 with round 2 part-loaded and with only round 1 loaded take NULL on the base; a part-loaded 2026 takes NULL; a declared/loaded contradiction takes the exact round) and the 4 cases of the new pure helpers. The three A-01 cases moved from 2027 to the undeclared 2099 pass on the base unchanged. |
| `unit-after-384.txt` | `tests/player-link-mutations.test.ts` **195/195** (exit 0). |
| `rel-384.txt` | 8 related DB-free files (player-link-mutations, player-links-page, first-kick-goal-source, special-records-admin, special-records-public-filter-contract, v2-module-boundaries, afl-api-rounds, reference-data): **427 passed, 0 skipped** (exit 0). |
| `384-compare.txt` + `f384-compare.test.ts.txt` | Read-only (`default_transaction_read_only`) comparison on a copy of the seeded base: for **every linked first-kick-goal row (334: 316 before 2024, 3 in 2024, 11 in 2025, 4 in 2026)** the base resolver and the new resolver derive the same match (`differ: []`), and both equal the stored `match_id` (0 mismatches). Per season: 2022/2023 declared no Opening Round, loaded no Opening Round; 2024/2025 `{4,9,194}` and 2026 `{5,9,193}` declared and loaded Opening Round; 2027 has no matches (loaded `undecided`) and is declared without an Opening Round, so it now decides `no-opening-round` instead of deriving nothing. The base resolver was a byte copy of `4c39faa9`'s `resolve-names.ts`, placed beside it only in the disposable workspace. |
| `384-integration.txt` | Per-file integration on a copy of the seeded base (8 files): 7 passed, 294 passed; **`first-kick-goal-reload-links` was a whole-file skip** (23) because the git-ignored extract `data/records/first-kick-goal.csv` had not been staged in that workspace; 2 single declared skips (`data-editor` D-257-9 data-dependent, `special-records-lifecycle` the inverse "not configured" case). |
| `fkg-int-t384.txt` | The same suite re-run with the extract staged (sha256 `8f234f3b…`, the pinned one): **23/23 passed** (exit 0). |
| `typecheck-t384.txt`, `lintgate-t384.txt` | `npm run typecheck` exit 0; `npm run lint:gate` PASSED (ratchet 338 in 43 files, unchanged baseline), exit 0. |
| `after-base.sh.txt`, `run-fkg-int.sh.txt` | The drivers. |
