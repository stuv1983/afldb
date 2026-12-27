# `npm run test:integration:all`: mutation results

Revision `6378c8019930be53c379e2a4ee7362d7a8541763`, 2026-12-26 21:47Z to 21:50Z, Linux DEV host, Node 22, isolated PostgreSQL 16 cluster with a
`v2:rebuild` base. Each mutation was made in a disposable clone and reverted; the clone was clean afterwards.
The cluster ran with `fsync`, `synchronous_commit` and `full_page_writes` off (disposable data).

| Mutation | Profile | Exit | What the command said |
|---|---|---:|---|
| none (control, one profile only) | schema-only | 3 | PARTIAL, not the full integration result |
| a failing test added | schema-only | 1 | 28 passed, 1 failed |
| base database missing | od5 | 2 | REFUSED: not a marked isolated database |
| base holds only the schema | od5 | 2 | REFUSED: holds 'schema-only' data, 'seeded' is required |
| required suite wholly skipped (`describe.skip`; vitest itself exits 0) | schema-only | 1 | 0 passed, 28 skipped |
| test worker kills itself (SIGKILL) | schema-only | 1 | 27 passed, 2 skipped, vitest exit 1 |
| integration file not in the manifest | schema-only | 2 | REFUSED: unassigned integration file |
| 2025 source root not set | brownlow-policy | 2 | REFUSED |
| Phase B port not given | all | 2 | REFUSED |
| vitest main process killed (SIGKILL) | od5 | 1 | FAILED: no report |
| the command itself sent SIGTERM | od5 | 143 | INTERRUPTED: no result; its databases were dropped |

The same cases also run in `tests/integration-suites.test.ts` on Linux with a stubbed cluster and real vitest (36 passed, 0 failed, 0 skipped at
`62082f3dc52480cc8d729db4aa91bbb34bba6fd2`; on Windows the 8 end-to-end cases are skipped).
