# Return 02: afldb-reviewer, step 11 independent review of the test infrastructure and DB safety controls (ISSUE-412)

Persisted verbatim by the orchestrator on receipt, before any further dispatch.

---

## Verdict: PASS-WITH-MED

No CRIT or HIGH, so there is no fix plan. Six MED findings: one in the preflight logic, one residual skip idiom, two blocker statements the repository contradicts, two documentation gaps. I wrote no files.

**How this was checked.** I have no shell, so I reviewed the files at the worktree head rather than the literal `faef8899..5703e50d` diff. Three things were sampled, not exhaustively verified:
- The 38-file `resolveTestPython` convergence: I confirmed no remaining `AFLDB_TEST_PYTHON` reader under `tests/`, `tools/`, `src/` or `packages/`.
- The `draftguru-acquisition` conversions: by grep only, because of the NUL bytes.
- The Vitest `shuffle` semantics: read from `D:\dev\afldb\node_modules\@vitest\runner`, not the worktree's own install.

### What holds

- **Preflight is read-only and refuses before connecting.** `tools/dev/preflight.ts:273-277` returns on any `testDsnProblems` result before `postgres()` is called. The session sets `default_transaction_read_only = on` on a single connection, and the only statements are identity, the migration ledger and `SEED_COUNTS_SQL`.
- **No DSN or password is printed.** Errors go through `redactConnectionError`; `final/preflight-seeded.log` and `preflight-schema.log` show only database name, role and counts.
- **`--mode test` cannot inherit deploy defaults.** `preflight-core.ts:103-104` refuses `--dsn-env`, `--expect-database`, `--expect-role` and `--ssh-host`; line 146 returns before the deploy defaults; line 190 requires the live `current_database()` to end in `_test`.
- **The `settle-afl-api` deletes touch only the suite's own fixtures.** The two literals at lines 177-178 appear nowhere else in `tests/`, `tools/`, `src/` or `packages/`. Keying by `legacy_club_hist` is narrower than the old `club_id IN (homeClubId, awayClubId)` form, whose ids are unset when `beforeAll` fails.
- **The ISSUE-363 snapshot-identity assertion is unchanged in effect.** It is read after `cleanup()` and asserted after the connection closes (lines 1024, 1043-1049).
- **The leak root cause follows from the code.** Clubs are committed at 887-900, the precondition throws at 905-907, and `afterAll` → `cleanup()` → `allMatchKeys()` → `matchKeyFor()` throws at 538-539 before any delete.
- **`{ shuffle: false }` is the right mechanism.** The runner resolves `this.shuffle ?? options.shuffle ?? …` (`chunk-artifact.js:1930`), so an explicit `false` wins over `--sequence.shuffle`. Both blocks are ordered scenarios and no assertion changed.
- **`venue-records` now asserts.** Line 247 replaces the vacuous return.
- **No weakened coverage in the DB-free files.**
  - Skips became failing prerequisite tests through `requireSourceSnapshot` and the explicit psycopg tests.
  - `childOutput` only reformats the assertion message.
  - The Brownlow drift test copies exactly what `loadFixturePrerequisite` reads (`brownlow-fixture-prerequisite.ts:81-87`).
  - The Linux-only skips are declared in titles.
  - The P10 timeout is win32-only.
- **Keeping ISSUE-412 open is correct under CLAUDE.md §5.**

### MED findings

**F-101 — `tools/dev/test-preflight-core.ts:200-207`: the leak this issue found is classified `schema-only`.**
- `classifySeedTier` returns `schema-only` whenever seasons, players and matches are all 0, whatever the club count.
- Failure: a schema-only database carrying the two leaked ISSUE-228 clubs (clubs=2, organizations=2, the rest 0) gets READY from `--expect-base schema-only`; `settle-afltables` then runs instead of refusing.
- The comment at 203-204 says migrations may seed clubs, organisations and sources. `final/preflight-schema.log:24` shows a real schema-only base is all zeros, including `afltables_source=0`.
- Change: `schema-only` only if every count is 0; `seeded` only if every count is above 0; otherwise `partial`. Fix the comment.
- Also fix the `empty` fixture at `tests/workflow-preflight.test.ts:467`, which uses `afltables_source: 1`.
- Acceptance: add a case `{all zero, clubs: 2, organizations: 2}` → `partial` and all-zero → `schema-only`, then `npx vitest run tests/workflow-preflight.test.ts`.

**F-102 — `tests/integration/draftguru-import.test.ts:73-82, 214` and siblings: integration files still skip on absent psycopg or snapshot.**
- `canRun` folds psycopg, the git-ignored `annual-html-20260826/raw/years` snapshot and the import role into one `describe.skipIf`. With the snapshot unstaged, nine blocks skip and the title names only the role.
- The same psycopg-gated idiom is at `dob-enrichment-issues.test.ts:52`, `awards-reload-links.test.ts:76-124`, `admin-awards.test.ts:154` and `after-siren.test.ts:110` (that last one does name its reason).
- The owner forbade silent skips on absent data. The record's "every skip has a declared reason" is true only for the run that had every prerequisite.
- Change: add one failing prerequisite test per file for psycopg (and the snapshot in `draftguru-import`), as `tests/draftguru-import.test.ts:47` does; keep the role-parity skip, which is declared. Failing that, list these gates in record section 10 and narrow the claim.
- Acceptance: run `draftguru-import` on a seeded copy with the snapshot moved aside; expect one named failure, not nine silent skips.

**F-103 — record §7 matrix, §10 blockers, `issues.md:57518`, `docs/testing.md:190`: the Brownlow blocker reason is contradicted by the repository.**
- The record says the two suites have "no buildable base" because the template derives from the quarantined ISSUE-331 store.
- The CLAUDE.md quarantine covers the two WSL distributions and `D:\tmp\afldb-v2-pg16`, not the retained artefacts on streamanator.
- A WSL-free route is documented and was run twice:
  - `docs/v2/gap006-release-readiness-2026-11-01.md:120-136` records the hash-pinned artefacts in `/home/arm/afldb-v2-brownlowverify-20261028/xfer` and an 8/8 run.
  - `docs/v2/evidence/remediation-20261114/run3/integ/brownlow-clones.sh` and its README lines 25-26 record 3/3 and 8/8 on 14 Nov, after ISSUE-331 closed.
- My launch ruling (`01-reviewer-plan-review-rev1.md:22`) made the test "provenance shown non-production", and the record does not answer it.
- I could not check whether the artefacts still exist on the host.
- Change: either verify the artefacts read-only and run both suites on a fresh isolated cluster by reproducing the documented steps (not executing the run-3 script; password via `PG*` environment, never argv), or restate the blocker truthfully. A truthful statement names the artefact path and the three files, says whether they are present, and gives the real gate: the provenance determination or owner authorisation, as on 1 Nov.
- Acceptance: the four locations state the same reason, and it matches the 1 Nov document.

**F-104 — record §7 and §10, `issues.md:57520`: the `brownlow-pending-populated` blocker is unsupported.**
- The record says "a C2 rehearsal database: no such database may be created here".
- The file needs `AFLDB_POPULATED_REHEARSAL_STATE=1` on a disposable copy of a populated rebuild where 2026 Brownlow is really pending (`tests/integration/brownlow-pending-populated.test.ts:21-31`).
- The ISSUE-412 seeded base is a C2 2026 rebuild, and the run-3 README (line 52) describes that state as 2026 complete with Brownlow coverage pending.
- Disposable copies are authorised, and the suite refuses in `beforeAll` if its preconditions fail.
- Change: at the next seeded-base build, run the file on a fresh copy with the flag; record 4/4, or the exact precondition it refuses on. Until then, reword the blocker as "not attempted on the seeded base".

**F-105 — `docs/testing.md:160-166`: "DB-free" and "already exports the DSNs" are wrong when `.env` names a database.**
- `tests/setup.ts:38-47` loads `.env`.
- In a checkout whose `.env` sets `AFLDB_TEST_DATABASE_URL`, `npm run test:unit` runs the 20 DB-backed tests in `fitzroy-core-import` and `special-records-replay-parity` against it. The record notes the latter leaves an `auth_users` fixture row.
- `npm run test:integration` likewise writes to it in shared mode with nothing exported.
- This is pre-existing behaviour of `npm test`, but the new labels invite it against a shared `afldb_test`.
- Change: say in section 5 that both scripts honour `.env`, that `test:unit` is DB-free only when the DSN is unset in both places, and that `test:integration` outside `isolated-pg run` is shared mode against whatever `.env` names.

**F-106 — `docs/testing.md:134`: the ANALYZE step is a placeholder.**
- `node <a script that runs ANALYZE>` is not a command. The step is required (the club-comparison ceilings), so the next session must improvise.
- The obvious improvisation, `psql "$DSN" -c ANALYZE`, puts the DSN in argv, which line 145 forbids.
- Change: commit a tiny tool or give the exact one-liner that reads `AFLDB_TEST_DATABASE_URL` from the environment inside `IR run`.

### LOW (no work)

- `settle-afl-api.test.ts:1033-1042`: a throw from a `finally` delete (for example an FK violation after a half-finished `cleanup()`) replaces the original error and skips `sql.end`.
- `test-preflight-core.ts:156-170`: there is no host or port refusal. Your brief described a "port-5432-production-like" refusal; the code and `docs/testing.md:150` claim only the `_test` and dev/prod name checks. That is acceptable because the session is read-only and the write-path guards live elsewhere.
- `test-preflight-core.ts:166`: `decodeURIComponent` on a malformed `%` throws uncaught. The message carries no DSN.
- `test-preflight-core.ts:168`: the `afldb_dev`/`afldb_prod` check is unreachable after the `_test` check, and there is no `afldb_prod` test case.
- The preflight does not warn when the DSN names an `afldb_v2_rb_*` database, although `docs/testing.md:152` says never to run vitest against one.
- `docs/testing.md:208-209`: `rm -rf "$W" "$W-pg"` and the `ss | grep` check are unguarded against unset variables; `${W:?}` would be safer.
- `docs/v2/local-release-review.md:284` still sets `AFLDB_TEST_PYTHON`.
- `issues.md:57495` says "The fix is merged" ahead of the merge.
- `venue-records.test.ts:149`: `smallVenueId` reuses the "no matches with a venue" message for a different condition.

### Return JSON

```json
{
  "role": "reviewer",
  "summary": "ISSUE-412 step 11 independent review: PASS-WITH-MED; DB safety controls and the fixture-cleanup change hold; six MED, no CRIT/HIGH",
  "edits_made": [],
  "findings": [
    {"id": "F-101", "grade": "MED", "file": "tools/dev/test-preflight-core.ts:200", "summary": "classifySeedTier labels a leaked-club schema-only database as schema-only; require all-zero"},
    {"id": "F-102", "grade": "MED", "file": "tests/integration/draftguru-import.test.ts:73", "summary": "Integration files still skip silently on absent psycopg or snapshot"},
    {"id": "F-103", "grade": "MED", "file": "issues/open/AFLDB-ISSUE-412.md:191", "summary": "Brownlow blocker reason contradicted by the documented, twice-run streamanator artefact route"},
    {"id": "F-104", "grade": "MED", "file": "issues/open/AFLDB-ISSUE-412.md:193", "summary": "brownlow-pending-populated recorded as blocked without an attempt on a seeded-base copy"},
    {"id": "F-105", "grade": "MED", "file": "docs/testing.md:160", "summary": "test:unit and test:integration honour .env; DB-free and exports-the-DSNs labels mislead"},
    {"id": "F-106", "grade": "MED", "file": "docs/testing.md:134", "summary": "ANALYZE step is a placeholder, inviting a DSN in argv"},
    {"id": "F-107", "grade": "LOW", "file": "tests/integration/settle-afl-api.test.ts:1033", "summary": "finally deletes can mask the original teardown error and skip sql.end"},
    {"id": "F-108", "grade": "LOW", "file": "tools/dev/test-preflight-core.ts:156", "summary": "No host/port refusal, unreachable dev/prod check, uncaught decodeURIComponent, no rb-name warning"},
    {"id": "F-109", "grade": "LOW", "file": "docs/testing.md:208", "summary": "Cleanup commands unguarded against unset variables; stale AFLDB_TEST_PYTHON in local-release-review.md:284; issues.md says merged before merge"},
    {"id": "F-110", "grade": "LOW", "file": "tests/integration/venue-records.test.ts:149", "summary": "smallVenueId reuses the no-matches-with-a-venue message for a different condition"}
  ],
  "escalated_to": "none",
  "self_check": "Read from disk in D:\\dev\\afldb-issue-412: both preflight files, the preflight tests, settle-afl-api hooks and cleanup, the Vitest runner shuffle resolution, docs/testing.md, the record, the issues.md entry, the preflight evidence logs and the run-3 and gap006 Brownlow documents; ran no commands and wrote no files"
}
```
