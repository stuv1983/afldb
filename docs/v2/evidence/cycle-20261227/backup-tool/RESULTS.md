# Results (streamanator, 26 Dec 2026 21:40 to 22:50 UTC)

| Check | Revision | Passed / failed / skipped | Exit |
|---|---|---|---|
| `tests/archive/harness.py` | `8420f4ca` | 85 / 0 / 0 | 0 |
| `tests/archive/pg_harness.py` (PostgreSQL 16) | `f87b1a59` | 10 / 0 / 0 | 0 |
| `tests/archive/container_harness.py`, a local image | `8420f4ca` | 4 / 0 / 0 | 0 |
| `tests/archive/mutants.py --jobs 4` | `f87b1a59` | 58 of 63 caught, **5 survived** | recorded as 1 |
| the 5 survivors, each against the corrected case | the commit that adds this file | 5 of 5 caught | 1 each, as wanted |
| `npm run test:unit` | `f87b1a59` | 15,335 / 0 / 26 | 0 |
| `npm run typecheck`; `npm run lint:gate` | `f87b1a59` | passed; passed | 0; 0 |

- **The five survivors were gaps in the tests, not in the program:** symbolic link as managed directory, size of an older dump, retention
  after a problem, an exported file written twice, the message for a secret key. Five cases were corrected. The full mutant run was not repeated.
- The 26 skipped tests are in seven other files; none belongs to this tool.
- The restore check first took minutes at `initdb` on the busy disk; it no longer syncs its throwaway cluster.

## Real schema (`8420f4ca`, dump of 38,879,874 bytes, 120 migrations)

```text
run ok, verify ok, status OK
restore-check ok: tables 106, players 13365, matches 17056, player_match_stats 695499, migrations 120,
                  leading_career_games 442, careers_equal_to_match_rows 13363
```

An earlier revision of the tool gave the same values.

## After review round 1 (27 Dec 2026, 01:30 to 03:20 UTC)

The restore check now runs with reduced rights, each destination has a time limit, and the harness has more cases.

| Check | Revision | Passed / failed / skipped | Exit |
|---|---|---|---|
| `harness.py` | `4169c191` | 95 / 0 / 0 | 0 |
| `pg_harness.py` | `7dba70ee` | 15 / 0 / 0 | 0 |
| `mutants.py --jobs 4` | `7dba70ee` | 82 of 83 caught, **1 survived** | 1 |
| the survivor (export on an unknown disk), against the corrected case | `4169c191` | caught | 1, as wanted |
| `vitest run tests/archive-tool.test.ts` | `4169c191` | 102 / 0 / 0 | 0 |
| typecheck; lint:gate | `4169c191` | passed; passed | 0; 0 |

- `4169c191` changes only `harness.py` against `7dba70ee`. The full mutant run was not repeated, nor were `container_harness.py` and the full unit suite.
- **The real schema restores with reduced rights**, extensions included: a dump of `afldb_dev` without account data (38,879,874 bytes,
  120 migrations) gave the same seven values as above. This is not a restore of a production dump.
