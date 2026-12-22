# Combined independent review: cycle candidate 7b129a54 (base 8a618e4a), 22 Dec 2026

Reviewer: `afldb-reviewer` (one pass, dispatched by the cycle orchestrator). Input: the code diff
`8a618e4a..7b129a54` excluding `docs/v2/evidence/**`, `documentation/**` and generated indexes (3,271 lines), plus the
candidate worktree for context. The streams' own conclusions were deliberately withheld so the read is unanchored. The
reviewer ran no command and wrote no file.

Orchestrator disposition (recorded after the verbatim return below): no CRIT, HIGH or MED, so no fix commit was
required; the five LOW and four INFO findings create no work (CLAUDE.md section 15). The reviewer's two unverified items
are closed by the consolidated validation in `README.md` (the `gap029-ops` and `deploy-release` files ran green inside
the DB-free suite on Linux Node 22 at this head).

---

## Verbatim return

# Combined code review: release candidate 7b129a54 (base 8a618e4a), 22 Dec 2026

Duty: second-opinion code review of one diff (not a plan review, not a fix plan). I wrote no file and ran no command.

## Overall verdict: PASS-WITH-FINDINGS

No CRIT, HIGH or MED. Five LOW and four INFO; none creates mandatory work. Nothing found blocks the DEV deploy.

Not verified, because I cannot run anything:
- **Profile digests.** The two SHA-256 literals in `tools/v2/gap029-ops/profile.production.env` were not recomputed. `tests/gap029-ops.test.ts:20` (TREE) and the "expects exactly the migration ledger this revision ships" test derive them from the tree, so a green run of that file is the proof. Confirm it ran green on this head before a production build; on DEV a mismatch is only a WARNING.
- **Test outcomes.** I read the tests but did not see them run.
- **Live DEV state.** The ledger at 119 and `seasons.status` for 2026 on `afldb_dev` are taken from the brief, not checked.

## Priority 2: will release.mjs build and adopt on DEV?

**Verdict: WILL ADOPT. No new profile key, env var or flag is needed on DEV.**

- **Invocation.** `deploy/sync-dev-release.sh:307-309` runs `release.mjs build --checkout … --revision … --afldb-env development`. It uses the copy extracted from the pinned commit (`deploy/sync-dev-remote.sh:774-785`).
- **New check.** `cmdBuild` calls `checkCandidateLedger` at `deploy/release.mjs:1621`. That function (`deploy/release.mjs:2089-2111`) throws only when `afldbEnv === 'production'` (2099-2102). In development an incompatibility is logged as a WARNING (2103) and recorded in `release.json`.
- **Expected status at this head.** The profile pins 119 / `119_draftguru_gate_app_read.sql`, with base 118 and pending 119. The tree has exactly 001..119 (Glob confirmed 110-119, and the diff touches no migration). So the status should be `ok`, subject to the digest caveat above.
- **Inputs.** The check reads only Git (`ls-tree`, and `git show <rev>:tools/v2/gap029-ops/profile.production.env`). The profile is tracked in the revision. Nothing is read from the host environment.
- **Imports.** The diff adds no import to `release.mjs` (lines 53-68 are unchanged; `createHash` was already imported). The gate's tool extraction therefore needs nothing new.
- **Pre-existing DEV ledger gate.** `afldb_pf_compare_ledger` (`deploy/sync-dev-remote.sh:488-504`) is untouched and independent of the profile. It requires the applied ledger to be a prefix of the target revision. With DEV at 119 and the target at 119, and no migration edited, it is unaffected.
- **`release.json`.** The new `migrationLedger` field is written at `release.mjs:1760` and `2586`. I found no reader in `release.mjs` that enumerates keys (the grep shows only writers), so `verify`, `promote` and `status` are unaffected.
- **Node.** `engines` is `22.x` and there is no `.npmrc`, so no `engine-strict`. The DEV build runs under the unit-pinned v22.23.2 and `npm ci` never rewrites the lock. The interpreter check at `release.mjs:1545` is unchanged.

**Rollback remains possible.**
- **Automatic recovery.** `deploy/sync-dev-release.sh:235` calls `rollback --attended --to <pre-id>` with no `--ledger-head`. `checkRollbackLedger` returns `not-checked` and proceeds (`release.mjs:348`). No migration runs in this deploy, so the "ledger changed" branch (`sync-dev-release.sh:225-234`) should leave automatic rollback enabled.
- **Manual rollback on DEV.** With `--ledger-head 119_draftguru_gate_app_read.sql`, a previous release built from main at 119 gives `match`.
- **Schema.** The candidate adds no schema, so the previous application runs on the same database.
- **Production later.** Rolling back to a 118-built release needs `--accept-schema-ahead 119_draftguru_gate_app_read.sql`. This is documented in the `docs/deployment.md` §11 addition and covered by `tests/deploy-release.test.ts` (the r119 cases).
- **Behaviour change to know.** `schema-behind` and `name-mismatch` are now refused with no acknowledgement (`release.mjs:353-362`). The escape is to omit `--ledger-head`. This is intended and tested.

## Findings

### R-001 — LOW — `tests/workflow-preflight.test.ts:506`
- **What is wrong.** The new spawn test sets `AFLDB_TEST_DATABASE_URL: ''` to keep the database out of a DB-free suite. `envValue` falls back to `.env` on an empty string (`tools/dev/preflight.ts:107`: `process.env[name] || file.get(name)`).
- **Failure scenario.** In a checkout whose `.env` names a test database, this unit test opens a real read-only connection to it (`preflight.ts:290-294`) and runs the migration-parity and seed-count probes. The outcome is not wrong (only the Node line is asserted; `*_test` names only; read-only session). It is a hidden DB dependency and up to 5 s of connect time in the DB-free run.
- **Smallest fix (optional).** Assert only on the first finding line and do not rely on the env override. Alternatively, give `preflight.ts` a test seam that treats a defined-but-empty variable as "unset, do not read `.env`".

### R-002 — LOW — `tests/integration/release-gates.test.ts:1261`, `1265`, `1272`, `860`
- **What is wrong.** Four restored gates assert "no violations" without asserting that the checked population is non-empty.
- **Evidence.** By the file's own comments, on the seeded base there are no birth-date issues and no backlog. So 1265, 1272 and the issue grain of 1261 check zero rows, and 860 passes as 0 = 0. The evidence grain of 1261 is said to cover 2 players, but nothing asserts that. The season gate does assert `n > 0`, so the convention is applied unevenly.
- **Why it is only LOW.** Each detector is proven able to fail by the rolled-back corruption tests and to pass by the positive controls. The unmet original requirements are kept as title-tagged skips. `docs/testing.md` section 9 states the empty populations openly. Evidence counts are pinned by other gates in the same file.
- **Smallest fix (optional).** Have `retainedBirthDateViolations` return the size of its `disagreeing` set. Assert `> 0` at 1261 with a BASELINE-PINNED comment, matching the season gate.

### R-003 — LOW — `tests/integration/release-gates.test.ts:713`
- **What is wrong.** `draftIdentityViolations` builds the linked set only from rows where `s.key = 'draftguru'`, while the people count uses all rows.
- **Failure scenario.** A linked `draft_persons` row from any other source is invisible to the "linked outside the reviewed bridge and ledger" check. That is a hypothetical state today, since the table is DraftGuru-only.
- **Smallest fix (optional).** Add a violation when any row has `draftguru = false`.

### R-004 — LOW — `src/app/admin/season-lists/actions.ts:22-26` (comment) with `src/app/players/[slug]/page.tsx:60`
- **What is wrong.** A membership removed by an admin keeps rendering "Listed with <club> for <season>" on the public profile until the ISR window (3600 s) lapses and the page is next requested.
- **Assessment.** The bound is documented and accepted in the diff. It is noted because the stale direction is a positive status claim. No fix proposed. If the owner wants it tighter, the mutation result can carry the affected player's path in `revalidatePaths`.

### R-005 — LOW — `tests/integration/admin-season-lists.test.ts` (the new "feeds the profile career status from data" test)
- **What is wrong.** The app role's read of `season_list_members` is not exercised by any test. The test's own comment says its `sql` runs as the test owner.
- **Why it is only LOW.** I verified the grant on disk: `src/db/migrations/096_season_list_members.sql:249` calls `afldb_meta.grant_app_read('season_list_members')`. The fail-closed risk is therefore closed by the migration, not by a test.
- **Acceptance check after DEV deploy (proposed; the owner or orchestrator runs it under §9).** Load one profile outside the prebuilt set for a player whose last season is 2026. Expect `2018–2026 · 2027 status not recorded`, or `Listed with <club> for 2027`. A 500 would mean the grant is missing on that database. "Played in 2026 (season in progress)" would mean `seasons.status` for 2026 is not `complete` there.

### R-006 — INFO — `src/db/queries/players.ts:653` with `src/db/migrations/015_brownlow_grain_and_coverage.sql:54`
`seasons.status` defaults to `'complete'`. The rule is correct for 2027 because `data/reference/seasons.json:17-19` registers 2027 as in progress. A future season opened without setting `in_progress` would, on its first match, read as complete and show "<year+1> status not recorded" in round 1. This belongs in the season-opening runbook, not this diff.

### R-007 — INFO — `src/lib/player-career-status.ts:96-102`
`copied_list` memberships count as verified list membership. A copy-forward of 2027 lists into 2028 would show every copied player as "Listed … for 2028" once 2027 completes, until the list is pruned. This is consistent with the owner policy (the list is the admin's assertion). Flagged so the owner knows the consequence.

### R-008 — INFO — `deploy/release.mjs:347-366`
`targetHead` is not checked against `MIGRATION_NAME_RE`; only `ledgerHead` is. A malformed recorded head would fall through to the "ahead" branch. `release.json` heads come from `migrationHeadOf`, so this is unreachable in practice.

### R-009 — INFO — `tests/gap029-ops.test.ts:52`
The digest literals in "parses cleanly" are snapshot pins. They are acceptable because the next test derives rows, last name, digest, base and pending independently from the tree. The pin is checked against the tree, never the reverse.

## What I checked and found correct

**Priority 1: player status against the owner policy**
- **No clock.** `src/lib/player-career-status.ts` reads no clock, and no `stillPlaying` or `getUTCFullYear` remains on any profile path in `src/`.
- **Reference season.** It is `max(season)` from `matches` (`players.ts:650-655`). `matches.home_score` is `NOT NULL` (`003_matches.sql:45`) and fixtures live in their own table, so the opened, empty 2027 row cannot move it.
- **No fabricated endings.** Recorded years are always a closed span. Status is one of listed, in-season or "<year> status not recorded", or absent. No retired or delisted wording and no dates.
- **Neutral cases.** A previous-season player gets the neutral "not recorded" line, not active. A player missing from an incomplete list stays neutral. A zero-game player gets "No senior VFL/AFL match is recorded" unless actually listed.
- **Gaps and stints.** Left to the season table; nothing collapses them.
- **Identity and NULLs.** The query keys on `player_id` only, with no name matching. A NULL reference season gives no status. A missing `seasons` row reads as in progress, which is the conservative direction.
- **Four designs.** Classic (`page.tsx:853-857`), Footy Record, Stats Desk and Club Archive all render the same `careerStatus` object through `data-career-years` and `data-career-status`. No design keeps its own rule.
- **AFLW.** The AFLW profile route is untouched by the diff.
- **Test mocks.** Both test files that mock `@/db/queries/players` for the profile page supply the new export.

**Priority 2: ledger tooling**
- The names digest is computed three ways: `ledgerNamesDigest` in JS, `cut -f1 | sha256sum` in shell, and `string_agg … || E'\n'` in SQL. I read them as byte-equivalent (each name followed by a newline).
- The restore check now uses `cmp` against `ledger-before.tsv` and the `LEDGER_PREFIX` override is removed.
- The three shell allowlists and `PROFILE_KEYS` carry the same five new keys.
- `gap029-ops-lib.ts` importing `release.mjs` is typed through `allowJs` (`tsconfig.json:9`).

**Priority 4: Node runtime**
- `nodeVersionFinding` passes `v22.23.x` and fails other majors only in `--mode test`.
- Rebuild mode warns only. The deploy, merge, implementation and read-only preflights do not check the major.
- The `rehearsal-package.mjs` refusal runs only on the CLI entry path (`:641-651`), before the launch specification is read. Importing the module is unaffected.
- No tracked 64-hex `lockfile_sha256` pin exists under `tools/`, `tests/`, `deploy/`, `data/` or `src/` that the `package-lock.json` change could stale.
- There is no `.github/workflows` directory and no `.npmrc`.

## What I read
- The full diff, `cycle-code-diff.patch` (scratch copy of `git diff 8a618e4a..7b129a54` with the exclusions above), lines 1-3271.
- In the candidate worktree:
  - `src/lib/player-career-status.ts` (whole file)
  - `deploy/release.mjs` (800-829, 2084-2111, 2205-2249, plus targeted greps for imports and `migrationLedger`)
  - `deploy/sync-dev-release.sh` (150-329)
  - `deploy/sync-dev-remote.sh` (768-797, plus a ledger grep)
  - `deploy/sync-dev.ps1` (grep only)
  - `tools/dev/preflight.ts` (236-310, plus `envValue`)
  - `tools/v2/rehearsal-package.mjs` (636-651)
  - `src/db/migrations/096_season_list_members.sql` (60-124, plus the grant grep)
  - `src/db/migrations/003_matches.sql` and `015_brownlow_grain_and_coverage.sql` (greps)
  - `data/reference/seasons.json` (2027 entries)
  - `tsconfig.json` and `package.json` (greps)
  - Targeted greps across `src/` and `tests/` for `stillPlaying`, clock reads, `formatSpan` callers, `vi.mock('@/db/queries/players'`, `nodeVersionFinding`, and the old notice text
- Not read, as instructed: `docs/v2/evidence/**` and `documentation/plans/**`.

```json
{
  "role": "reviewer",
  "summary": "Candidate 7b129a54: PASS-WITH-FINDINGS (5 LOW, 4 INFO; no CRIT/HIGH/MED). DEV release verdict: WILL ADOPT with no new key, env var or flag; rollback remains viable.",
  "edits_made": [],
  "findings": [
    {"id": "R-001", "grade": "LOW", "file": "tests/workflow-preflight.test.ts:506", "summary": "Empty AFLDB_TEST_DATABASE_URL falls back to .env (tools/dev/preflight.ts:107), so a DB-free test can open a read-only test-database connection"},
    {"id": "R-002", "grade": "LOW", "file": "tests/integration/release-gates.test.ts:1261", "summary": "Restored birth-date and backlog-issue gates (1261, 1265, 1272, 860) do not assert a non-empty checked population; mitigated by corruption tests and declared skips"},
    {"id": "R-003", "grade": "LOW", "file": "tests/integration/release-gates.test.ts:713", "summary": "Linked set filters to source draftguru, so a linked row from another source would escape the outside-review check"},
    {"id": "R-004", "grade": "LOW", "file": "src/app/admin/season-lists/actions.ts:22", "summary": "A removed membership keeps showing 'Listed with ...' for up to the 3600 s ISR window; documented accepted bound"},
    {"id": "R-005", "grade": "LOW", "file": "tests/integration/admin-season-lists.test.ts:908", "summary": "App-role read of season_list_members is untested; grant verified on disk at 096_season_list_members.sql:249"},
    {"id": "R-006", "grade": "INFO", "file": "src/db/queries/players.ts:653", "summary": "seasons.status defaults to 'complete'; a future season opened without in_progress would read as complete on its first match"},
    {"id": "R-007", "grade": "INFO", "file": "src/lib/player-career-status.ts:96", "summary": "copied_list memberships count as verified list membership"},
    {"id": "R-008", "grade": "INFO", "file": "deploy/release.mjs:347", "summary": "targetHead is not grammar-checked in checkRollbackLedger; unreachable with tool-written release.json"},
    {"id": "R-009", "grade": "INFO", "file": "tests/gap029-ops.test.ts:52", "summary": "Digest literals are snapshot pins, acceptable because the next test derives them from the tree"}
  ],
  "escalated_to": "none",
  "self_check": "Read the whole diff and verified each claim against candidate files on disk (grant at 096:249, matches.home_score NOT NULL, development-only WARNING path at release.mjs:2099-2103, sync-dev build invocation and rollback call, envValue fallback); did not recompute SHA-256 digests or run any test."
}
```
