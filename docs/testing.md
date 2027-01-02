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
A Node major other than 22 is a blocker (section 1); `--allow-unsupported-node` turns it into a non-authoritative warning.

## 1. Runtimes

| Runtime | Required | Authority |
|---|---|---|
| Node | **22** (hosts: v22.23.2 under nvm; on streamanator put `$HOME/.nvm/versions/node/v22.23.2/bin` first on `PATH`) | `deploy/afldb.service`, the settle wrappers |
| npm | the one bundled with that Node; `npm ci` in every checkout (a junction or symlink to another checkout's `node_modules` is refused by the rebuild) | `package-lock.json` |
| Python | **3.12** with psycopg 3.3.4 in an in-tree `.venv` | `tools/rebuild/python-runtime.requirements.txt` |
| PostgreSQL | 16 (`/usr/lib/postgresql/16/bin` on streamanator) for the isolated cluster | `tools/v2/isolated-pg.ts` |

**Node 22 is the only supported runtime** (`deploy/afldb.service`, `EXPECTED_NODE_MAJOR` in
`tools/dev/test-preflight-core.ts`, `package.json` `engines` `22.x`, the ISSUE-320 rehearsal runtime record that
hash-binds v22.23.2). `engines` is advisory: npm only warns on another major (no `engine-strict`), so an operator's
tooling on the workstation's Node 26 (for example `gap029-stage.ts`) is not refused; npm mirrors the field into the
`package-lock.json` root entry, and `tests/workflow-preflight.test.ts` pins every declaration to one major.

Where an unsupported runtime is refused before work starts (AFLDB-ISSUE-414):

| Entry | On a major other than 22 |
|---|---|
| `npm run test:preflight` | FAIL, BLOCKED, exit 1. `--allow-unsupported-node` (test mode only) makes it a WARN labelled not authoritative |
| `npm run preflight -- --mode rebuild` | WARN only (the shared-database rebuild may be driven from a workstation on another major) |
| rehearsal launcher `tools/v2/rehearsal-package.mjs` | "Rehearsal runtime refused: Node X is not a qualified major (22)", exit 2, before the launch specification is read or any package byte is hashed |
| rehearsal resolution guard (preload of every guarded child) | the same refusal, before any hook is installed |
| `deploy/release.mjs` | refuses unless it runs on the interpreter `deploy/afldb.service` pins (`--allow-node-mismatch` overrides) |

Implementation, merge, read-only, promotion and deploy preflights do not check the major. Round 2 of AFLDB-ISSUE-412 found why Node 26 failed "loads the runner-style CommonJS TypeScript path"
(`Cannot find module 'bound'`): on Node 26 a CommonJS entry whose source the guard's async loader hooks customise runs
under Node's internal ESM-translator `require`, which bypasses the `module.registerHooks` resolve hook. The same path
loaded an unbound `.node` addon without a JS refusal (fail-open). The rehearsal resolution guard
(`tools/v2/rehearsal-resolution-guard.mjs`) therefore now **refuses to install on any Node major but 22**
("Rehearsal runtime refused: Node X is not a qualified major (22)"). On another major, the 15 tests in
`tests/db-test-rebuild.test.ts` "real interpreter resolution boundary" that spawn Node through the guard are declared
skips titled `[requires Node 22: …]` (counted as skipped, never passed), and one inverse test runs only there and proves
the refusal. On Node 22 nothing changes title; a new test proves an unbound `.node` addon is refused. Moving off Node 22
needs the guard requalified first (AFLDB-ISSUE-414 Candidate B, then the major added to both qualified lists with its
own boundary run).

Candidate B (AFLDB-ISSUE-414, 22-23 Dec 2026) hardens the guard on every major, Node 22 included: `Module._resolveFilename`
(the resolver the translator `require` uses, and on Node 22 the only check on `require.resolve`) applies the same
bound-root and inventory rule as the resolve hook; `process.dlopen` (locked) and `Module._extensions['.node']` check every
addon handed to `process.dlopen` and pass dlopen the exact path they checked; `node:ffi` and `node:sqlite` (the builtin
modules found to load native code without `process.dlopen`) are refused, including through `process.getBuiltinModule`;
OpenSSL engines (`crypto.setEngine`, TLS `privateKeyEngine` / `clientCertEngine`, and since 23 Dec 2026 the raw `setEngine`
of the native binding that the deprecated `process.binding('crypto')` returns, review R414 round 2 N-1) are refused; worker threads are refused
(the guard does not reach a worker's loader), and esbuild's sync API runs without a worker (`ESBUILD_WORKER_THREADS=0`).
Every refusal carries `code: 'ERR_REHEARSAL_RESOLUTION_REFUSED'`. Native loads the JS layer does not see (`OPENSSL_CONF`,
glibc NSS and gconv modules) stay with the Linux LD_AUDIT auditor (policy v3). The reproducer
`docs/v2/evidence/issue414-candidate-b-20261222/guard-vectors.mjs` lists every vector found by 22 Dec 2026 (the N-1 vector
is tested in `tests/db-test-rebuild.test.ts`, with an unguarded control that proves the same probe reaches the engine
loader; evidence `docs/v2/evidence/cycle-20261223/414/`); 42 further guard-spawning boundary
tests (`AFLDB-ISSUE-414: …`) carry the same `[requires Node 22: …]` declaration off the qualified majors, so off Node 22
the file declares 58 such skips, not 16.

**Condition on the next real rehearsal (AFLDB-ISSUE-414, review R414 MED-3; not a merge blocker).** The hardening is
proven at fixture level only. Before the hardened guard is relied on for an ISSUE-316/320 rehearsal, run one end-to-end
rehearsal on streamanator, Node 22.23.2, with a policy-v3 (LD_AUDIT) package, and record its wall time against the
previous run: every TypeScript module of a guarded process now costs one `execFileSync` of the esbuild binary instead of
a call into a long-lived worker, and a worker started by any dependency on that path is now a hard refusal.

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
absent and warns if one is present. No test reads them.

**Re-pinned 2025 rehearsal sources (AFLDB-ISSUE-413, owner decision of 22 Dec 2026).** A fresh public acquisition of the
same 2025 endpoints (fixtures feed, per-match `playerStats`/`matchRoster`, Brownlow season and leaderboard) replaces them
for TEST use only. Pins: `tools/dev/brownlow-2025-rehearsal-pin.ts` (labels `afl-api-2025-2026-12-21-214621`,
`afl-api-2025-2026-12-21-214622`, `afl-api-brownlow-2025-2026-12-21-214811`; manifest sha256 and file counts). The
retained, read-only root on streamanator is `/mnt/ssd/afldb-retained-sources/i413-afl-api-2025-20261222` (root
`SHA256SUMS` sha256 `2a3ce9eb…18f8`); a new root is made with
`node --import tsx tools/dev/acquire-brownlow-2025-rehearsal-sources.ts --root <new dir>` (Node 22; it refuses the
withheld labels and prints the acquisition record), then copy `data/reference/afl-api-identities.json` and
`source-families.json` into it. A fresh root gets new labels and manifest hashes, so the pins change and must be reviewed:
the historical assertions (212 built, the four finals refused, the stage B0 records digest `d6bbe184…`, 621/207, 188
players, the twelve rulings) never change. The production pin `FIXTURE_PREREQUISITE_PIN` is unchanged and cannot select a
rehearsal label. Set `AFLDB_BROWNLOW_REHEARSAL_SOURCE_ROOT=<root>` to run the seven ISSUE-413 cases (B1, B2 DB-free; S3,
S5, S7, T1, T3 in the Brownlow dedicated clones); unset, they are `[blocked: … AFLDB-ISSUE-413]` skips counted as
**blocked**, never as passed. `npm run test:preflight` verifies every pin under a set root (FAIL if broken). Evidence:
`issues/closed/AFLDB-ISSUE-413-evidence/`.

These are snapshot-contract tests: they pin counts and bytes of the accepted real snapshots, so synthetic fixtures would
not test the same thing. Their logic is also covered by synthetic fixtures elsewhere in the same files.

The integration seed (section 4) needs more: fitzRoy `c2-2026-final-core-v1` (132 files) and the ladder witness
`c2-2026-final-ladder-v1` (130; `release-gates` also reads it, AFLDB-ISSUE-416; when staged, `fitzroy-acquisition` runs the ladder label contract's acquired-witness section on it, AFLDB-ISSUE-418), AFL API `rosters-20260905` (15), AFL Tables `club-lists-20260905` (42), coaches
`coaches-20260905` `raw/` (387) and `coaches-20260905-raw.tar`, DraftGuru `annual-html-20260826`, and
`data/records/first-kick-goal.csv`. Pins: `data/reference/fitzroy-accepted-baselines.json`,
`tools/rebuild/*/*-contract.json`, `data/records/first-kick-goal.source.json`; the rebuild re-verifies every hash.

**Where the bytes are (streamanator, verified 21 Dec 2026).** Copy them read-only into the new checkout with `cp -a`;
never write to, move or delete the sources. Copy the **named directories and files only**, never a whole
`data/sources` tree from another workspace, and nothing under `data/sources/afl_api/fixtures` (the owner-withheld 2025
AFL API snapshot lives there in older workspaces; see "Withheld inputs" above):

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
| **Seeded (tier S)** | `tools/db/rebuild-test.ts --target isolated` from the source snapshots (30 stages, 91 checks), plus the DraftGuru bridge child imported and `VACUUM (ANALYZE)` | the integration suite as a whole |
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
IR run afldb_v2_<label>base_test -- node -e "const s=require('postgres')(process.env.AFLDB_TEST_DATABASE_URL,{max:1});s.unsafe('VACUUM (ANALYZE)').then(()=>s.end())"
# VACUUM (ANALYZE), before any copy is made: ANALYZE alone leaves the pending list of the players name index unmerged, and name
# matching then runs into the 5 s limit. Autovacuum usually repairs this base within minutes, but not the copies made from it
# before that (AFLDB-ISSUE-436). The DSN is read from the environment inside the child.
```

The rebuild took 574 s on streamanator (21 Dec 2026). Success ends `AFLDB-FINAL-VALIDATION PASSED: 91 checks`. A PRECHECK or
validation failure is a finding: never edit a pin, contract or expected value to get past it. Rebuild the template
whenever a commit touches `src/db/migrations`, `tools/db`, `tools/migration`, `tools/rebuild` or `data/`.

### Tier P overlay (Gridley G-a and G-b)

`tests/integration/gridley-corpus.test.ts` G-a ("has no probed dataset gap") and G-b ("conforms to the bounded
approved-deferral policy") need the tier P overlay: 64 curated GAP-029 match-event labels and 8 reviewed Rookie
selections (ISSUE-363, `docs/v2/isolated-rebuild.md` section 7). Build it once per base, on its own copy:

```bash
# from $W/src, same exports and IR() as above; the target name must be afldb_v2_rb_<x>_overlay_test (the tool refuses others)
IR create-db afldb_v2_rb_<label>p_overlay_test --template afldb_v2_<label>base_test
IR run afldb_v2_rb_<label>p_overlay_test -- node --conditions=react-server --import tsx \
  tools/v2/rebuild-tier-p.ts --template-name afldb_v2_<label>base_test --out $W/tierp            # dry run: refusals and plan
IR run afldb_v2_rb_<label>p_overlay_test -- node --conditions=react-server --import tsx \
  tools/v2/rebuild-tier-p.ts --template-name afldb_v2_<label>base_test --out $W/tierp --apply    # then VACUUM (ANALYZE) as above
```

The apply prints `tier P built on <db>: report <out>/tier-p-report.json; content fingerprint <sha256>`; two builds from one
base give the same digest. There is no repair path: on a failure drop the copy and rebuild it. Vitest never runs on the
overlay itself, only on a further copy (the dedicated step below). `npm run test:preflight -- --expect-base tier-p` is
READY only on a seeded base carrying the overlay's exact signature (64 active `matches/match_event` overrides by the
GAP-029 applier actor, 8 active `draft_picks/selection` overrides by the tier P actor, 64 labelled matches) and BLOCKED,
naming this section, otherwise. Under `--expect-base seeded` it prints an INFO line saying whether the overlay is there.

### Dedicated steps (`tools/dev/run-dedicated-suite.sh`)

Some cases are valid only on a database whose NAME or DATA TIER the per-file pass cannot give them. In the per-file pass
they are declared skips whose title names the step (a skip is never a pass: reconcile each against its dedicated run,
section 9). Checkout root, Linux, `AFLDB_V2_PG_*` exported:

```bash
bash tools/dev/run-dedicated-suite.sh <base-db> <copy-db> [--keep] --profile <name>
bash tools/dev/run-dedicated-suite.sh <base-db> <copy-db> [--keep] --min-passed <n> [--require <title>]... [--allow-skip <regex>]... -- <test files>
```

It makes `<copy-db>` from the base with `isolated-pg create-db --template`, runs the profile's prepare commands (in order,
inside `isolated-pg run`), runs vitest on the copy in shared mode inside `isolated-pg run` (every DSN supplied by
isolated-pg, none on a command line) with a JSON report, and drops the copy unless `--keep`. It refuses names that are not
`afldb_v2_*_test`, a copy equal to the base, `afldb_test`/`afldb_dev`/`afldb_prod` or any name containing `prod`, an
existing copy and option arguments; a profile also refuses a base or copy name on which its suite would skip itself, and
a missing required environment variable (exit 2, before anything is created). `AFLDB_DRAFTGURU_BRIDGE`,
`AFLDB_POPULATED_REHEARSAL_STATE`, `AFLDB_BROWNLOW_REHEARSAL_SOURCE_ROOT`, `AFLDB_PYTHON` and
`AFLDB_REBUILD_CAPTURE_ROOT` pass through.

**Exit status (AFLDB-ISSUE-415).** vitest exits 0 when every test is skipped, so its exit code alone is not a result.
`tools/dev/dedicated-suite-verify.ts` reads the JSON report and the run succeeds only when: every named file loaded and
ran; at least one test executed; no file was entirely skipped; nothing failed or is todo; at least the expected number
passed; each required case passed exactly once; and every skip matches a declared optional skip with its exact declared
count. A failed vitest run keeps its own non-zero code; an unverified run with vitest exit 0 exits 1. The free-form mode
requires `--min-passed`. Profiles (`tools/dev/dedicated-suite-core.ts` `DEDICATED_PROFILES`):

| Step | Command | Verified expectation |
|---|---|---|
| OD-5 | `run-dedicated-suite.sh afldb_v2_<label>base_test afldb_v2_rb_<label>od5_test --profile od5` | ≥ 74 passed, "OD-5 reinstate (rolled back, no rebuild)" passed, no skips |
| Gridley tier P | `run-dedicated-suite.sh afldb_v2_rb_<label>p_overlay_test afldb_v2_<label>gc_test --profile gridley-tierp` | ≥ 1,221 passed, G-a, G-b and N7 passed, no skips |
| Brownlow pending, populated | `AFLDB_POPULATED_REHEARSAL_STATE=1 run-dedicated-suite.sh afldb_v2_<label>base_test afldb_v2_<label>bpop_test --profile brownlow-pending-populated` | 4/4 |
| Brownlow policy | `[AFLDB_BROWNLOW_REHEARSAL_SOURCE_ROOT=<root>] run-dedicated-suite.sh afldb_v2_<label>base_test afldb_v2_brownlow_policy_final_test --profile brownlow-policy` | with the root: 8/8, S3, S5, S7 passed, no skips; without: 5 passed, exactly 3 declared ISSUE-413 skips |
| Brownlow eligibility | `[AFLDB_BROWNLOW_REHEARSAL_SOURCE_ROOT=<root>] run-dedicated-suite.sh afldb_v2_<label>base_test afldb_v2_brownlow_tristate_twelve_test --profile brownlow-eligibility` | with the root: 3/3, T1, T3 passed; without: 1 passed, exactly 2 declared ISSUE-413 skips |

`brownlow-policy-2025` and `brownlow-eligibility-2025` are the strict variants: identical, except that they refuse (exit 2)
unless `AFLDB_BROWNLOW_REHEARSAL_SOURCE_ROOT` is set, so they can never accept the blocked skips. Use them for any run
that must prove the ISSUE-413 cases. A required file named by a directory matches the files under it.

**Why OD-5 needs an rb name.** The case "OD-5 reinstate (rolled back, no rebuild)" calls `setRebuildMarker` and
`reinstateAndReplay`, which call `assertRebuildTargetName` (`tools/db/rebuild-test.ts`): an allowlist that admits
`afldb_test` and, only inside an isolated run, `afldb_v2_rb_*_test`. A per-file copy (`afldb_v2_pf_*_test`) is refused by
design, and neither the allowlist nor the per-file prefix policy is widened (`AFLDB_TEST_PER_FILE_DB_PREFIX` is never
set). In the per-file pass that one case is skipped with the title suffix `[runs in the dedicated OD-5 step: needs an
afldb_v2_rb_*_test copy; docs/testing.md]`. The rb-named object is a disposable COPY of the seeded base; the rebuilt
template itself is still never a test target.

### ISSUE-265 Phase B (`settle-promotion-deadlock`, 11 tests)

The Windows window runner (`D:\tmp\issue265\Invoke-Issue265PhaseB.ps1`) is retired and gone. The supported runner is
`tools/dev/run-issue265-phase-b.sh` (Linux, PostgreSQL 16 binaries, **Node 22 first on PATH**: the host's default Node 18
fails at vitest start, psycopg in the checkout `.venv`):

```bash
PATH=$HOME/.nvm/versions/node/v22.23.2/bin:$PATH tools/dev/run-issue265-phase-b.sh \
  --workspace /mnt/ssd/afldb-<id>-phaseb-<UTCstamp> --port <free port> [--checkout <dir>] [--remove]
```

It creates its own private loopback cluster with a database named `afldb_test` and never touches the shared one. It
refuses ports 5432, 55432, privileged and listening ports, an existing workspace, a checkout holding a `.env`, and any
inherited DSN or `PG*`/`AFLDB_*` variable (scrubbed environment). It runs migrations and privileges only, loads the one
committed reference group the suite's preflight needs (`load_reference_data.py --groups sources`, as `afldb_import`, for
the `afltables` source row), proves on the owner, import and auth sessions that data directory, port and run tag are its
own, arms the suite, requires exactly 11 passed and clean harness evidence (14/14 retained batches, no residue, equal
fingerprints), stops the cluster and proves the port free. `--remove` deletes the cluster by literal path. It is a
Linux private-cluster run, not the original window run on the shared database; it proves the settle/promotion gate
behaviour, not anything about a shared database's contents. Measured 22 Dec 2026: 11/11 in 338 s.

### Brownlow dedicated clones

The two suites run only on their dedicated clones, made from the clean seeded base (never from the refused 2025
template). In the per-file pass they are whole-suite declared skips naming this step. Run them with the `brownlow-policy`
and `brownlow-eligibility` profiles above, which do the following (shown for reference):

```bash
export AFLDB_BROWNLOW_REHEARSAL_SOURCE_ROOT=/mnt/ssd/afldb-retained-sources/i413-afl-api-2025-20261222   # optional
IR create-db afldb_v2_brownlow_policy_final_test --template afldb_v2_<label>base_test
IR run afldb_v2_brownlow_policy_final_test -- node --import tsx tools/dev/prepare-brownlow-clean-clone.ts
IR run afldb_v2_brownlow_policy_final_test -- node --conditions=react-server --import tsx tools/dev/prepare-brownlow-2025-rehearsal.ts --root "$AFLDB_BROWNLOW_REHEARSAL_SOURCE_ROOT"   # with the root only
IR run afldb_v2_brownlow_policy_final_test -- node node_modules/vitest/vitest.mjs run tests/integration/v2-brownlow-production-correction.test.ts
IR create-db afldb_v2_brownlow_tristate_twelve_test --template afldb_v2_<label>base_test
IR run afldb_v2_brownlow_tristate_twelve_test -- node --conditions=react-server --import tsx tools/dev/prepare-brownlow-2025-rehearsal.ts --root "$AFLDB_BROWNLOW_REHEARSAL_SOURCE_ROOT"   # with the root only
IR run afldb_v2_brownlow_tristate_twelve_test -- node node_modules/vitest/vitest.mjs run tests/integration/v2-brownlow-eligibility-2025-rehearsal.test.ts
```

`prepare-brownlow-2025-rehearsal.ts` (AFLDB-ISSUE-413) runs only on a fresh dedicated clone under `isolated-pg run`. It
verifies the three pinned snapshots, records the 2025 fixture identities through the governed stage B0 loader and
applier (historical contract: 212 built, four finals refused, records digest `d6bbe184…`), links the `afl_api` identity
of each 2025 player of THIS clone by stat vector (the existing bridge emitter, read-only session, and importer; 667 of
668 providers, Robert Hansen Jr unresolved on a surname mismatch, 12 rows), and settles the Brownlow snapshot into
staging with the existing settle core (no auto-apply: observations and the typed projection only, no canonical row, data
issue or receipt). On the clean base it stages 207 sets, 621 positive rows and 188 players with no unresolved row.

`prepare-brownlow-clean-clone.ts` resets the derived `brownlow_round_votes.match_id` to NULL for seasons up to 2025 on
that clone only (the pre-correction state the backfill cases exercise; the classifier reproduces the current mapping for
every row), never creating a row. Use a fresh pair of clones per run (receipts are append-only; the policy clone refuses a second run) and drop them afterwards with `IR drop-db <name> --acknowledge-destroy <name>`. The policy suite takes about 19 minutes on streamanator. Expected on the clean base: with the source root, production-correction 8/8 and eligibility 3/3; without it, 5 passed + 3 blocked and 1 passed + 2 blocked (`[blocked: … AFLDB-ISSUE-413]`, never passed).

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
  destructive dedicated-clone suites. Run against a copy with a non-`rb` name. The one exception is the OD-5 dedicated
  step (section 4, "Dedicated steps"): a disposable `afldb_v2_rb_<label>od5_test` COPY of the seeded base, running only
  `settle-afl-api`, dropped afterwards.

### The full integration result (`npm run test:integration:all`)

**This is the authoritative integration command.** It runs every integration test file on the database that file needs and
exits 0 only when all of them are proven to have executed and passed. The other commands in this document stay useful for
focused work; none of them is the full result.

`tests/integration/suites.json` is the manifest. It assigns every file to one or more profiles, with a floor of passed tests
per profile, and lists every expected skip by its full title and reason. **A new integration test file must be added there**:
until it is, `tests/integration-suites.test.ts` (DB-free) fails and the command refuses to start. Raise a floor when you add
tests; lower one only in a reviewed change that removes them.

| Profile | Database | Files / floor |
|---|---|---|
| `tier-p` (full data) | per-file copies of the tier P overlay | 99 / 4,007 |
| `seeded` (basic data) | per-file copies of the seeded base; the overlay is refused here | 99 / 4,012 |
| `schema-only` | freshly migrated, no reference rows: Coleman publication | 1 / 28 |
| `od5`, `brownlow-pending-populated`, `brownlow-policy`, `brownlow-eligibility` | copies of the seeded base under the "Dedicated steps" contracts above, the Brownlow ones in their strict `-2025` form | 80, 4, 8, 3 |
| `import-role-match-lock` | a copy of the seeded base | 1 / 1 |
| `promotion-receipts` | four freshly migrated `afldb_v2_i322_*_test` databases | 1 / 7 |
| `populated-lifecycle` | freshly migrated `rb` database with reference data | 1 / 17 |
| `settle-promotion-phase-b` | the private cluster of `run-issue265-phase-b.sh` | 1 / 11 |

The two per-file profiles run the same files. In `seeded`, the three `gridley-corpus` cases that assert tier P data (G-a, G-b,
N7) are deselected by title and must have passed in `tier-p`; the other 1,220 tests of that file run in both.

```bash
export PATH=$HOME/.nvm/versions/node/v22.23.2/bin:$PATH
export AFLDB_V2_PG_ROOT=<new dir> AFLDB_V2_PG_PORT=<free port> AFLDB_V2_PG_BIN=/usr/lib/postgresql/16/bin
export AFLDB_PYTHON=$PWD/.venv/bin/python
export AFLDB_BROWNLOW_REHEARSAL_SOURCE_ROOT=/mnt/ssd/afldb-retained-sources/i413-afl-api-2025-20261222
for c in init start roles; do node --import tsx tools/v2/isolated-pg.ts $c; done
npm run test:integration:all -- --prepare --phase-b-port <second free port>     # about 3 h 10 min with fsync off, 12 min of it to prepare
```

`--prepare` builds the seeded base, the bridge child and the overlay exactly as described above and records the revision and
the database identities; later runs reuse them and refuse them once a commit touches an input; then run `--prepare` with another `--label` (the old
databases stay until you drop them by name). The recorded inputs are listed in `BASE_INPUTS` in the runner. They do not include
every shared module the overlay tool imports, so rebuild by hand if you change one of those. A hand-built base needs
`--base --overlay --bridge --trust-base`, and the result then says its provenance is unrecorded. `--list` prints the
profiles, `--check` only validates the manifest.

| Exit | Meaning |
|---|---|
| 0 | `FULL PASS`: every profile verified at one revision |
| 1 | a failure: a failed test, a non-zero or killed test process, a missing or short file, a wholly skipped file, a skip not in the manifest, a declared skip whose test is gone, or a case skipped in one profile that did not pass in the profile that owns it |
| 2 | refused: an unassigned file, a missing prerequisite, the wrong database (the live contents are read before every profile), a stale base, a modified tree, a manifest key that occurs twice. Prerequisites are checked before the first test, except whether the Phase B port is free: a busy port fails the last profile |
| 4 | the profiles ran and the summary could not be made; the message says whether any of them failed. Reports are kept: use `--resume` |
| 3 | `PARTIAL`: the profiles chosen with `--only` are verified and the others did not run; or `MODIFIED TREE`: every profile is verified, but with `--allow-dirty` on a modified tree |

The verdict comes from vitest's JSON report and exit code, not from printed output, and nothing is retried. Reports, logs and
`summary.json` are kept per attempt under `--out` (default `$AFLDB_V2_PG_ROOT/integration/<label>`). `--resume` keeps a
profile only if its stored report still verifies at the same revision, manifest and base on an unmodified tree. The command
drops the profile databases it created, also after a failed profile, SIGINT, SIGTERM or SIGHUP. It leaves databases behind when
`--prepare` fails, when the command itself is killed with SIGKILL (the next run with the same `--out` drops the profile
database), and per-file `afldb_v2_pf_*` copies when vitest is killed (it prints their names). Ownership is recorded by name:
do not reuse a name of a stopped run for a database of your own. Suites that are optional (two assertion-free Gridley
coverage reports, the unsourced Brownlow variants, the standalone `gridley-tierp` step and the release rehearsals) are
listed under `optional` with their reason and printed as `NOT RUN (optional)`.

**Time.** Each profile has a measured time (`expectedMinutes`) and a limit (`timeoutMinutes`) in the manifest; the command prints the sum of the first.
Never put a shorter `timeout` around it: on 30 December 2026 one of two hours ended a run in its last profile, and the shell reported success. If time is
short, say so with `--budget <minutes>`: the command refuses when the profiles need more, starts none that is not expected to end in time, stops one that runs over, and `--resume` does the rest.

**After a run that a wrapper, a closed terminal or a reboot may have ended, ask the records, not the wrapper:**

```bash
npm run test:integration:all -- --status     # same --label or --out; works while the run goes on
```

It prints `ENDED` with the headline and exits with the run's own code, `RUNNING` (exit 3), or `DIED` (exit 1) when the process is gone and recorded no end. It is
0 only for a full pass of the revision checked out here. A run that was refused before it began leaves no record, so compare `started` with the time of your own call. `summary.json` always belongs to the last run that reached its end; the one before is `summary.previous.json`.

**What a stopped run keeps.** `progress.jsonl` beside each report has one line per finished file, written at once: counts, time, every message and the
disk pressure at that moment. A failed profile prints them as `SEEN`, and says when a file failed although its tests passed (its clean-up did). `LEFT` names a program that a profile left running; it is stopped. The test program of a killed runner goes on; the next run in that folder stops it.
On a busy disk `DROP DATABASE` waits for a checkpoint, up to 204 s in that run. The clean-up of the per-file copy therefore has 10 minutes of its own, and after 15 s prints what the server waits for. The limits of tests and of their own hooks are unchanged.

## 5. Commands

| Run | Command (from the checkout; Linux, Node 22, `.venv`, snapshots staged) |
|---|---|
| Preflight | `npm run test:preflight` |
| DB-free suite | `npm run test:unit` (vitest with `--exclude "tests/integration/**"`, through `tools/dev/run-vitest.mjs`: below) |
| **Full integration result** | `npm run test:integration:all -- --prepare --phase-b-port <port>` (section 4, "The full integration result") |
| Integration files on one base (focused; exits 1 by design, because Coleman refuses a populated base) | `npx tsx tools/v2/isolated-pg.ts run <copy-of-base> -- env AFLDB_TEST_PER_FILE_DB=all AFLDB_TEST_PER_FILE_ADMIN_USER=afldb_v2_super AFLDB_TEST_PER_FILE_ADMIN_PASSWORD_FILE=$AFLDB_V2_PG_ROOT/secrets/superuser.pw AFLDB_DRAFTGURU_BRIDGE=$W/bridge/child.json node node_modules/vitest/vitest.mjs run tests/integration/ tests/fitzroy-core-import.test.ts tests/special-records-replay-parity.test.ts` |
| Everything | `npm test` (every file; integration files fail at load without a database) |

`npm run test:integration` is the same file list without `isolated-pg run`. The two extra files outside
`tests/integration/` hold DB-backed blocks (`fitzroy-core-import` alias reference, `special-records-replay-parity`)
that skip without a test database.

**An empty run is not a success (AFLDB-ISSUE-445).** `npm test`, `test:unit` and `test:integration` go through
`tools/dev/run-vitest.mjs`. It passes vitest's output and exit code on, keeps a list of what ran, failed and was skipped in
`test-results/vitest/`, and adds: **exit 2**, no test started (a Node older than 22; for a full `test:unit` also a missing prerequisite of
sections 1 to 3, each named once); **exit 1** when vitest succeeded but no test passed or no result was written. A full `test:unit`, also with an option such as
`--maxWorkers=2`, must load every DB-free test file and, on Linux, may skip only the titles in `tests/unit-skips.json` (section 9). `npm test` and
`test:integration` do not check single skips; `test:integration:all` does, against its own manifest. Arguments after `--` go to
vitest; a selection needs no prerequisite. `npm run test:unit -- --no-preflight` starts the full suite without them, for example on Windows.

**A signal to a runner alone** (SIGINT, SIGTERM, SIGHUP) stops what it started and ends it with 130, 143 or 129: `test:unit`, `test:integration:all`,
`test:e2e:designs` and `test:proxy-links` (`tools/dev/own-children.mjs`). `isolated-pg.ts run` does not pass a signal on: signal the runner, not it.
`test:integration:all` gives 143 for SIGHUP too. `test:unit` ends vitest, but a program that a test itself had started may go on.

**Both scripts honour `.env`** (`tests/setup.ts` loads it in every worker). `test:unit` is DB-free only when
`AFLDB_TEST_DATABASE_URL` is unset in the shell **and** in `.env`; otherwise its 20 DB-backed tests write to whatever
`.env` names. `test:integration` outside `isolated-pg run` is shared mode against that same database. Never leave a
shared `afldb_test` in `.env` when running either.

`fileParallelism` is off in `vitest.config.mts` (ISSUE-108): in shared mode every file writes the one database.
Per-file mode gives each file its own copy, so it removes the cross-file leak class.

**Shuffling.** To check isolation, shuffle FILE order only: `--sequence.shuffle.files --sequence.seed=<n>`. Vitest's full
`--sequence.shuffle` also reorders tests inside each file, and many integration files are ordered scenarios (a
`describe` whose later tests build on earlier ones): on 22 Dec 2026 a full shuffle of the whole list failed 101 such tests
in 18 files that pass in order. Full shuffle is not a supported mode for the whole list; a block that must stay ordered
under it declares `{ shuffle: false }` (as `settle-afltables` does).

## 6. Expected results

Measured on streamanator (Node 22.23.2, Python 3.12.3 + psycopg, snapshots staged, the withheld 2025 AFL API snapshot
absent) for the AFLDB-ISSUE-412 follow-up, 22 Dec 2026 (round 2 figures in `issues/closed/AFLDB-ISSUE-412.md` section 13;
this run in `issues/closed/AFLDB-ISSUE-412-evidence/followup-20261222/`).

| Run | Expected |
|---|---|
| `npm run test:unit`, `.venv` and the six snapshots staged, `AFLDB_BROWNLOW_REHEARSAL_SOURCE_ROOT` set | 220 files, 14,543 passed, **0 failed**, 22 skipped (section 9) |
| the same without the source root (B1, B2 declared blocked) | 220 files, 14,541 passed, **0 failed**, 24 skipped |
| The integration list, per-file, on a copy of the seeded base | 104 files, 3,807 passed, 3 failed (G-a, G-b, N7: tier P absent), 91 skipped |
| The integration list, per-file, on a copy of the tier P overlay | 104 files, 3,816 passed, **0 failed**, 91 skipped; vitest exits 1 for the one by-design `v2-coleman-publication` refusal below. Identical per test with files shuffled |
| `npm run test:integration:all` | **exit 0**, `FULL PASS`, 11 of 11 profiles: **8,295 passed, 0 failed, 13 skipped** (tier-p 4,069/0/5, seeded 4,066/0/8, schema-only 29, od5 80, Brownlow 4 + 8 + 3, lock 1, receipts 7, lifecycle 17, Phase B 11). Run at `23d30c7e` on 28 December 2026 |
| OD-5 step: `settle-afl-api` on an `afldb_v2_rb_*_test` copy | 74/74 (on a non-`rb` copy: 73 passed, 1 skipped) |
| `v2-coleman-publication` on a schema-only copy | 28/28 |
| `brownlow-pending-populated` with `AFLDB_POPULATED_REHEARSAL_STATE=1` | 4/4 |
| `gridley-corpus` on a copy of the tier P overlay (`--profile gridley-tierp`) | 1,223/1,223 (1,213 + the 10 `gridley-compat` tests it imports) |
| Brownlow dedicated clones with the source root (`-2025` profiles) | production-correction 8/8; eligibility 3/3 |
| Brownlow dedicated clones without it | production-correction 5 passed, 3 blocked; eligibility 1 passed, 2 blocked |
| `isolated-populated-lifecycle`, `db-promotion-receipts`, `import-role-match-lock` on their own bases | 17/17, 7/7, 1/1 |
| ISSUE-265 Phase B runner | 11/11 |

`release-gates` alone, shared mode on a fresh copy of the seeded base (22 Dec 2026, the successor of the ISSUE-108 skips):
79 passed, **0 failed**, 3 skipped (section 9). The restoration turns 6 skips into passes and adds 5 tests and 2
declared-gap skips, so the two integration rows above become 3,818 / 3 / 87 (seeded) and 3,827 / 0 / 87 (tier P); those
two rows are not re-measured here.
AFLDB-ISSUE-416 round 2 (22 Dec 2026, Node 22.23.2) turns the 3 declared-gap skips into passing gates and adds controls:
`release-gates` alone, shared mode on a fresh copy of the seeded base, 86 passed, **0 failed**, 0 skipped (84 before the two
OD-G6 tests); the
integration list per-file on a copy of the seeded base, 104 files, 3,833 passed, 3 failed (G-a, G-b, N7: tier P absent),
84 skipped (so the tier P row becomes 3,836 / 0 / 84, not re-measured).
The AFLDB-ISSUE-414 runtime tests add 5 DB-free tests (`db-test-rebuild` 2, `workflow-preflight` 3): without the source
root the DB-free run measured 220 files, 14,546 passed, **0 failed**, 24 skipped (22 Dec 2026), so the row with the root
becomes 14,548 / 0 / 22 (not re-measured).

`gridley-corpus` and the two Gridley oracles import `tests/gridley-compat.test.ts`, so its 10 pure N7-equality tests run
in each of them too. The three `gridley-corpus` failures on a seeded base without tier P are by design; any other failure
is a finding. Reconcile a dedicated step on its counts, never on its exit code alone: a run on the wrong database name
skips its cases and exits 0.

On the seeded base `v2-coleman-publication` refuses in its `beforeAll` (by design; it runs on schema-only), and the two
dedicated Brownlow suites are whole-suite declared skips on any name but their own (they run in the "Brownlow dedicated
clones" step from clones of the seeded base, never from the retained 2025 template). With every prerequisite present,
every skip has a declared reason (section 9).
Without psycopg, each Python-backed file fails one named prerequisite test while its gated blocks skip; run
`npm run test:preflight` first.

## 7. Windows

Not authoritative. Known differences, all declared in the tests:

- `[requires Linux: POSIX symlinks]` / `[requires Linux: chmod read-denial]` in `tests/prune-not-found.test.ts` (4) and
  the `R1 [requires Linux: POSIX directory modes]` block in `tests/b1a-successor-lib.test.ts` (3) are skipped off Linux,
  by title.
- The `b1a-successor-lib` P10 historical-scenarios test gets a 300 s budget on Windows only (Git Bash spawns slowly).
- Python-backed suites need `AFLDB_PYTHON` pointing at your own interpreter with psycopg (section 2).
- On Node 26 the 58 guard-spawning `db-test-rebuild` cases (16 before AFLDB-ISSUE-414 Candidate B) are `[requires Node 22: …]` and the inverse refusal test runs
  (section 1).
- The test preflight blocks on Node 26; use `npm run test:preflight -- --allow-unsupported-node` for quick feedback.
- Measured 22 Dec 2026 (Node 26.13.1, an isolated venv with psycopg and tzdata, the snapshots copied by name): 220 files,
  14,325 passed, 0 failed, 227 skipped. The 122 failing tests of PR #90's Windows run (plus one file-level failure) were 101 missing
  psycopg, 20 missing snapshots, 1 Node 26 and 1 missing tzdata; none was a Linux-only test or a defect
  (`issues/closed/AFLDB-ISSUE-412-evidence/final-r2/WINDOWS-122-BREAKDOWN.md`).

## 8. Cleanup

```bash
npx tsx tools/v2/isolated-pg.ts stop      # waits for the postmaster; a big database can need more than 60 s
ss -ltn | grep ":${AFLDB_V2_PG_PORT:?} "   # must print nothing
rm -rf "${W:?}" "${W:?}-pg"               # by literal path, after the evidence you need is copied out
```

Never use a glob near another issue's workspace, never `pkill -f`, and never `pgrep -af` or `ps aux` while a cluster
runs (the arguments can carry credentials).

## 9. Skip reconciliation

A skip is never a pass. Every skip on Linux Node 22 with every prerequisite present is listed here with where it runs
instead. Blocked = needs an owner input that is not available; it is counted as blocked, never as passed.

A full run enforces this table from `tests/unit-skips.json`: a new skip must be declared in both.

**DB-free (`npm run test:unit`), 26 skips** (27 without the ladder witness of section 3: `fitzroy-acquisition` skips its section 8 then)**:**

| Tests | File | Why | Runs elsewhere? |
|---|---|---|---|
| 19 | `special-records-replay-parity` | DB-backed blocks | yes: the integration list includes the file |
| 1 | `fitzroy-core-import` alias reference | DB-backed block | yes: the integration list includes the file |
| 1 | `db-test-rebuild` inverse refusal | `[requires a non-22 Node]`: on Node 22 there is nothing to refuse | yes: runs on any other major (Windows Node 26) |
| 1 | `workflow-preflight` worktree held open by a process | `[requires Windows: directory locks]`: Linux lets a directory in use be removed | yes: Windows |
| 1 | `archive-workstation` harness | `[requires Windows: PowerShell 5.1]`: stands for all 100 cases of section 13 | yes: Windows |
| 1 | `external-grids-import` real archive | opt-in `AFLDB_LEGACY_SQLITE` (another project's file) | the tracked-corpus reconstruction (4 tests) carries the coverage |
| 2 | `v2-brownlow-production-correction` B1, B2 | need `AFLDB_BROWNLOW_REHEARSAL_SOURCE_ROOT` (re-pinned 2025 sources) | yes: run with the root set (AFLDB-ISSUE-413) |

**Integration, per-file on a copy of the seeded base, 91 skips:**

| Tests | File | Why | Runs elsewhere? |
|---|---|---|---|
| 28 | `v2-coleman-publication` | refuses a base that holds Coleman 2001 rows (by design) | yes: schema-only base, 28/28 |
| 17 | `isolated-populated-lifecycle` | opt-in, destructive | yes: its own base |
| 7 | `db-promotion-receipts` | needs its ISSUE-322 base | yes: there |
| 1 | `import-role-match-lock` | needs its own import DSN | yes: its own run |
| 4 | `brownlow-pending-populated` | opt-in `AFLDB_POPULATED_REHEARSAL_STATE` | yes: dedicated step, 4/4 |
| 1 | `settle-afl-api` OD-5 | needs an `afldb_v2_rb_*_test` name (allowlist) | yes: dedicated OD-5 step, 74/74 |
| 11 | `settle-promotion-deadlock` Phase B | needs a private cluster named `afldb_test` | yes: `run-issue265-phase-b.sh`, 11/11 |
| 8 + 3 | the two Brownlow suites | dedicated clone names only | yes: Brownlow profiles, 8/8 and 3/3 with the re-pinned source root (AFLDB-ISSUE-413) |
| 1 + 1 | `gridley-aa-oracle`, `gridley-height-oracle` | opt-in coverage reports, no assertions on the corpus | on demand |
| 1 | `special-records-lifecycle` | the complement case, valid only without the restricted importer | no; legitimate by construction |
| 1 | `data-editor` (5) D-257-9 | runtime skip with a logged reason: no collision-free continuity rule in the seeded base | no; needs such a fixture (LOW) |

**The `release-gates` skips (restored 22 Dec 2026, successor of the seven AFLDB-ISSUE-108 skips).** Seven cases were
unconditional `it.skip` on legacy pins no canonical base reaches (3,459 linked, 1,498 never played / 100 backlog, 100 open
`unlinked_player_with_games`, 2 disputed dates / 2 open `dob_conflict`, 2026 in progress through 2026-08-09, one 2026 spoon
in `staging.team_seasons`). Each protection is now an invariant whose expectation comes from tracked inputs or the
writers' own rules, never from observed output, with rolled-back corruptions proving it can fail and a positive control
proving it can pass:

| Former skip | Now |
|---|---|
| 5,057 people, 3,459 linked | armed: exactly the linked SET of the bridge v3 parent plus the ledger (3,564), and the Stage A manifest's 5,057 people. BASELINE-PINNED to a bridged base |
| 1,498 never played / 100 backlog | armed: the importer's backlog rule both ways, and never played + backlog = the 1,493 the reviewed inputs leave unlinked (no backlog size is asserted) |
| 100 open `unlinked_player_with_games` | armed as a SET (AFLDB-ISSUE-416 OD-G1): every backlog person has exactly one open issue keyed `draftguru-person:<player_url>`, or a documented acceptance recorded against the games still reported (OD-G6), and no open issue names anyone else. The writer is `tools/rebuild/draftguru/backlog_issues.sql`, run by both importer paths; an admin link resolves the person's issue. Controls run the real writer: unlink, file, idempotent re-run, relink resolves; a confirmed never-played person gets none; an unkeyed legacy row is superseded. The bridged base holds 0 open and 3,516 resolved; the unbridged rebuild 3,516 open |
| 2 disputed, existing date retained | armed: wherever evidence disagrees with the stored date, the stored date is the earliest-observed one and its own evidence records it; every open `dob_conflict` names an assertion, the stored date is none of them and is still `existing_at_detection`. Non-vacuous on the seeded base (2 players) |
| 2 open `dob_conflict` | armed both ways: `dob_disputed` ⇒ an open birth-date issue; an open issue ⇒ `dob_disputed` (BASELINE-PINNED: the D5 recompute is scoped). The original requirement, an issue for every disagreement, is armed (AFLDB-ISSUE-416 OD-G2): `enrich_birth_dates_afltables.py` files each disagreement as a v2 `dob_conflict` under the `afltables_club_list` key (source, snapshot, profile path, asserted and existing date), never writes the date, never refiles an adjudicated assertion and is idempotent; the seeded base has two (`players/J/Jack_Hayes1.html`, `players/R/Roan_Steele.html`). Writer control: `dob-enrichment-issues` "canonical club-list stage files its disagreements" |
| 2026 in progress through 2026-08-09 | armed for every season with matches: `data_through_date` = its latest match, `last_loaded_round` set, `completed_at` = the as-at date when complete and NULL in progress (130 seasons on the seeded base); the provisional half stays on the 2065 fixture. Ratified by the owner (AFLDB-ISSUE-416 OD-G3) |
| one 2026 spoon in `staging.team_seasons` | relocated to the raw ladder's current authority (AFLDB-ISSUE-416 OD-G4): the hash-pinned witness `c2-2026-final-ladder-v1`. `release-gates` checks the tracked manifest binding and every staged byte, and that the witness's one 2026 last place is the only 2026 wooden spoon (rank and tallies); `validate_ladder_witness.py --compare` (the rebuild's ladder-witness stage) checks the spoon for every season (130 on the seeded base). Controls: spoon moved, doubled, removed; one byte added to a temporary copy |

A `[tracked gap: …]` skip is never silent: its title names the missing writer and this section, so every run lists it. None remains in `release-gates` since AFLDB-ISSUE-416 (22 Dec 2026, round 2).

So with every dedicated step run and the re-pinned source root set, the only tests that never execute on Linux are the
complement case, the D-257-9 runtime skip, the two opt-in oracles and the
real-archive variant. On Windows, more are declared (section 7).

## 10. Browser E2E lanes (`tests/e2e`)

The repo E2E suite runs in three lanes (`tests/e2e/support/lane.ts`). Each is a production build, never `next dev`, and
each declines analytics consent up front (the fixed cookie banner is not under test here). Identities and counts are
never hard-coded from one base: `tests/e2e/support/fixtures.ts` names each entity by natural key (name and debut season,
match date and clubs) and global setup resolves them once per run. Tags route tests: `@seeded-only` (needs the seeded
database), `@parity` (a pinned historic production value), `@writes` (the server writes, for example every `/search`
answer is logged). Every spec imports `test` and `expect` from `tests/e2e/support/test.ts`: in the two read-only lanes
its auto fixture aborts the client health beacon (`/api/health-event`), every non-GET/HEAD request and every
`/search?q=` answer, and fails the test that attempted one (a Next prefetch of a search link is aborted silently).

| Lane | Config | Target | Fixtures from | Runs |
|---|---|---|---|---|
| Seeded (the supported suite) | `playwright.config.ts` (`npm run test:e2e`) | a loopback build on a disposable copy of the seeded base, E2E seed applied | the same database, read-only session; counts from an independent oracle over raw appearances | everything except `@parity` |
| DEV smoke | `playwright.dev-smoke.config.ts` (`npm run test:e2e:dev-smoke`) | DEV on loopback, read-only | the public autocomplete API | everything except `@parity`, `@seeded-only`, `@writes` |
| Production parity | `playwright.prod-parity.config.ts` | production, read-only, **future authorised runs only** | the autocomplete API, compared with the pins | `@parity` plus everything except `@seeded-only`, `@writes` |

**Seeded lane (streamanator).** From `$W/src` with the section 4 exports and `IR()`, a seeded base built, and a SEPARATE
build clone `$W/app` at the revision under test (`npm ci` in it). The E2E seed sets the one thing a rebuilt base lacks
(the Grid Solver audience `public`, as DEV and production serve it); global setup refuses to run without it. Both the
seed and global setup prove the target is an isolated disposable copy, as `tests/integration/guard.ts` does: under
`IR run` (`AFLDB_V2_ISOLATED_PG=1`), an `afldb_v2_*_test` name on loopback at the isolated port, the cluster name and
marker comment on the connection, and never a `*base_test` database. Global setup also refuses a non-loopback base
URL, a server that resolves the fixture players to other ids (it reads another database), and a zero oracle count.

```bash
APP=afldb_v2_<label>app_test PORT=<free port>
IR create-db $APP --template afldb_v2_<label>base_test          # a disposable copy; the base is never written
IR run $APP -- bash -c "cd $W/app && npm run e2e:seed"           # BEFORE the build and the server
export AFLDB_SESSION_SECRET="$(cat <a 0600 file of random hex>)" AFLDB_ENV=development AFLDB_BETA_GATE=off NEXT_TELEMETRY_DISABLED=1
AFLDB_BASE_URL=http://127.0.0.1:$PORT IR run $APP -- bash -c "cd $W/app && npm run build"
( export NODE_ENV=production HOSTNAME=127.0.0.1 PORT=$PORT AFLDB_BASE_URL=http://127.0.0.1:$PORT
  IR run $APP -- bash -c "cd $W/app/.next/standalone && exec node server.js" & )
IR run $APP -- bash -c "cd $W/app && AFLDB_E2E_BASE_URL=http://127.0.0.1:$PORT npx playwright test"
```

Global setup prints the resolved fixtures (`[e2e] lane seeded …`). Without `AFLDB_E2E_BASE_URL` the config starts
`.next/standalone/server.js` on 127.0.0.1:3100 itself (the runner's environment must then carry the server's too).

### The four site designs (`npm run test:e2e:designs`)

The site design is a build input, so `npm run test:e2e` tests whichever design was built. To test all four, run this one
command from the build clone, on the same kind of disposable copy as above. It applies the E2E seed; then, for each
design, builds with `AFLDB_SITE_DESIGN`, serves that build on loopback, runs the seeded suite and stops its own server. It
replaces the clone's `.next`, so never run it in a clone that serves something. The build alone gets a 30 s statement limit
(`AFLDB_STATEMENT_TIMEOUT_MS`), because prerendering on a busy host can pass the application's 5 s; the server keeps 5 s.

```bash
IR create-db $APP --template afldb_v2_<label>base_test
IR run $APP -- bash -c "cd $W/app && npm run test:e2e:designs -- --with-a11y"
```

| Option | Meaning |
|---|---|
| `--with-a11y` | also run `playwright.a11y.config.ts` (section 11) on each design; needs Firefox. Its passes, failures and skips are in `summary.json` |
| `--designs a,b` | only these designs. Exits 3 when they pass: a partial run is never the four-design result |
| `--port N` | loopback port (default 3130); refused when in use |
| `--out DIR` | logs, one JSON report per design and `summary.json` (default `test-results/e2e-designs`, git-ignored) |

It exits 0 only when all four designs were executed and are clean. It exits 1 when, in any design: a test fails or is
flaky; a test is skipped other than the three below; the build, the server or Playwright does not run; the set of tests
differs from the other designs; fewer tests pass than `MIN_PASSED` in the script says (191, and 83 accessibility tests: raise it when you add
tests); an accessibility test is skipped; or the rendered design is not the one asked for. Exit 2 is a usage error, a refused target or a
missing browser, before anything is built. Exit 4: the tests passed and `summary.json` could not be written.

**Which design was rendered** is proved four times, from the markers the release tool's `designWitness` uses: the build
record; `/` before and after the suite; global setup, which refuses a server
whose design is not `AFLDB_E2E_DESIGN`; and an automatic fixture that checks the last page of every test.

**When a journey fails** (AFLDB-ISSUE-451), beside the trace and the screenshot lies `stall-evidence.json` (seeded lane): second by second the processor time of the browser's processes and the
host's load and pressure during the test; then, asked after the failure, whether the page still runs script and still draws (`nextFrameMs` null = script runs, drawing stands still; no answer in 3 s = the page itself hangs), its
long tasks and frames, and when it loaded; other programs that keep a core busy, by name; and browsers left over by earlier runs. Nothing is added to the page while the test runs. A plain run copies the evidence
of a failed run to `test-results/e2e-failed/<time>/` (seeded lane, the last five), because Playwright empties `test-results/e2e` at the next start; `test:e2e:designs` keeps its own folders.

**Writing a journey.** One test runs in every design. State the behaviour in the spec and take whatever a design places or
names differently from the `site` fixture (`tests/e2e/support/design.ts`), which holds each design's literal expectation
(its nav labels in order, its notice, its not-recorded mark). Never skip a design. Where a behaviour does not exist in one,
say why in the spec and assert what its reader gets instead (see the coaches index journey).

### One-time links behind the reverse proxy (`npm run test:proxy-links`)

Opens and submits the admin invite and the e-mailed beta sign-in link in Chromium, scripts off and on, on the production build:
directly, then behind a private Caddy for `deploy/Caddyfile` and for `deploy/Caddyfile.production` (AFLDB-ISSUE-430). Run it after any
change to a Caddyfile, a `deploy/host-policy/*-caddy-*.patch`, `next.config.ts` headers, or either page. It also checks the policy of
other responses, `no-store`, the Back button, redirects, a link to another site, and that no line of the proxy's or the application's
output, no error report and no search log row holds a token. It needs `caddy` (`--caddy PATH` for another version), Chromium, a build made with
`AFLDB_BETA_GATE=on`, and a disposable migrated database; an empty one is enough. It serves on `--port-base` and the next two ports.

```bash
IR run $APP -- bash -c "cd $W/app && npm run test:proxy-links -- --port-base 3910 --out $W/proxy-links"
```

`--config name=FILE` (repeatable) replaces the two default configurations, for example with a patched copy of a host's file.
It exits 0 only when every check ran and passed (`FORMS 12 of 12 run, 12 as wanted` with the defaults), 1 when one failed or did
not run, 2 when it refused to start. `--out` must be empty; its logs hold only synthetic values.

**DEV smoke (read-only).** On the DEV host against the service's loopback port, or from the workstation through an SSH
tunnel. `AFLDB_E2E_BETA_ENV_FILE` names an env file holding `AFLDB_SESSION_SECRET` (and `AFLDB_BETA_EPOCH`); global
setup reads it in-process and mints a 4-hour beta claim into `.playwright/e2e-state/dev-smoke.json` (0600, git-ignored).
The secret is never printed or passed in argv. No admin sign-in, no database connection, no `@writes` or
`@seeded-only` test, and the read-only fixture above blocks (and fails on) any write attempt. Traces are off in this
lane (a trace would hold the claim). Two workers keep the load on shared DEV, and on the autocomplete rate limit, low.

```bash
AFLDB_E2E_BASE_URL=http://127.0.0.1:3100 AFLDB_E2E_BETA_ENV_FILE=/home/arm/projects/afldb/.env \
  npx playwright test --config playwright.dev-smoke.config.ts --workers=2   # from a clone at the revision DEV serves
rm -f .playwright/e2e-state/dev-smoke.json                           # afterwards
```

**Production parity (do not run without explicit owner authorisation).** Loading the config throws, so nothing runs,
unless `AFLDB_E2E_PRODUCTION_PARITY=read-only` and `AFLDB_E2E_BASE_URL=https://<production origin>` are both given; it
also refuses a private or loopback host and a set `AFLDB_TEST_DATABASE_URL`. `tests/e2e/production-parity.spec.ts` holds
the pins (players 4182, 3702, 1466; match 16887; 117 players for games 200-249 with 16+ finals, recorded Aug-Sep 2026).
A parity failure is a finding for the operator, never a cue to edit the pin. When authorised, run it with
`--workers=1`; the read-only fixture applies as in DEV smoke.

**Skips.** `npm run test:e2e`, `test:e2e:dev-smoke`, `test:a11y` and `test:admin-components` fail on any skip that is not declared and when no
test passed; the `admin-nav`, `nl-stress` and `telemetry-clear` configs, which skip by their settings, only when no test passed (`tests/no-silent-skip-reporter.ts`; Playwright itself exits 0). `--reporter` on the command line switches that off. Three, by design: two mobile-only checks skip on the desktop project and one keyboard check skips on mobile.
Expected totals (Linux Node 22): seeded 194 tests = 191 passed, 0 failed, 3 skipped, in each design (27 Dec 2026; on 28 Dec one test failed once in Club Archive: AFLDB-ISSUE-451); DEV smoke 178
tests = 175 passed, 0 failed, 3 skipped (DEV publishes the 2026 Brownlow count, so the pending-Brownlow journey is
`@seeded-only`). A skip is never a pass; any other skip or failure is a finding. Evidence:
`docs/v2/evidence/cycle-20261223b/e2e/`.

## 11. Accessibility scan (`tests/a11y`, axe-core)

A separate Playwright config, `playwright.a11y.config.ts` (`npm run test:a11y`), runs `tests/a11y/a11y.spec.ts`: axe-core
(`@axe-core/playwright`, devDependency) over 14 representative routes (home, search, players, a player profile, a season,
its fixtures, a match, a club, a records table, `/admin/login`, a draft year, a Brownlow year, the after-the-siren records, `/privacy`), light and dark, at 1440x900
and 390x844 (56 pages).
WCAG 2.0-2.2 A/AA violations fail a page at any impact; best-practice results are written to the evidence JSON and do
not fail it. No rule is disabled and nothing is excluded. Its `testDir` is outside `tests/e2e`, so the E2E lanes never
pick it up. The same config's `long-page-firefox` project runs `tests/a11y/long-page.spec.ts` (1 test): a club page of
over 1,000 table rows must load in Firefox at 390 px within 30 s (AFLDB-ISSUE-435: 65 to 89 s before, 2 to 6 s after). It
needs a populated database and `npx playwright install firefox`. A badly overloaded host can fail it falsely: the whole test
takes 3.7 to 5.4 s normally, but 25 to 29 s with 48 busy loops on 24 cores.
The `search-fields` project runs `tests/a11y/search-fields.spec.ts` (16 tests, AFLDB-ISSUE-441): every kind of field on
seven pages, and the suggestion list, in all five site themes, light and dark, at 390, 834 and 1440 px: text, placeholder, caret,
edge, hover, focus ring, typed and selected text (from pixels), autofill and disabled, plus axe's text contrast in each theme. It
sets the site theme in the page, never in the database, answers the suggestions itself and works on an empty migrated database.
The token pairs behind it are computed without a browser in `tests/site-design.test.ts`.

- **Suggestion outline:** `tests/a11y/suggestion-outline.spec.ts` (both widths) checks what axe cannot see: the search
  suggestion chosen with the arrow keys has a solid 2px outline of at least 3:1, light and dark, with reduced motion on. It
  reads the style through `settledOutline` (`tests/a11y/support/settled.ts`): no unfinished animation and two identical
  frames in a row, or it throws after 3 s. The reduced-motion rule shortens transitions to 0.01 ms, so the first frame still
  has the old value; use the helper, never a delay, for any style read after a state change. Three controls in the
  spec prove it fails on a low-contrast outline and on one that never settles.
- **Target:** a production build on loopback only; the config throws for any other host, because the spec issues a
  `/search?q=` (logged to `nl_search_log`). It aborts the client health beacon. Unset `AFLDB_E2E_BASE_URL` starts
  `.next/standalone/server.js` on 127.0.0.1:3100.
- **Designs:** the design is a build input (`AFLDB_SITE_DESIGN`), so run it once per design build.
- **Options:** `AFLDB_E2E_LOOPBACK_ONLY=1` black-holes every non-loopback request; `AFLDB_A11Y_EVIDENCE_DIR` writes one
  JSON per route x theme x viewport; `AFLDB_A11Y_SEASON` / `AFLDB_A11Y_CLUB` choose the season and club routes;
  `AFLDB_A11Y_LONG_CLUB` the long page (default `carlton`).

```bash
AFLDB_E2E_BASE_URL=http://127.0.0.1:3750 AFLDB_E2E_LOOPBACK_ONLY=1 npm run -s test:a11y   # one design build on loopback
```

### Admin components on a blank page (`tests/admin-components`)

`npm run test:admin-components` (`playwright.admin-components.config.ts`) renders real admin client components with the
repository's React and stylesheet, and drives them by keyboard in Chromium and Firefox: where focus goes when a destructive
confirmation or the player-link dialog opens and closes, and what is announced. It needs the browsers only: no app, build,
server, database or session. Server actions are stubs, so it says nothing about what an action does. To add a component, render
it in `page.tsx`.

### Permanent account deletion (`tests/admin-account-deletion`, AFLDB-ISSUE-452)

`playwright.account-deletion.config.ts` deletes accounts, so it is not part of `npm run test:e2e`. It refuses to start unless it runs
under `tools/v2/isolated-pg.ts run <afldb_v2_*_test> --` with `AFLDB_E2E_BASE_URL` naming a server on loopback that reads the same
database, with the beta gate off. It makes its own accounts. `AFLDB_E2E_EVIDENCE_DIR` says where screenshots go.

## 12. Backup archive (`tests/archive`, AFLDB-ISSUE-352)

`tests/archive-tool.test.ts` runs `tests/archive/harness.py` in the DB-free suite (Linux, not root; skipped on Windows). Each case says
`[real]` or `[simulated]`. The destinations are directories on filesystems in memory, so nothing here is evidence about a physical disk.
Four more harnesses are run by hand after a change to `tools/maintenance/archive/`:

```bash
python3 tests/archive/pg_harness.py                 # real pg_dump and restores, a throwaway cluster on a unix socket
python3 tests/archive/limits_harness.py IMAGE       # dumps that try to use up space, memory, time; one small unprivileged container (about 10 min)
python3 tests/archive/container_harness.py IMAGE    # full, read-only and bind mounts, in unprivileged containers of a local image
python3 tests/archive/mutants.py --jobs 4           # removes each protection in turn; the harness must notice (some minutes)
```

Each case fails when a process that works in its folder is left, and ends it. Let the harnesses end, or stop them with Ctrl-C. After `kill -9` the PostgreSQL
of `pg_harness.py` ends with it, but one that computes at that moment may go on, and folders named `afldb-*` stay in `/tmp` and in `/dev/shm`, which is memory:
end and remove those of your own run, by number and by name.

## 13. Workstation copy of the backup archive (`tests/archive-workstation`, AFLDB-ISSUE-352)

`tests/archive-workstation.test.ts` checks the texts everywhere and, **on Windows only**, runs `harness.ps1` in Windows PowerShell 5.1; on Linux those cases
are skipped, so a green Linux run says nothing about them. The harness replaces the server and both alarm routes; each title says
what is real and what is simulated. After a change to `tools/maintenance/archive-workstation/` run by hand on Windows:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File tests\archive-workstation\harness.ps1     # about a minute; needs Git for Windows (gpg)
powershell.exe -NoProfile -ExecutionPolicy Bypass -File tests\archive-workstation\mutants.ps1     # removes each protection in turn; 15 to 30 minutes
```

`loopback-server.sh` (Linux, an sshd of its own on 127.0.0.1 with throw-away keys and the archive tool's own export code) and `loopback.ps1` (Windows,
the built-in OpenSSH through `ssh -L`) test the real transfer, the decryption check and `afldb-archive-taker.sh` on what the sshd really wrote to the journal. Never pass `-Operational` in a test (section 14).

## 14. Test runs and real alarms (AFLDB-ISSUE-445)

A test must never send a real mail, event-log entry, pop-up or alarm. On 27 December 2026 three event-log entries did appear: the
workstation program itself had been started with a test configuration, which it refused (`unusable value for remote_dir`), and nothing told it
that this was a test. Now the two are separate:

- **A test run is marked.** `markTestRun` (`tests/test-run.ts`) sets `AFLDB_TEST_RUN` and removes `AFLDB_ALARM_CMD`, `AFLDB_FAILURE_TRANSPORT` and
  `AFLDB_SMTP_*`. vitest, every Playwright config and the runners call it, the harnesses and `isolated-pg.ts run` set the mark, and children inherit
  it. A server that you start by hand for tests, not under `isolated-pg.ts run`, needs `AFLDB_TEST_RUN=1` too.
- **A test that forgets its stand-in reaches nothing.** The shell checks have no channel but the variable that was removed. The programs that have
  one refuse while the mark is set: the mailer (except a host in `.invalid`), the archive tool (except a command in the temporary folder) and the
  workstation copy, which also needs `-Operational`: only its installed tasks and the `Archive` and `ArchiveFetch` commands pass that.
- **The mark cannot quietly silence production.** Nothing installed sets it, units and scheduled tasks do not inherit it from a console, and the
  workstation program ignores one that Windows keeps for the account or the computer. A refusal is a **failed** alarm: exit code 4 and a line in the
  log (without the switch the workstation's `Fetch` and `Watch` do not even start, also when all is well), or a failed delivery on the administrator's "send a test" button.

A test sets its stand-in after the mark. Prove a refusal with a copy whose channel is replaced, never with the real program (case `real-channel` in
`tests/archive-workstation/harness.ps1`). `tests/test-run.test.ts` lists every file that can notify somebody; a new one must be added there.
