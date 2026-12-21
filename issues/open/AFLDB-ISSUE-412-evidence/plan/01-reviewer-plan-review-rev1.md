# Return 01: afldb-reviewer plan review of PLAN.md rev 1 (received 2026-12-21, verbatim)

## Plan review: AFLDB-ISSUE-412 plan rev 1 (Duty A, launch review)

**Verdict: PASS-WITH-MED.** No CRIT or HIGH. Twelve MED findings to fix in-plan before S2. Nothing in the plan as written violates a hard limit, but several steps would breach one or miss the owner's criteria if executed the obvious way from precedent scripts.

I read the plan, the owner request, the worker report, the listed repository files in `D:\dev\afldb-main`, and the ISSUE-363 entry only. I ran no commands, edited no code and wrote no file (no `PLAN-REVIEW.md`; this return is the artifact). Host state (which rem3 paths still exist, free ports) is unverified by me.

### Findings

**F-001 MED (S7, S10): one tier S template cannot be the base for every integration file.**
- The repository records several intended bases:
  - `v2-coleman-publication`: schema-only; it refused a populated base with 28 skipped (`docs/v2/evidence/remediation-20261114/run3/integ/README.md:24,126-128`). Run 4 item 5 changed its teardown (`issues.md:55771`), so re-verify the current behaviour.
  - Two Brownlow suites: name-pinned dedicated clones (`tests/integration/v2-brownlow-eligibility-2025-rehearsal.test.ts:23`, `v2-brownlow-production-correction.test.ts:23`), built from retained 2025 artefacts, not from the rebuild (`run-rebuilt.sh:21-22`).
  - `settle-afl-api` OD-5: a dedicated `afldb_v2_rb_<x>_test` clone, never the base (integ README:27,137-140).
  - `isolated-populated-lifecycle`: destructive; rb-named database, `AFLDB_POPULATED_LIFECYCLE=1`, and the only file in its invocation (`isolated-populated-lifecycle.test.ts:40-51`).
  - Gridley G-a/G-b: tier P (`docs/v2/isolated-rebuild.md:154-158`).
- ISSUE-363 run 4 already classified the residue as "dedicated clones, OD-5 rebuild names" (`issues.md:55774`).
- Required change:
  - S7 outputs a suite-to-base matrix, started from `run4/QUALIFICATION-4.md`, `run4/FAILURE-LEDGER-4.md` and `backlog-20261121/issue363-tierp/README.md`, not inferred from schema-only failure texts.
  - S10 runs each group on its base.
  - Brownlow clones run only if the artefacts' provenance is shown to be non-production (`docs/v2/linux-verification-2026-10-28.md`); otherwise record them as blocked with that reason.
  - Never restore `afldb_prod-20261104T021037Z.dump` (integ README:6-7).

**F-002 MED (S7): "the template is never written" is not true as planned, and has no acceptance check.**
- Per-file mode covers only `tests/integration/*.test.ts` (`packages/testing/src/per-file-db-policy.ts:322-328`).
- DB-backed blocks outside that directory hit the base directly:
  - `tests/special-records-replay-parity.test.ts:100-124,345` (INSERTs at :209, :237, :349);
  - `tests/fitzroy-core-import.test.ts:2343-2344,2470`.
- The template name `afldb_v2_rb_i412_test` is exactly the name gate that un-skips OD-5 and the populated lifecycle (`tools/db/rebuild-test.ts:304`).
- Required change:
  - Never run vitest under `isolated-pg run <template>`.
  - Every run uses a fresh non-rb-named `create-db --template` copy as its base (pattern: `run-rebuilt.sh:136,224`).
  - Never set `AFLDB_TEST_PER_FILE_DB_PREFIX` (`run-rebuilt.sh:29,70`).
  - Acceptance: whole-database fingerprint of the template (the `fp.sql` method, `issues.md:55814`) is equal before the first copy and at S12.

**F-003 MED (S7): DraftGuru bridge recipe is missing, and the cited doc section is stale.**
- `docs/v2/isolated-rebuild.md:97-101` names the v2 parent and a two-pass rebuild. The current recipe is in `run3/rebuild/README.md:68,82,89-92`:
  1. Rebuild bridgeless.
  2. Export the child read-only with `export_person_bridge.py --resolve-against isolated` and parent `data/reference/draftguru-person-bridge-20260918-v3.json`.
  3. Import it into a second template copy with `import_draftguru.py --label annual-html-20260826 --bridge <child>`.
  4. Run `ANALYZE`; without it the club-comparison performance ceilings fail (`run-rebuilt.sh:216-219`).
- Keep the child outside the checkout: `.gitignore:127-129` un-ignores JSON in `data/reference`, so an in-tree child dirties the tree.
- Export `AFLDB_DRAFTGURU_BRIDGE` as an absolute path for every DB vitest run:
  - `draft-linkage.test.ts:34-35` otherwise falls back to the tracked v2 `afldb_test` child and derives wrong expectations;
  - `draftguru-import.test.ts:266-270` restores the bridge only when the variable is set.

**F-004 MED (S7, S8, S10): launch environment is unstated.**
- Importer-role DSN: `AFLDB_TEST_IMPORT_DATABASE_URL` and the other role DSNs exist only under `isolated-pg run` (`tools/v2/isolated-pg.ts:384-400`). Per-file mode rewrites them to the copy (`per-file-db-policy.ts:304-319`). Rule: every DB run goes through `isolated-pg run <base>`; DSNs are never hand-exported.
- Per-file admin role: `afldb_owner` is NOCREATEDB (`isolated-pg.ts:253`). Without `AFLDB_TEST_PER_FILE_ADMIN_USER=afldb_v2_super` and `AFLDB_TEST_PER_FILE_ADMIN_PASSWORD_FILE=$W-pg/secrets/superuser.pw` (`per-file-db.ts:6-15,59-60`), every file fails at create. These are a path and a role name, not a secret.
- Rebuild: needs `AFLDB_REBUILD_CAPTURE_ROOT` outside the checkout (`rebuild-test.ts:469`), a `--plan` pass first, and `NODE_OPTIONS`/`NODE_PATH` unset (`rebuild-test.ts:1443`).

**F-005 MED (S7, S8, S12; credentials and protected resources): SQL probes have no stated mechanism, and the natural precedent leaks.**
- `run3/integ/run-rebuilt.sh:170,218` pass `"$AFLDB_TEST_DATABASE_URL"` to `psql` as an argument, so the password is in argv.
- The same script reads the DEV checkout (:41), uses `/home/arm/i250/afldb/.venv` (:106) and takes a lock under `/mnt/ssd/afldb-rem3-base` (:40).
- Required change:
  - Run-3 and run-4 host scripts are reference only; never execute them.
  - Ad-hoc SQL goes through a node script reading the environment inside `isolated-pg run`, or `tools/db/psql.ts`.
  - No `psql <DSN>`, no `set -x`, no `pkill -f`.
  - Strip `postgres://` lines from logs (`run-rebuilt.sh:125`) and scan all evidence for DSNs before each commit (S1, S10).

**F-006 MED (S4, owner section 3): the Python fact in plan lines 14-16 is incomplete.**
- There are five resolution idioms across about 60 sites, not one outlier:
  - `resolveTestPython`: 7 sites.
  - `AFLDB_PYTHON ?? .venv ?? system`: about 30 sites (for example `tests/fitzroy-core-import.test.ts:35`, `tests/integration/awards-reload-links.test.ts:69`).
  - `PYTHON ?? system`: 17 suites that ignore both `AFLDB_PYTHON` and `.venv` (for example `tests/all-australian-source.test.ts:30`, `tests/under-22-importer.test.ts:17`).
  - `AFLDB_PYTHON ?? system`: `tests/gap029-assembly.test.ts:166`, `tests/gap029-outcome.test.ts:179`.
  - `AFLDB_TEST_PYTHON`: `v2-coleman-publication.test.ts:778`.
- Required change: S4 records this inventory and either converges all on `resolveTestPython` (mechanical, one commit) or documents which suites deliberately run the system interpreter. Preflight checks the interpreter that `resolveTestPython` returns.

**F-007 MED (S5, S10): silent skips and vacuous passes on missing prerequisites are outside S5's scope.**
- In `tests/draftguru-acquisition.test.ts`:
  - :44 `itPy = canSpawn ? it : it.skip`;
  - :721 `itCsvCorpus` skips when `data/sources/draftguru/full-history-20260826` is absent (:170), a dataset not in the plan's staged list;
  - :1785, :1940, :1978, :2158, :2214 `if (!existsSync(...)) return; // gitignored snapshot`.
- `tests/fitzroy-core-import.test.ts` has 13 `skipIf(!canSpawn)` gates (from :423).
- The same idioms occur 47 times in 11 files.
- Required change:
  - S5 inventories them and converts those in the two named files to explicit failures.
  - Name `full-history-20260826` as present or exactly missing.
  - Record sha256 for the unpinned DraftGuru `parsed/` and `http/` files (`run3/rebuild/README.md:59-61`) that tests read (`draftguru-acquisition.test.ts:1974`).
  - S10 adds a skip ledger with every skip attributed to a reason; tests under a failed `beforeAll` (vitest reports them as skipped) count as unexecuted.

**F-008 MED (S9, S10): the `test:unit` / `test:integration` split leaves suites unexecuted.**
- DB-backed blocks outside `tests/integration` skip without a DSN and are absent from `test:integration` (the two files in F-002).
- 14 non-integration test files reference `AFLDB_TEST_DATABASE_URL`.
- Required change: enumerate them, include the DB-backed ones in the integration command by explicit list, and show them in the S10 table.

**F-009 MED (S3): "counts reconcile with the worker's" is the wrong check.**
- The worker measured at `b5974982`; S3 runs at `faef8899`, with PRs #79 to #89 between.
- Required change: compare failing-test id sets and explain each difference by file, or also run cell (a) at `b5974982`.

**F-010 MED (S7): no branch for a rebuild failure, and the template can go stale.**
- A tier S rebuild at `faef8899`/ledger 119 has no precedent in the repository records I read: run 3 was `6d5388ea`/118; tier P was validated at `7d92042f`.
- Required change:
  - On a PRECHECK or validation failure, edit no pin, contract or expected value. Record it as a candidate genuine regression under a new issue.
  - Fall back to the published bridgeless dump `afldb_v2_rb_rem3-6d5388ea.dump` (sha256 `d8397aab…65c63`, built from sources, `run3/rebuild/README.md:81,126`): read-only copy, restore per its `RESTORE.md`, then migrate and apply privileges to 119.
  - Rebuild the template if any later commit touches `src/db/migrations`, `tools/db`, `tools/migration`, `tools/rebuild` or `data/`.
  - Staging: copy coaches `raw/` and the tar only, because `parsed/` is tracked (`run3/rebuild/README.md:48`). Acceptance: `git status --porcelain` is empty after staging and after creating `.venv`.

**F-011 MED (owner sections 7, 9, 10): criteria not covered.**
- Parallel execution is not investigated. `vitest.config.mts:24` sets `fileParallelism: false`; state the finding and add one parallel per-file run or a reasoned N/A.
- The "stale background-worker indicator" needs an explicit conclusion in S12.
- `package.json` has no `engines` field, so the preflight Node-major check needs a stated authority (Linux v22.23.2 against workstation v26.13.1).
- The hashed requirements file is Linux cp312 only (`tools/rebuild/python-runtime.requirements.txt:19-20`). Windows Python-backed suites cannot be provisioned from it; declare them under D1, with no ad-hoc or global `pip install`.

**F-012 MED (S11): fix the stale recipe the new doc will link to.**
- `docs/v2/isolated-rebuild.md` sections 3 and 5 are stale (v2 parent, 89 checks, old baseline; noted at `run3/rebuild/README.md:100`). Correct them in S11.

**LOW / INFO (no work):**
- Port 557xx avoids ISSUE-350's stopped cluster on 55493 (`issues/open/AFLDB-ISSUE-350.md:186`) and 55432/55433/55651/55660/5567x. A liveness probe alone would not see a stopped cluster.
- Prefer `npm run preflight -- --mode test` on the existing `tools/dev/preflight-core.ts` and `tests/workflow-preflight.test.ts` over a new tool and test file (CLAUDE.md section 10).
- S12 deletes by literal path only, with no glob near `/mnt/ssd/afldb-i350-*`.
- The ISSUE-350 close-out will also edit `issues.md`, `IssuesIndex.md` and `CHANGELOG.md`; leave its rows alone and rebase.
- A real `npm ci` in `$W/src` is required, as planned; the rebuild walks `node_modules` and refuses links leaving the checkout (`rebuild-test.ts:1390-1399`).

### Answers to the five questions

1. **Step order:** safe with F-002, F-003 and F-010 applied. Reading sources only from the rem3 copies is sound. Rebuilding at 119 is legitimate but unproven, so it needs the failure branch. Per-file copies protect the template only if vitest never targets it.
2. **Protected resources and credentials:** nothing in the plan text does either. The exposure is reusing the run-3 scripts (F-005).
3. **Tier S as minimum seed:** right as the default seed, wrong as the only base (F-001). Bridge and importer-role gaps are F-003 and F-004.
4. **D1 to D4:** below.
5. **Uncovered criteria:** F-006, F-007, F-008, F-011.

### Rulings

- **D1: explicit reason-carrying skip.** Key it strictly on `process.platform`, never on a capability probe, following the existing convention at `tests/prune-not-found.test.ts:261,355`. Use it only after a portability attempt fails. Put the reason in the test title, count and document it, and never use it for missing psycopg or data.
- **D2: retire `AFLDB_TEST_PYTHON`.** `v2-coleman-publication` uses `resolveTestPython` with no alias; a first-priority alias would keep the inconsistency. Preflight fails with a rename message if it is set without `AFLDB_PYTHON`. Keep "absence fails, never skips" (`v2-coleman-publication.test.ts:786`) and update the messages at :816 and :825. Do not edit historical evidence scripts.
- **D3: preflight only.** `tests/integration/guard.ts` is imported by every integration file, including suites whose designed base is schema-only, so a global fail-fast would convert passing suites into failures. Preflight should report the detected base tier and accept an expected tier. A per-suite `requireSeededBase()` is acceptable only where the current failure message is unclear.
- **D4: yes, schema-only stays supported.** It is a declared base for the suites designed for it, never the general integration environment. The docs say so, and schema-only results do not count toward seeded-suite acceptance.

JSON: role reviewer; verdict PASS-WITH-MED; findings F-001..F-012 MED, F-013 LOW; escalated_to none; edits_made [].
