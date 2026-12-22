# Proposed ledger text: ISSUE-351 migration-119 correction (22 Dec 2026)

This stream was not authorised to edit `issues.md`, `IssuesIndex.md` or `CHANGELOG.md`. The main session applies the text
below **before the merge** (reviewer finding F-015). The commit SHAs and the merge revision are filled in by the main
session. ISSUE-351 **stays OPEN**.

## 1. `issues.md`: new dated entry at the top of the ISSUE-351 section (above the 21 Dec addendum)

```markdown
- **22 Dec (stream 351): migration-119 ledger correction implemented on `claude/issue-351-m119-compat`; ISSUE-351 stays open.**
  R1 of the 21 Dec record is implemented as a ledger contract rather than a moved literal. `tools/v2/gap029-ops/profile.production.env`
  pins, as reviewed values, the candidate ledger the revision ships (`EXPECT_LEDGER_ROWS` 119, `EXPECT_LEDGER_LAST`
  `119_draftguru_gate_app_read.sql`, `EXPECT_LEDGER_NAMES_DIGEST` `e8692e64…`, the sha256 of the migration names in
  `COLLATE "C"` order) and production's release base (`RELEASE_BASE_LEDGER_*` 118 / `118_fixtures_unconfirmed_participants.sql`
  / `e3ffb49e…`) with the exact pending set (`RELEASE_PENDING_MIGRATIONS` `119_draftguru_gate_app_read.sql`). One shared
  implementation (`deploy/release.mjs`) checks it. Enforced by:
  - `tests/gap029-ops.test.ts` (tree == profile; a synthetic `120_*` with the profile unmoved fails);
  - `prod-stage.sh` at `prep` and every phase (`check-ledger-tree`, STOP 3);
  - `release.mjs build`/`adopt` for production (refused before any lock or workspace; `release.json` records `migrationLedger`).

  The live ledger is compared exactly, names included, at preflight and capture. Check-capture and restore assembly compare
  name+checksum per row; the restored ledger must be byte-identical to the capture's, and the `LEDGER_PREFIX` override is
  removed. New read-only `prod-stage.sh ledger <R> base|candidate` gives the release's pre- and post-migration proofs.
  `release.mjs rollback` now compares names: the same number under another name (`name-mismatch`), or a database behind the
  target (`schema-behind`), is refused whatever the acknowledgement.

  Launch plan review PASS-WITH-MED (F-001..F-006 applied, `documentation/plans/PLAN-issue351-m119-compat-REVIEW.md`).

  Linux Node 22.23.2 (streamanator):
  - `tests/gap029-ops.test.ts` 104/0/0, `tests/gap029-assembly.test.ts` 35/0/0, `tests/deploy-release.test.ts` 84/0/0;
  - `npm run typecheck` 0; `npm run lint:gate` 0 (ratchet 338/43 unchanged).

  Isolated lifecycle on the 22 Dec verified production dump (ports 55520-55523, workspace deleted afterwards): steps 1-10 plus
  a digest-only rename, all as expected ([record](docs/v2/evidence/issue351-m119-compat-20261222/README.md)).

  CAND5 `24a21815` is refused by the corrected release tool. SREV4 `0da4fe66`, manifest `64592b33…`, T `09e12366` and the
  packet pins are invalidated. The successor candidate is this work's merge revision on `main`
  ([draft](docs/v2/evidence/issue351-m119-compat-20261222/SUCCESSOR-RELEASE-DRAFT.md)).

  Owner decisions:
  - D-R1b execution: CAND-M;
  - D-R2: endpoint, unchanged;
  - D-R3: date;
  - new D-R4: release-base pin advance after the release;
  - new D-R5: no GAP-029 stage while the serving release's head differs from the live ledger head.

  **Next:** merge (main session), then the CAND-M re-pin session (draft §3/§4), then D-R2.
```

## 2. `IssuesIndex.md`: replace the leading "**21 Dec:**" sentence of the ISSUE-351 table row (line 176) with

```markdown
**22 Dec:** migration-119 correction implemented (branch `claude/issue-351-m119-compat`, `<commit>`). The profile now pins a
ledger contract: candidate 119 + names digest, release base 118 + exact pending set. It is enforced by the test, the wrapper
(prep/every phase), `release.mjs build/adopt`, preflight, capture and restore (exact, no prefix). New `prod-stage.sh ledger R
base|candidate`. Rollback refuses name-mismatch/behind. Lifecycle 1-10 PASS on the 22 Dec dump. CAND5 `24a21815` is refused by
the corrected tool, and SREV4/manifest/T pins are invalid. **Next:** merge; CAND-M re-pin
([draft](docs/v2/evidence/issue351-m119-compat-20261222/SUCCESSOR-RELEASE-DRAFT.md)); owner D-R1b execution, D-R2, D-R3,
D-R4, D-R5.
```

and replace the `### AFLDB-ISSUE-351` section's "**21 Dec (current):**" bullet with:

```markdown
- **22 Dec (current):** migration-119 correction implemented and lifecycle-rehearsed. ISSUE-351 stays open for the re-pin,
  D-R2 and the release ([record](docs/v2/evidence/issue351-m119-compat-20261222/README.md)).
- **21 Dec:** release-readiness defect, migration 119 vs the GAP-029 profile pinned at 118 ([record](docs/v2/evidence/issue350-early-opening-20261221/ISSUE-351-M119-LEDGER-MISMATCH.md)).
```

Also update the "Release candidate" bullet at line 8: "CAND5 `24a21815` is pinned" becomes "CAND5 `24a21815` is invalidated
(22 Dec, ISSUE-351 m119: refused by the corrected release tool); the successor candidate is the ISSUE-351 merge revision".

## 3. `CHANGELOG.md` `## [Unreleased]`

```markdown
- **Release tooling (AFLDB-ISSUE-351, migration 119):** the GAP-029 production profile now pins the exact migration ledger
  its revision ships (rows, last name, names digest) and production's release base with the exact pending set.
  `release.mjs build`/`adopt` refuse a production revision whose profile and migrations disagree. The GAP-029 wrapper
  refuses at prep/every phase and compares the live ledger exactly, names included, at preflight, capture and restore.
  The restore prefix override is removed. New read-only `prod-stage.sh ledger <R> base|candidate`. `release.mjs rollback`
  refuses a ledger head whose name differs at the same number, or one behind the target, whatever the acknowledgement.
```
