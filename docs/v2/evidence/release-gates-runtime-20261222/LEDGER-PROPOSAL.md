# Ledger proposal: release-gate restoration and ISSUE-414, 22 Dec 2026

Proposed text only. This stream was forbidden to edit `issues.md`, `IssuesIndex.md` and `CHANGELOG.md`; the main
session applies (or amends) it. `NNN` = the next free issue ID at recording time (416 unless another stream takes it
first; other streams of this cycle may open issues too).

## 1. Tracking decision: a dedicated successor issue, not ISSUE-108

ISSUE-108 is RESOLVED, and its own record says a follow-up must not reopen it. Its subject was the shared mutable
`afldb_test` (serial gate, advisory locks); the seven skips were a side effect it recorded, not its defect. The
restoration changes release-gate criteria and exposes two product gaps (no `unlinked_player_with_games` writer; the
canonical birth-date stage files no issue), which need their own lifecycle. So: a new issue, opened and resolved in the
same change, with the two gaps kept open as follow-ups (OD-G1, OD-G2) and two owner decisions on the season pins (OD-G3,
OD-G4). A one-line cross-reference is added to ISSUE-108's record; its status is not touched.

## 2. `issues.md`: new entry (insert after AFLDB-ISSUE-415)

```markdown
## AFLDB-ISSUE-NNN — Seven release gates skipped on legacy pins (ISSUE-108 successor)

**Resolved · Medium · Testing / release gates · opened and resolved 22 December 2026 (stream "gates", branch
`claude/release-gates-runtime-20261222`; evidence `docs/v2/evidence/release-gates-runtime-20261222/`).**
- **Problem:** seven `tests/integration/release-gates.test.ts` cases were unconditional `it.skip` (recorded by the
  ISSUE-108 addendum of 22 Dec 2026), pinned to legacy figures no canonical base reaches: 3,459 DraftGuru links,
  1,498 never played / 100 backlog, 100 open `unlinked_player_with_games`, 2 disputed dates / 2 open `dob_conflict`,
  2026 in progress through 2026-08-09, one 2026 spoon in `staging.team_seasons`. No environment ran them.
- **Root cause:** the pins were measured on the legacy pipeline (the tombstoned `import_draft.py` matcher and DOB
  passes, the ISSUE-099 current-season import, `import_legacy_afl.py`). The canonical rebuild links through the Stage B3
  bridge, writes no backlog issues, files no DOB issue for a source disagreement, completes 2026 and never writes
  `staging.team_seasons`.
- **Fix:** each protection restored as an invariant with an expectation derived from tracked inputs or the writers'
  own rules (never from observed output), with rolled-back negative and positive controls:
  - draft identity = exactly the linked SET of the bridge v3 parent plus the decision ledger (3,564) and the Stage A
    manifest's 5,057 people (BASELINE-PINNED to a bridged base);
  - backlog = the importer's rule in both directions, and never played + backlog = the 1,493 the reviewed inputs
    leave unlinked;
  - open `unlinked_player_with_games` = backlog people (count), plus a `[tracked gap]` skip keeping the original
    requirement (no writer; ISSUE-090 §27.5);
  - birth dates: the existing date is retained wherever evidence disagrees (evidence oracle) and every open
    `dob_conflict` still holds its `existing_at_detection` date; `dob_disputed` ⇔ open birth-date issue both ways
    (issue ⇒ flag BASELINE-PINNED); the original "an issue for every disagreement" is a `[tracked gap]` skip (two
    players on the seeded base);
  - seasons (separate, droppable commit): every season with matches states its as-at date, latest round and
    completion consistently; the staging-ladder pin is a `[declared gap]` skip awaiting retire-or-relocate.
- **Validation (streamanator, Node 22.23.2, fresh seeded + bridged base `afldb_v2_c1222gbase_test`):** release-gates
  79 passed / 0 failed / 3 skipped (shared mode, fresh copy); 8 committed corruptions on disposable copies each fail the
  intended gate and the clean copy passes 79/0/3; the three declared gaps, run un-skipped, fail with the expected
  messages; committed-fixture suites run first in shared mode, then release-gates: see the evidence README.
- **Follow-up (open, owner):** OD-G1 (`unlinked_player_with_games` writer), OD-G2 (birth-date stage files no issue;
  players 6356 and 11113), OD-G3 (ratify the season as-at gate), OD-G4 (retire or relocate the staging-ladder pin);
  `docs/v2/evidence/release-gates-runtime-20261222/OWNER-DECISIONS.md`.
```

If OD-G1 or OD-G2 is answered A, open each writer as its own issue (product work), or keep this issue open until both
are answered; the stream recommends separate issues so this one can stay resolved.

## 3. `issues.md`: AFLDB-ISSUE-108 (append one line to its record, status unchanged)

```markdown
- **2026-12-22 successor:** the seven release-gates skips are restored as derived invariants under AFLDB-ISSUE-NNN
  (this issue stays resolved).
```

## 4. `issues.md`: AFLDB-ISSUE-414 (update; stays OPEN)

Replace the line "There is no `engines` field or `.nvmrc`." (currently `issues.md:57578`) with:

```markdown
- **Supported runtime:** Node 22 (`deploy/afldb.service` v22.23.2; `EXPECTED_NODE_MAJOR`; ISSUE-320). `package.json`
  `engines.node` is `22.x` (advisory; npm mirrors it into the lockfile root entry); there is deliberately no `.nvmrc`
  (it would have no consumer: the service unit and settle wrappers invoke absolute nvm paths and the workstation has no
  nvm, and each extra declaration is one more for the consistency test to keep in step).
```

and append:

```markdown
- **2026-12-22 supported-runtime improvements (stream "gates", branch `claude/release-gates-runtime-20261222`, commits
  `b0a75ff6` and `658daecf`; Candidate B NOT attempted, so the issue stays open):**
  - `npm run test:preflight` refuses a Node major other than 22 as a blocker (FAIL, BLOCKED, exit 1) before any
    database or Python probe; `--allow-unsupported-node` (test mode only, refused elsewhere) makes it a labelled
    non-authoritative WARN for quick feedback. `--mode rebuild` reports the major as a WARN (the shared-database rebuild
    may be driven from the workstation). Implementation, merge, read-only, promotion and deploy preflights are
    unchanged, so the workstation's Node 26 use for `gap029-stage.ts` is not refused.
  - The rehearsal launcher CLI (`tools/v2/rehearsal-package.mjs`) refuses an unqualified Node ("Rehearsal runtime
    refused: Node X is not a qualified major (22)", exit 2) before it reads the launch specification or hashes a
    package byte, through a pure helper with its own frozen `LAUNCHER_QUALIFIED_NODE_MAJORS = [22]` (the guard module
    cannot link without `registerHooks`); `launchRehearsal`'s API is unchanged. The guard's `QUALIFIED_NODE_MAJORS =
    [22]` is unchanged.
  - `package.json` `engines.node = "22.x"` plus npm's 3-line mirror in the lockfile root; no dependency entry changed;
    `npm install --package-lock-only` is stable on it.
  - Regression coverage: preflight refusal and opt-in, flag scope, a real-interpreter preflight check for the running
    major, launcher list equality and refusal, a real-interpreter launcher check for the running major, and one
    consistency test pinning engines, the lockfile mirror, `EXPECTED_NODE_MAJOR`, both qualified lists,
    `deploy/afldb.service`, the three settle wrappers and `docs/testing.md` to one runtime.
  - Qualification (streamanator, workspace-local Node tarballs, sha256-checked against nodejs.org SHASUMS256): see
    `docs/v2/evidence/release-gates-runtime-20261222/README.md` section 3.
  - **Remains for Candidate B (unchanged):** requalify the guard for a target major (hook the CJS translator path or a
    loader-level resolve check that sees `.node` addon resolutions), add the major to BOTH qualified lists with its own
    boundary tests, change `engines`, the service unit, the settle wrappers and `docs/testing.md` together (the
    consistency test enforces this), and re-run the guard-spawning `db-test-rebuild` cases on that major.
  - The conclusion that the guard did not affect the ISSUE-350 opening is unchanged.
```

## 5. `IssuesIndex.md`

- ISSUE-414 row: current state "Node 22 only; unsupported majors now refused before work starts (test preflight,
  launcher CLI); engines 22.x"; next action unchanged ("Candidate B before any move off Node 22").
- The successor issue is opened and resolved in one change, so it gets no row. If the owner prefers to keep it open
  for OD-G1..G4, add: "AFLDB-ISSUE-NNN | Medium | Testing / release gates | 7 legacy skips restored; 3 declared gaps
  await OD-G1, OD-G2, OD-G4; OD-G3 ratify | `tests/integration/release-gates.test.ts` | owner decisions".

## 6. `CHANGELOG.md` (Unreleased)

```markdown
- Release gates: the seven release-gates cases skipped on legacy pins (AFLDB-ISSUE-108 addendum) are restored as
  invariants derived from tracked inputs (DraftGuru bridge and ledger, Stage A manifest) and the writers' rules (draft
  backlog, birth-date retention and disputes, season as-at state), each with rolled-back negative and positive
  controls. Two unmet requirements (no `unlinked_player_with_games` writer; the birth-date stage files no issue for a
  disagreement) and the staging-ladder pin are title-tagged declared gaps awaiting owner decisions (AFLDB-ISSUE-NNN).
- Tooling: an unsupported Node major (anything but 22) is refused before work starts by `npm run test:preflight`
  (override `--allow-unsupported-node`, non-authoritative) and by the rehearsal launcher; `package.json` declares
  `engines.node` `22.x` (AFLDB-ISSUE-414).
```
