# F-B1 fix: Linux validation (c23b, stream B, 23 Dec 2026)

This validates commit `398fad96` (the `tools/maintenance/offhost-pull.sh` F-B1 fix and its regression case). It was run at branch
head `cc5b4a7f058b4a971dde3420817baf92ae756b46`.

- **Host:** streamanator, as `arm`.
- **Checkout:** a fresh clone of a transported bundle of `claude/c23b-dr2`, bundle sha256 `b7e195cf…efd4b`, in
  `/mnt/ssd/afldb-cycle-20261223b/B/val/src`.
- **Recipe:** stream V's (`scripts/`): staged `data/sources` snapshots, `npm ci`, the hashed `.venv`.
- **Runtime:** Node v22.23.2, npm 10.9.8, Python 3.12.3, psycopg 3.3.4.
- **Database:** none. No database variable was set, and there was no `.env`.
- **Semaphore:** typecheck and the suite ran through `heavy.sh`.

| Step | Command | Result | Exit |
|---|---|---|---|
| preflight | `npm run test:preflight` | ready | 0 |
| focused | `vitest run tests/deploy-web-unit.test.ts` | **47 passed / 0 failed / 0 skipped** | 0 |
| focused F-B1 case | `vitest run tests/deploy-web-unit.test.ts -t "F-B1"` | 1 passed; the other 46 were filtered out by `-t` and reported as skipped | 0 |
| typecheck | `npm run typecheck` | clean | 0 |
| **DB-free suite** | `npm run test:unit` | **14,794 passed / 0 failed / 24 skipped** (221 files: 220 passed, 1 skipped) | **0** |
| negative control | the F-B1 case against the **pre-fix** bytes (`git show 79c755ae:tools/maintenance/offhost-pull.sh`, `d9544e26…`) | **1 failed**: `expected '750' to be '700'` at `tests/deploy-web-unit.test.ts`:633. The file was restored afterwards (`bdd734a0…`, status clean) | 1 (expected) |

**Skips.** The 24 skips are the documented DB-free set (`docs/testing.md` §9, no source root), and are listed one by one in
`logs/unit-noroot-summary.txt`:

- 18 in `special-records-replay-parity`;
- 2 in `v2-brownlow-production-correction` (ISSUE-413, no source root);
- 1 each in `db-test-rebuild` (needs a non-22 Node), `external-grids-import` (needs `AFLDB_LEGACY_SQLITE`) and
  `fitzroy-core-import`;
- 1 skipped file.

A skip is not a pass. Against the 14,793 / 0 / 24 run at `main` `570c90cc` (cycle-20261223 stream V), the only change is the one
new test.
