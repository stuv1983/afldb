# Testing: runtimes, prerequisites, databases and commands

This is the repeatable test workflow (AFLDB-ISSUE-412). It exists so that a session does not have to rediscover why a
suite is red. **Linux is the authoritative test platform**, on the runtimes the hosts run. A Windows run is useful
for quick feedback but it is not the release result.

Start every session with the preflight. It is read-only and names every known environment cause before a long run:

```bash
npm run test:preflight                          # DB-free readiness, plus the database if AFLDB_TEST_DATABASE_URL is set
npm run test:preflight -- --expect-base seeded  # before a full integration run: the database must be the seeded base
```

It checks the Node major, `node_modules`, the Python that `tests/python-interpreter.ts` resolves and whether it imports
psycopg, the retired `AFLDB_TEST_PYTHON`, the git-ignored source snapshots, the platform and, when a test database is
named, its `*_test` identity, migration parity and base tier (schema-only, seeded or partial). Exit 1 means blocked.

## 1. Runtimes

| Runtime | Required | Authority |
|---|---|---|
| Node | **22** (hosts: v22.23.2 under nvm; on streamanator put `$HOME/.nvm/versions/node/v22.23.2/bin` first on `PATH`) | `deploy/afldb.service`, the settle wrappers |
| npm | the one bundled with that Node; `npm ci` in every checkout (a junction or symlink to another checkout's `node_modules` is refused by the rebuild) | `package-lock.json` |
| Python | **3.12** with psycopg 3.3.4 in an in-tree `.venv` | `tools/rebuild/python-runtime.requirements.txt` |
| PostgreSQL | 16 (`/usr/lib/postgresql/16/bin` on streamanator) for the isolated cluster | `tools/v2/isolated-pg.ts` |

**Node 22 is the only supported runtime** (`deploy/afldb.service`, `EXPECTED_NODE_MAJOR` in
`tools/dev/test-preflight-core.ts`, the ISSUE-320 rehearsal runtime record that hash-binds v22.23.2). The preflight warns
on any other major. Round 2 of AFLDB-ISSUE-412 found why Node 26 failed "loads the runner-style CommonJS TypeScript path"
(`Cannot find module 'bound'`): on Node 26 a CommonJS entry whose source the guard's async loader hooks customise runs
under Node's internal ESM-translator `require`, which bypasses the `module.registerHooks` resolve hook. The same path
loaded an unbound `.node` addon without a JS refusal (fail-open). The rehearsal resolution guard
(`tools/v2/rehearsal-resolution-guard.mjs`) therefore now **refuses to install on any Node major but 22**
("Rehearsal runtime refused: Node X is not a qualified major (22)"). On another major, the 15 tests in
`tests/db-test-rebuild.test.ts` "real interpreter resolution boundary" that spawn Node through the guard are declared
skips titled `[requires Node 22: …]` (counted as skipped, never passed), and one inverse test runs only there and proves
the refusal. On Node 22 nothing changes title; a new test proves an unbound `.node` addon is refused. Moving off Node 22
needs the guard reworked and requalified first (tracked separately).

## 2. Python

Every Python-backed suite resolves its interpreter through `tests/python-interpreter.ts` `resolveTestPython`:
`AFLDB_PYTHON`, then `PYTHON`, then `<checkout>/.venv` (`bin/python`, or `Scripts\python.exe` on Windows), then the
system `python3`/`python`. `AFLDB_TEST_PYTHON` is retired (ISSUE-412); the preflight fails if it is set alone.

Create the in-tree venv on Linux from the hash-pinned requirements, never into a global interpreter:

```bash
python3.12 -m venv .venv
.venv/bin/python -m pip install --isolated --require-hashes --no-deps --only-binary=:all: \
  -r tools/rebuild/python-runtime.requirements.txt
.venv/bin/python -c 'import psycopg; print(psycopg.__version__)'   # 3.3.4
```

`.venv/` is git-ignored, so the checkout stays clean. With it in place no variable is needed. The pinned wheels are
Linux cp312 x86_64 only: on Windows point `AFLDB_PYTHON` at an interpreter of your own that has psycopg **and the
`tzdata` package** (Windows has no system zoneinfo; `tools/v2/issue333_o2_common.py` needs `Australia/Melbourne`).
psycopg-binary 3.3.4 has no wheel for Python 3.15; use 3.3.6 or later there (round 2 used 3.3.10 in a throwaway venv).

Without psycopg, about 80 DB-free tests fail (`after-siren-normalisation`, `brownlow-season-artefact`,
`father-son-reconciliation`, `sibling-reconciliation`, `height-reconciliation`, `reference-data`,
`coach-reconciliation`), and so do the explicit interpreter checks in `club-list-sources`, `current-season-import`,
`draftguru-import`, `draftguru-acquisition`, `fitzroy-core-import` and `reference-data` (they used to skip). Every
importer-spawning integration test fails too.

## 3. Source snapshots

Some DB-free suites read git-ignored snapshots under `data/sources/`. They are never committed. A missing snapshot
**fails** the tests that need it, naming the path (`tests/source-snapshots.ts`); nothing skips. The inventory is
`REQUIRED_SOURCE_SNAPSHOTS` in `tools/dev/test-preflight-core.ts`:

| Path | Read by | Provenance |
|---|---|---|
| `data/sources/afltables/fitzroy_core/full-history-20260902` (131 files) | `fitzroy-core-import` | fitzRoy core, accepted 2026-09-02; manifest `docs/rebuild-manifests/afltables_fitzroy_core/full-history-20260902.json` |
| `data/sources/draftguru/annual-html-20260826` (raw/years + derived parsed/, http/) | `draftguru-acquisition`, `draftguru-import` | DraftGuru Stage A; raw pages pinned by `docs/rebuild-manifests/draftguru/annual-html-20260826.json` |
| `data/sources/draftguru/person-html-20260826` (247 files: sample.json, input/, raw/persons, http/, parsed/) | `draftguru-acquisition` | DraftGuru frozen Stage B1 sample; every file pinned in `issues/open/AFLDB-ISSUE-316-dp-proposal-20261025/validation/fixture-inputs.json` |
| `data/sources/draftguru/full-history-20260826` (42 CSV) | `draftguru-acquisition` | DraftGuru browser-export CSV corpus, a non-importable parity oracle |
| `data/sources/afltables/coaches/coaches-20260905/coaches-20260905-raw.tar` | `coach-reconciliation` | AFL Tables coaches raw bundle (387 members), owner-retained RB-1 input; pinned in `tools/rebuild/afltables/afltables-contract.json` |

**Withheld inputs (owner decision, 22 Dec 2026).** Every known copy of the 2025 AFL API acquisition of 2026-10-20
(`afl-api-2025-2026-10-20-014218` fixtures and `afl-api-brownlow-2025-2026-10-20-014218`) descends from the ISSUE-331
quarantined store, and the owner refused those derivatives, together with the retained 2025 Brownlow template. **Never
stage, copy, read or hash any of them.** They are listed in `WITHHELD_SOURCE_INPUTS`: the preflight passes when they are
absent and warns if one is present. The two stage B0 tests in `tests/v2-brownlow-production-correction.test.ts` run only
when `AFLDB_B0_RETAINED_ROOT` explicitly names an owner-authorised root; otherwise they are skips titled
`[blocked: owner-withheld 2025 AFL API snapshot …]` and count as **blocked**, never as passed (a deliberate exception to
round 1's rule that a missing snapshot fails). See section 9 and AFLDB-ISSUE-413.

These are snapshot-contract tests: they pin counts and bytes of the accepted real snapshots, so synthetic fixtures would
not test the same thing. Their logic is also covered by synthetic fixtures elsewhere in the same files.

The integration seed (section 4) needs more: fitzRoy `c2-2026-final-core-v1` (132 files) and the ladder witness
`c2-2026-final-ladder-v1` (130), AFL API `rosters-20260905` (15), AFL Tables `club-lists-20260905` (42), coaches
`coaches-20260905` `raw/` (387) and `coaches-20260905-raw.tar`, DraftGuru `annual-html-20260826`, and
`data/records/first-kick-goal.csv`. Pins: `data/reference/fitzroy-accepted-baselines.json`,
`tools/rebuild/*/*-contract.json`, `data/records/first-kick-goal.source.json`; the rebuild re-verifies every hash.

**Where the bytes are (streamanator, verified 21 Dec 2026).** Copy them read-only into the new checkout with `cp -a`;
never write to, move or delete the sources:

- `/mnt/ssd/afldb-rem3-rebuild-20261114/cand/data/sources/` and `.../cand/data/records/first-kick-goal.csv`: every
  integration-seed input (copies hash-verified in remediation run 3, `docs/v2/evidence/remediation-20261114/run3/rebuild/`).
- `/mnt/ssd/afldb-rem3-qual-20261114/cand/data/sources/`: `full-history-20260902`. Its `person-html-20260826` is
  incomplete (sample.json and input/ only); the complete 247-file copy, equal to every pin, is in
  `/mnt/ssd/afldb-close-20261108T061620Z/data/sources/draftguru/person-html-20260826` (also
  `/mnt/ssd/afldb-verify-20261108T002136Z`).
- `/mnt/ssd/afldb-backlog-20261122-dg/src/data/sources/draftguru/full-history-20260826`.
- The owner-retained RB-1 package holds the C2 pair and the coaches tar
  (`docs/v2/isolated-rebuild.md` section 6). It is read-only and never cleaned.

Copy only `raw/` and the tar for coaches (its `parsed/` is tracked). Afterwards `git status --porcelain` must be empty.

## 4. Integration database

Integration tests issue real writes. They run only against a database whose name ends in `_test`
(`tests/setup.ts`, `tests/integration/guard.ts`). **Never point a run at `afldb_dev`, production, or a shared
`afldb_test` that another issue is using.** Use your own isolated cluster in a fresh workspace.

### Bases

| Base | What it is | Valid for |
|---|---|---|
| **Seeded (tier S)** | `tools/db/rebuild-test.ts --target isolated` from the source snapshots (30 stages, 91 checks), plus the DraftGuru bridge child imported and `ANALYZE` | the integration suite as a whole |
| **Schema-only** | `create-db` + `db:migrate:test` + `db:privileges:test` | only suites designed for it (for example `v2-coleman-publication`); about 76 integration files fail on it for missing clubs, sources or players |
| Dedicated clones | named clones some suites require (`settle-afl-api` OD-5 `afldb_v2_rb_*_test`, `isolated-populated-lifecycle`, `brownlow-pending-populated` with `AFLDB_POPULATED_REHEARSAL_STATE=1` on a copy of the seeded base, the v2 Brownlow rehearsals) | those suites only; see section 6 |

A migrated empty database is **not** a valid integration environment. `npm run test:preflight -- --expect-base seeded`
refuses one.

### Build the seeded base (streamanator)

```bash
export PATH=$HOME/.nvm/versions/node/v22.23.2/bin:$PATH
W=/mnt/ssd/afldb-<label>-<UTCstamp>          # fresh; never reuse another issue's workspace
export AFLDB_V2_PG_ROOT=$W-pg AFLDB_V2_PG_PORT=<free 557xx port> AFLDB_V2_PG_BIN=/usr/lib/postgresql/16/bin
export AFLDB_PYTHON=$W/src/.venv/bin/python AFLDB_REBUILD_CAPTURE_ROOT=$W/capture-root
unset NODE_OPTIONS NODE_PATH
IR() { node --import tsx tools/v2/isolated-pg.ts "$@"; }      # from $W/src
IR init && IR start && IR roles
IR create-db afldb_v2_rb_<label>_test
IR run afldb_v2_rb_<label>_test -- node node_modules/tsx/dist/cli.mjs tools/db/rebuild-test.ts \
  --target isolated --acknowledge-destroy afldb_v2_rb_<label>_test --plan      # then again without --plan
# bridge child: read-only export from the rebuilt template, kept OUTSIDE the checkout
IR run afldb_v2_rb_<label>_test -- $AFLDB_PYTHON tools/rebuild/draftguru/export_person_bridge.py \
  --resolve-against isolated --parent data/reference/draftguru-person-bridge-20260918-v3.json --out $W/bridge/child.json
# the bridged base is a COPY; the rebuilt template is never written again
IR create-db afldb_v2_<label>base_test --template afldb_v2_rb_<label>_test
IR run afldb_v2_<label>base_test -- $AFLDB_PYTHON tools/rebuild/draftguru/import_draftguru.py \
  --label annual-html-20260826 --bridge $W/bridge/child.json
IR run afldb_v2_<label>base_test -- node -e "const s=require('postgres')(process.env.AFLDB_TEST_DATABASE_URL,{max:1});s.unsafe('ANALYZE').then(()=>s.end())"
# ANALYZE: the club-comparison ceilings need fresh statistics. The DSN is read from the environment inside the child.
```

The rebuild took 574 s on streamanator (21 Dec 2026). Success ends `AFLDB-FINAL-VALIDATION PASSED: 91 checks`. A PRECHECK or
validation failure is a finding: never edit a pin, contract or expected value to get past it. Rebuild the template
whenever a commit touches `src/db/migrations`, `tools/db`, `tools/migration`, `tools/rebuild` or `data/`.

### Database safety checks

- `isolated-pg run` proves the listener belongs to this data directory's postmaster before any credential is used, then
  verifies the database's marker comment and identity, and supplies every role DSN itself (owner, import, auth, app).
  Never hand-export a DSN and never put one in a command's arguments (it lands in `ps` and in transcripts).
- `tests/setup.ts` refuses any test DSN that does not name a `*_test` database; under `isolated-pg` every integration file
  re-verifies loopback, port, cluster and marker (`tests/integration/guard.ts`).
- Per-file databases (`AFLDB_TEST_PER_FILE_DB=all`) are `CREATE DATABASE ... TEMPLATE <base>` copies under generated
  `afldb_v2_pf_*_test` names, dropped when the file ends; refusals in `packages/testing/src/per-file-db-policy.ts`.
- `npm run test:preflight` refuses a non-`*_test` or `afldb_dev`/`afldb_prod` DSN before connecting, and reads the live
  `current_database()` inside a read-only session.
- Never run vitest against the rebuilt template itself: its `afldb_v2_rb_*` name is the gate that opens the
  destructive dedicated-clone suites. Run against a copy with a non-`rb` name.

## 5. Commands

| Run | Command (from the checkout; Linux, Node 22, `.venv`, snapshots staged) |
|---|---|
| Preflight | `npm run test:preflight` |
| DB-free suite | `npm run test:unit` (`vitest run --exclude "tests/integration/**"`) |
| Integration suite | `npx tsx tools/v2/isolated-pg.ts run <copy-of-base> -- env AFLDB_TEST_PER_FILE_DB=all AFLDB_TEST_PER_FILE_ADMIN_USER=afldb_v2_super AFLDB_TEST_PER_FILE_ADMIN_PASSWORD_FILE=$AFLDB_V2_PG_ROOT/secrets/superuser.pw AFLDB_DRAFTGURU_BRIDGE=$W/bridge/child.json node node_modules/vitest/vitest.mjs run tests/integration/ tests/fitzroy-core-import.test.ts tests/special-records-replay-parity.test.ts` |
| Everything | `npm test` (unchanged: every file; integration files fail at load without a database) |

`npm run test:integration` is the same file list without `isolated-pg run`. The two extra files outside
`tests/integration/` hold DB-backed blocks (`fitzroy-core-import` alias reference, `special-records-replay-parity`)
that skip without a test database.

**Both scripts honour `.env`** (`tests/setup.ts` loads it in every worker). `test:unit` is DB-free only when
`AFLDB_TEST_DATABASE_URL` is unset in the shell **and** in `.env`; otherwise its 20 DB-backed tests write to whatever
`.env` names. `test:integration` outside `isolated-pg run` is shared mode against that same database. Never leave a
shared `afldb_test` in `.env` when running either.

`fileParallelism` is off in `vitest.config.mts` (ISSUE-108): in shared mode every file writes the one database.
Per-file mode gives each file its own copy, so it removes the cross-file leak class.

## 6. Expected results

Measured on streamanator (Node 22.23.2, Python 3.12.3 + psycopg 3.3.4, snapshots staged) for AFLDB-ISSUE-412;
the record is `issues/open/AFLDB-ISSUE-412.md` (moved to `issues/closed/` on resolution).

| Run | Expected |
|---|---|
| `npm run test:unit`, `.venv` and the six snapshots staged | 220 files, 14,506 passed, **0 failed**, 21 skipped: 20 DB-backed blocks in `special-records-replay-parity` and `fitzroy-core-import` (they run in the integration run), and 1 legacy-archive test that needs `AFLDB_LEGACY_SQLITE` |
| The integration list, per-file, on a copy of the seeded base | 104 files, 3,772 passed, 4 failed, 90 skipped |
| `v2-coleman-publication` on schema-only | 28/28 |
| `settle-afl-api` on an `afldb_v2_rb_*_test` copy of the seeded base | 74/74 |
| `gridley-corpus` on a copy of the tier P overlay | 1,212/1,213 |

The four integration failures on the seeded base are known and explained:
- three in `gridley-corpus`: G-a and G-b need tier P; G-c fails everywhere (ISSUE-118);
- one OD-5 case in `settle-afl-api`, which needs an `rb` name.

Three files refuse that base by design:
- `v2-coleman-publication`;
- the two dedicated Brownlow suites, which need clones of the retained 2025 Brownlow template (AFLDB-ISSUE-412 record
  section 10: an owner decision).

Any other failure is a finding. With every prerequisite present, every skip has a declared reason (record section 10).
Without psycopg, each Python-backed file fails one named prerequisite test while its gated blocks skip; run
`npm run test:preflight` first.

## 7. Windows

Not authoritative. Known differences, all declared in the tests:

- `[requires Linux: POSIX symlinks]` / `[requires Linux: chmod read-denial]` in `tests/prune-not-found.test.ts` (4) and
  the `R1 [requires Linux: POSIX directory modes]` block in `tests/b1a-successor-lib.test.ts` (3) are skipped off Linux,
  by title.
- The `b1a-successor-lib` P10 historical-scenarios test gets a 300 s budget on Windows only (Git Bash spawns slowly).
- Python-backed suites need `AFLDB_PYTHON` pointing at your own interpreter with psycopg (section 2).

## 8. Cleanup

```bash
npx tsx tools/v2/isolated-pg.ts stop      # waits for the postmaster; a big database can need more than 60 s
ss -ltn | grep ":${AFLDB_V2_PG_PORT:?} "   # must print nothing
rm -rf "${W:?}" "${W:?}-pg"               # by literal path, after the evidence you need is copied out
```

Never use a glob near another issue's workspace, never `pkill -f`, and never `pgrep -af` or `ps aux` while a cluster
runs (the arguments can carry credentials).
