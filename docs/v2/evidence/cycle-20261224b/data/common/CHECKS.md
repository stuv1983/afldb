# Checks, stream data (c24b)

streamanator, Node v22.23.2, clean checkout, through the cycle semaphore. Later commits change only this file.

| Check | Head | Result |
|---|---|---|
| Typecheck; lint gate | `af75c348` | exit 0; exit 0 (at `61967f42`, same code: ratchet 338 in 43 = baseline) |
| DB-free suite | `af75c348` | **exit 1: 14,966 passed, 1 failed, 25 skipped** (14,992) |
| The failed file alone, `tests/db-test-rebuild.test.ts` | `af75c348` | exit 0: 1,221 passed, 0 failed, 1 skipped |
| Production build | `61967f42` | exit 0, BUILD_ID `VWMXyNqvBO_Em42BqNYje` |

- The failure is a 30 s test timeout in the case that walks the whole `node_modules` tree; it took 45.7 s while other streams' jobs ran. This branch does not
  touch that code.
- An earlier suite run at `61967f42` is void: the command lost the integration exclude, and the git-ignored source snapshots were not staged.
- Integration suites were not run: no query, migration or importer changed.
- Skips by file: `special-records-replay-parity` 19, `v2-brownlow-production-correction` 2, and 1 each in `db-test-rebuild`, `external-grids-import`,
  `fitzroy-acquisition`, `fitzroy-core-import`. The c24 runs recorded 24; the one extra was not traced.
