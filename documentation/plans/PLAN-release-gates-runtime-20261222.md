<!-- DOC | Execution plan for restoring seven skipped release gates and ISSUE-414 runtime improvements -->
<!-- DOC DISCIPLINE | Soft ceiling: 500 lines. One topic per file; structure under ## headings.
     The DOC line above feeds `phaneslight doc-index`, keep it accurate; it is this file's line in _index.md.
     If this file exceeds the ceiling: split it into a same-named folder of focused topic files;
     carry both header lines into every part; update every inbound reference in the same change set;
     finish by running `phaneslight doc-index`.
     Consumers: NEVER bulk-read documentation folders, read _index.md first, load only what you need.
     Audit: `phaneslight doc-check`. -->
# Stream "gates", 22 Dec 2026: release-gate restoration (ISSUE-108 follow-up) and ISSUE-414 runtime

Branch `claude/release-gates-runtime-20261222` from origin/main `57cbbc35`, worktree `D:\dev\afldb-gates-20261222`.
Linux authority: streamanator, Node 22.23.2, workspace `/mnt/ssd/afldb-c1222-gates-20261222T0135Z`, port 55530,
fresh seeded + bridged base `afldb_v2_c1222gbase_test` (template `afldb_v2_rb_c1222g_test`). No push, no PR, no ledger
edits (proposal file only), no DEV/prod, no shared `afldb_test`.

## Part A: the seven `it.skip` cases in `tests/integration/release-gates.test.ts`

Tracking: ISSUE-108 is RESOLVED and its record says follow-up "must not reopen" it, so the work is proposed as a
dedicated successor issue (next free ID at recording time) in `LEDGER-PROPOSAL.md`.

Pattern: the file's own ISSUE-363 pattern. Each restored gate is a pure `...Violations(q)` function returning strings
(empty = holds), asserted on the real table, plus rolled-back fixtures (`inRolledBackTransaction`) proving it FAILS on the
corruption it exists to prevent and PASSES on a correct non-empty shape. No literal taken from observed output.

| # | Test | New expectation and its independent source |
|---|---|---|
| 1 | resolves identity once per person | people = Stage A manifest `distinct_player_url_count` (5,057, tracked); the SET of linked DraftGuru `player_url`s equals (bridge v3 `bridges[]` ∪ ledger `linked`) \ ledger `confirmed_unlinked`, read from the tracked `data/reference/draftguru-person-bridge-20260918-v3.json` and `draftguru-link-decisions.json` (3,562 + 2 = 3,564 by derivation). Set equality, not a count. |
| 2 | separates non-players from backlog | partition: linked + never-played + backlog = people; never-played + backlog = people − derived linked (1,493); `is_matching_backlog` ⇔ (unlinked ∧ reported_games > 0) in both directions (the completeness half is new; `:774` covers only one direction). No backlog literal: 100 was a legacy matcher's failure count, not a requirement. |
| 3 | records the backlog as open data issues | open `unlinked_player_with_games` count = backlog count (the original pairing, no literal). Holds today only because backlog = 0; **no writer exists** (ISSUE-090 §27.5), so an explicit `it.todo('[tracked gap: …]')` records the unmet writer requirement and is reported by the runner. Owner decision prepared. |
| 4 | retains the existing date wherever a source disagrees | for every open `dob_conflict` issue, the stored `players.dob` differs from every disputing assertion in `details.disputed_by.{club_list,register}[].asserted` and the issue names at least one assertion (writers: `enrich_birth_dates*.py` `_build_v2_payload`, migration 072). |
| 5 | opens a data issue for every disputed date | `players.dob_disputed` ⇔ an open `dob_conflict`/`dob_internal_conflict` issue for the player (the writers' D5 recompute; migration 072 check 11). |
| 6 | as-at date of a season in progress (2026-pinned) | real-table contract over EVERY season with loaded matches: `data_through_date` = max(match_date) (independent SQL oracle), `last_loaded_round` not null, `completed_at` = as-at iff `complete`, NULL iff `in_progress` (both writers: `rebuild_derived.py` season_metadata, `recomputeSeasonMetadata`). The provisional contract itself stays on the armed 2065 fixture (owner 363-G). Separate commit; owner ratification prepared. |
| 7 | raw ladder untouched in staging (2026-pinned) | `staging.team_seasons` holds no rows: its only writer is the retired legacy importer (ISSUE-095), the ladder of record is derived from canonical matches (static proof `admin-match-mutations.test.ts:168`), the raw ladder witness is hash-pinned outside the database, and "last place is a standing, not an honour" is armed on 2065. Separate commit; owner ratification prepared. |

Negative controls (all rolled back, in the test file): unlink a bridged person; link a withheld person; give an
unlinked person reported games without the flag; add a backlog person without an issue / a stray open issue; flag a
player disputed without an issue / an issue without the flag; an open conflict whose assertion equals the stored date;
corrupt a season's as-at date / completed_at / round; insert a staging ladder row. Plus a positive control per gate.
Also run once on a disposable copy with a COMMITTED corruption (link, backlog, dob, season status, staging row) to show
the armed real-table assertion fails there and passes on the clean base.

Docs: `docs/testing.md` §6 totals and §9 skip table / prose; `draft-lock.ts` comment (stale 3,459/1,498).

## Part B: ISSUE-414 supported-runtime improvements (Candidate A retained; Candidate B not attempted)

1. `npm run test:preflight`: a non-22 major becomes FAIL (BLOCKED) by default; `--allow-unsupported-node` (test mode
   only) downgrades it to a labelled WARN for non-authoritative quick feedback (Windows Node 26). Implementation and
   merge modes are unchanged, so the workstation's Node 26 workflows (`gap029-stage.ts`, lifecycle preflight) are not
   refused.
2. Rehearsal launcher (`tools/v2/rehearsal-package.mjs`): refuse an unqualified Node FIRST, before
   `verifyRehearsalPackage` hashes the inventory, in `launchRehearsal` (API; `nodeVersion` test seam) and in the CLI
   entry (prints the runtime refusal, exit 2). Own frozen list (module stays independent of the guard, which needs
   `registerHooks` at link time); a test pins it equal to the guard's `QUALIFIED_NODE_MAJORS` and `EXPECTED_NODE_MAJOR`.
   Guard unchanged: `QUALIFIED_NODE_MAJORS = [22]`.
3. Declarations: `package.json` `engines.node` `22.x` (advisory; npm only warns, no `engine-strict`) and `.nvmrc`
   `22.23.2`, if `npm ci` on Linux Node 22 accepts the unchanged lockfile (verified; otherwise drop `engines` and record
   why). A consistency test pins engines, `.nvmrc`, `EXPECTED_NODE_MAJOR`, guard and launcher lists, `deploy/afldb.service`
   and the settle wrappers' default Node to one major/version.
4. Regression: pure tests (supported 22.x accepted; 26/24/20/garbage refused; refusal before any io/spawn); real
   interpreter: Linux Node 22 run of the focused files, and a workspace-local Node 26 (and 24) tarball (SHASUMS-verified,
   under the workspace) running the preflight and the launcher CLI (refused, exit codes and messages recorded) and the
   `db-test-rebuild` file (declared skips + inverse refusal tests).

## Validation (Linux Node 22 unless stated)

release-gates on a copy of the seeded base (shared mode, single file) and per-file; committed-corruption copies;
`tests/db-test-rebuild.test.ts`; `tests/workflow-preflight.test.ts`; Node 26/24 refusal runs; `npm run typecheck`;
`npm run lint:gate`. Cleanup: stop the cluster, prove the port free, delete the workspace after copying evidence to
`docs/v2/evidence/release-gates-runtime-20261222/`.

## Plan review at launch (afldb-reviewer, PASS-WITH-FINDINGS, 0 CRIT/HIGH, 8 MED; return persisted under `.phaneslight/returns/gates-20261222/`)

Dispositions (MED handled by the orchestrator, as §15 requires):

- F-001: #4/#5 get a real-table evidence oracle (players whose stored date differs from an evidence date must carry a
  DOB issue, open or resolved), measured on the base first; if non-zero it becomes a tracked gap plus owner decision. #4
  also asserts `players.dob = existing_at_detection` where the payload records it.
- F-002: #5 reports flag ⇒ issue and issue ⇒ flag separately; the latter is marked BASELINE-PINNED.
- F-003: #7 is NOT armed as emptiness. It stays an explicit title-tagged declared gap pending an owner "retire or
  relocate" decision, which names the test that verifies the hash-pinned ladder witness, or records that none exists.
- F-004: #1/#2 are labelled BASELINE-PINNED (bridged seeded base); a mismatch names its cause (unbridged, or a child
  withholding parent mappings). The controls stay inside `gate: draft links`. Validation adds a shared-mode
  `draftguru-import` then `release-gates` run.
- F-005: #3's unmet writer is a title-tagged skip `[tracked gap: …]` (the repository convention; counted and
  reconciled in §9), not `it.todo`. The armed count-equality test is titled so it does not claim a writer exists.
- F-006: #6 scope is explicit (seasons with loaded matches); the describe is retitled. Validation adds a shared-mode run
  in which the committed-match-fixture files precede release-gates.
- F-007: the early refusal goes in the launcher CLI entry only, through a pure exported helper called with no argument.
  `launchRehearsal`'s API is unchanged, so no existing in-process test changes behaviour on any Node. The `.d.mts` is
  updated.
- F-008: `engines` is kept only if `npm install --package-lock-only` on a scratch copy leaves `package-lock.json`
  byte-identical; otherwise it is dropped or the one-line lock change is landed deliberately (decided on evidence).
- F-009 (LOW): the flag is refused outside test mode; `--mode rebuild` also reports the Node major, as FAIL.
- F-010 (LOW): records go into `LEDGER-PROPOSAL.md` (CHANGELOG, ISSUE-414 line), the file header, §6 totals.

## Commits

1. ISSUE-108 follow-up: gates #1–#5 + negative controls + tracked gap + docs.
2. ISSUE-108 follow-up: gates #6–#7 (owner-ratification commit, droppable).
3. ISSUE-414: preflight refusal, launcher early refusal, declarations, tests, docs.
4. Evidence + `LEDGER-PROPOSAL.md` + owner decisions.

## Outcome (22 Dec 2026)

Commits, in branch order: `b0a75ff6` (ISSUE-414), `658daecf` (ISSUE-414 typecheck fix), `09cbdf49` (gates #1-#5),
`af6c0c46` (gates #6-#7, droppable), then the evidence commit. Evidence, per-test dispositions and every run with its
exit code: `docs/v2/evidence/release-gates-runtime-20261222/README.md`; owner decisions OD-G1..G5 and the ledger
proposal sit beside it.

Deviations from the plan above, each deliberate:
- #3 and #5 tracked gaps are title-tagged `it.skip` (F-005), not `it.todo` as the table says; #7 is a declared gap, not
  armed emptiness (F-003).
- F-009: `--mode rebuild` reports the Node major as a WARN, not a FAIL. The shared-database rebuild can be driven from
  the operator workstation (Node 26), and refusing it there would break a supported workflow; the rebuild's own
  interpreter checks are unchanged.
- F-008: `engines` changes the lockfile by npm's own 3-line root mirror. Landed deliberately (no dependency entry
  changes); `npm install --package-lock-only` is byte-stable on the committed result.
- `.nvmrc`: not added (no consumer: the hosts invoke absolute nvm paths and the workstation has no nvm).
