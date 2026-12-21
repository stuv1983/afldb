# AFLDB-ISSUE-412 round 2: reviewer focused independent review of the final code diff

Reviewer: `afldb-reviewer`, 22 Dec 2026, owner section 8. Read-only: no shell, Git, SQL, SSH or test command was run,
so nothing here was executed by the reviewer; measured results quoted below are the run's own evidence. Worktree
`D:\dev\afldb-issue-412b`, branch `claude/issue-412-r2`. Without Git, "what changed" was established by reading each
scoped file in full or at its changed ranges, and by comparing the two Brownlow integration suites with the older copies
in `D:\dev\afldb-issue-388`. No quarantined or withheld path was opened, listed or hashed.

**Verdict: PASS-WITH-MED. No CRIT, no HIGH.** Three MED (one code, two records/docs), each a small bounded change that
must land before merge. No safety guard, allowlist, `_test` requirement or destructive-operation safeguard was found
weakened. No assertion was found weakened. The rulings R2-001..R2-013 that concern code are met, with one accepted
deviation (F2-007).

## 1. Findings

### F2-001 MED. The legacy-archive test still reaches into an unrelated project by default
- `tests/external-grids-import.test.ts:744-745`:
  `process.env.AFLDB_LEGACY_SQLITE ?? 'D:/dev/sports_data_lab/data/afl/afl.db'`, then `existsSync(legacyPath)`.
- Failure scenario: any DB-free run on the owner's workstation (the S3 Windows rerun, the S11 comparison, a future
  routine run) stats that path, and where the file exists runs the importer over the 537 MB database of another
  project (`:752`). The owner's section 4 says "Do not access unrelated projects or external databases". The title
  already says `[requires AFLDB_LEGACY_SQLITE ...]`, so the title and the behaviour disagree. Same class as R2-001.
- Fix (three lines, no assertion change): drop the default. `const legacyPath = process.env.AFLDB_LEGACY_SQLITE ?? '';`
  `const available = legacyPath !== '' && existsSync(legacyPath);`. Reword the `console.warn` at `:772-775` so it no
  longer prints a default path. The reconstruction block (`:617-737`) is unaffected and keeps the coverage.
- Acceptance: `npx vitest run tests/external-grids-import.test.ts` on Windows with the variable unset: the archive
  case is a title-named skip, and nothing in the file names a path outside the repository. Count it as 1 declared
  skip (optional external input), as now.

### F2-002 MED. `docs/testing.md` still carries instructions that contradict the owner decision and this diff
Records are not final, but these lines are safety-relevant and must not merge as they stand:
- `:297-300` says the two Brownlow suites "need clones of the retained 2025 Brownlow template". That is the refused
  material. It contradicts `:80-87` and `:226-243` of the same file, and breaks the closure condition of the launch
  review section 4 (no document points at the templates).
- `:288-295` gives the PR #90 totals (3,772 / 4 / 90; `gridley-corpus` 1,212/1,213; "G-c fails everywhere"; the OD-5
  case as a failure). All four statements are false at this head.
- `:256-257` says "Run against a copy with a non-`rb` name", while the OD-5 step at `:193` deliberately runs on an
  `afldb_v2_rb_*od5_test` copy. State the one exception, and that the template itself is still never a target.
- `:98-103` tells the reader to `cp -a` from `.../cand/data/sources/` trees. Add one sentence: copy the named
  directories only, never a whole `data/sources` tree, and nothing under `afl_api/fixtures` (R2-001 c). The
  close-20261108 pointer at `:105` for DraftGuru `person-html` is permitted by R2-001 and may stay.
- Acceptance: a targeted search of `docs/testing.md` for `retained 2025 Brownlow template` returns only the
  "never" sentences; section 6 totals equal the S11 summaries in `final-r2/`.

### F2-003 MED. The R2-010 merge precondition is not recorded anywhere
- R2-010 required, before any change to `tools/v2/rehearsal-resolution-guard.mjs` merges, a confirmation from the
  ISSUE-350 record that its retained runner workspaces are pinned checkouts a merge to `main` cannot reach. The guard
  now refuses every non-22 Node (`rehearsal-resolution-guard.mjs:18-25`, `:90`). No file under
  `issues/open/AFLDB-ISSUE-412*` or the evidence folder records that check.
- Failure scenario: an ISSUE-350 runner that preloads the guard from a checkout tracking `main`, on the workstation's
  Node 26, stops at preload after the merge.
- What the reviewer verified in this tree: the guard is installed only through `resolutionLaunch`
  (`tools/v2/rehearsal-package.mjs:519`, callers `:603` and `tools/db/rebuild-test.ts:1765`); retained packages carry
  their own bound copy. So the exposure is believed nil, but the ISSUE-350 record was not read by the reviewer.
- Fix: one read of the ISSUE-350 record by the orchestrator (no contact with its workspaces) and one sentence in the
  ISSUE-412 record. If the record does not support it, stop and ask the owner before merging the guard change.

### LOW and INFO (no work required)
- **F2-004 LOW.** The dedicated-name gates turn a mis-named dedicated run into exit 0 with nothing executed
  (`tests/integration/v2-brownlow-production-correction.test.ts:52,112`, `...eligibility-2025-rehearsal.test.ts:46,126`,
  `settle-afl-api.test.ts:5419-5428,5611`). `run-dedicated-suite.sh:116-118` reports only the vitest exit code.
  `docs/testing.md:193,241` gives the expected counts, so a dedicated step is accepted on its counts, never on rc.
  The final totals must be reconciled that way.
- **F2-005 LOW.** `run-issue265-phase-b.sh:217-218`: TERM and HUP are acted on only after the foreground child
  returns, so a TERM during vitest can leave the private cluster up for up to 45 minutes. `run-dedicated-suite.sh`
  traps no HUP. A SIGKILL leaves a named copy; the script prints the literal drop command only on `--keep`.
- **F2-006 LOW.** `test-preflight-core.ts:296-297`: "present" needs exactly 64 labelled matches. If a future seed
  labels a match natively, tier P reads as partial and preflight blocks. Fail-closed, and pinned by the unit test.
- **F2-007 INFO (accepted deviation from R2-008 item 7).** The Phase B runner loads the committed `sources` reference
  group with the repo's loader as `afldb_import` (`run-issue265-phase-b.sh:311-330`) instead of reporting the missing
  `afltables` row as a remaining requirement. It is committed reference data, one group, the loader and role of the
  isolated populated lifecycle, and it is disclosed in the header and `docs/testing.md:218-220`. Accepted. The record
  should say "unseeded, migrated, plus the committed `sources` reference group".
- **F2-008 INFO (owner disclosure).** Cases S2 and S8 run from a pre-state made by clearing the derived
  `match_id` on authentic rows (`tools/dev/prepare-brownlow-clean-clone.ts:78-79`). No row is invented and every pin
  the suite asserts is a property of the authentic vote values, so R2-004 is met. The original template held that
  NULL state as archive fact; here it is manufactured, and the backfill then re-derives what migration 094 derived.
  The mechanism coverage is real; the parity value of "9,522 repairs" is "every authentic 2025 row is classifiable".
  Tell the owner in the final report. The reset covers 1984-2025 (320,861 rows) although the suite needs only 2024
  and 2025; harmless on a disposable clone.
- **F2-009 INFO.** `prepare-brownlow-clean-clone.ts` has no DB-free test of its refusals. Its chain is sound on
  reading: launcher flag (`:96`), exact DSN name (`:100`), loopback and isolated port (`:101`, NaN port refused by
  `packages/domain/src/isolated-test-target.ts:73`), cluster and marker (`:105-110`), live name (`:51`).
- **F2-010 INFO.** On a `psql` syntax error, `logs/provision.log` could quote a `CREATE ROLE ... PASSWORD` line
  (`run-issue265-phase-b.sh:270-274`). The file is 0600, the cluster is private and removed, the passwords are
  per-run. `GRIDLEY-GC-S7.md:25` says "1,213 + the 8 imported DB-free tests": check that wording when the records
  are written, since N7's file imports the helper, not the compat suite.

## 2. What was checked and found sound

**Priority 1, safeguards.**
- No change to `assertRebuildTargetName`, the per-file prefix policy or `packages/testing` is needed by this diff:
  OD-5 takes the R2-007 fallback. The OD-5 gate calls the allowlist itself and rethrows anything that is not
  `RebuildRefused` (`settle-afl-api.test.ts:5419-5427`), so the predicate is not re-implemented.
- `run-dedicated-suite.sh`: names limited to `afldb_v2_*_test`, protected names and `prod` refused (`:52-65`); base
  must be marked, copy must not exist (`:90-91`); the copy is dropped only if this run created it, through
  `isolated-pg drop-db`, which refuses an unmarked database (`:93-108`); vitest options refused (`:73-76`); per-file
  variables unset (`:79-80`); no DSN handled. `isolated-pg run` deletes every `*DATABASE_URL*` and `PG*` variable
  before setting its own (`tools/v2/isolated-pg.ts:437`).
- `run-issue265-phase-b.sh` against R2-008: (1) DSNs built from its own port and 0600 password files, exported only
  in subshells, environment scrubbed, `.env*` in the checkout refused (`:127-129`, `:146-148`, `:296-297`);
  (2) 5432, 55432, privileged ports, any listener, an existing workspace and data directory refused (`:102-117`,
  `:140`, `:227`, `:255`); (3) the three-session proof of data directory, port, cluster name, run tag, database
  comment and one postmaster runs before `ARMED_AT` is set, with the temporary grant revoked and re-checked
  (`:333-389`, `:392`); (5) migrate and privileges only, never the rebuild; (6) stop, pid-file ownership check,
  port-free check, removal by literal path behind a marker and a stopped-cluster check (`:169-204`, `:447-449`);
  (8) per-file mode cannot be inherited. No `set -x`, no process listing, no secret in argv (the two `-e` scripts
  carry no secret). Exactly 11 passed and clean evidence are required (`:421-437`).
- The deadlock test changed in its header only, as far as reading shows (`:26-28`).

**Priority 2, weakened assertions and vacuous passes.**
- Brownlow integration suites against the `afldb-issue-388` copies: `expect(` count 45 to 46 and 23 to 23; the blocked
  bodies are unchanged; additions are hardening (pre-state refusal `:105-106`; ids resolved with an exactly-one
  assertion; `rawVotes` no longer NULL on empty staging; 32-hex baseline). On the dedicated name every guard still
  throws.
- Gates read on Linux Node 22: `qualified` is true (`tests/db-test-rebuild.test.ts:514`), so the 16 guard cases run
  with unchanged titles and only T2 is skipped; `b0Authorised`, `OWNER_INPUT` and `DEDICATED_ACTIVE` are false only
  for the declared reasons. No gate is constant by mistake. The eight Python cases are not gated.
- Node guard matches the fix plan `03-...node26-guard.md`: distinct message, first statement of
  `installResolutionGuard`, no environment selector, T1a/T1b/T2/T3 present (`tests/db-test-rebuild.test.ts:573-595`).

**Priority 3, N7 (R2-006).** Item 1 key includes blocking criterion and Gridley player; a disagreement without
player evidence matches nothing (`tests/gridley-accepted-residual.ts:35-45`). Item 2 counts asserted in the helper
and in N7 (`:95-97`, `gridley-corpus.test.ts:846-848`), multiset compare. Item 3 diagnostic mode keeps the old
empty-list assertion and never reaches equality (`:833-838`). Item 4 read-only, sha256 pinned over the LF form
(`:75-79`). Item 5 the 4 s assertion and the policy test are in place (`:851`, `:854-858`). Item 6 is a records
matter: N7 fails on tier S by design, so the routine seeded pass carries three explained `gridley-corpus` failures
unless that file runs only in its dedicated step; S11 must say which. An empty finding list now fails N7.

**Priority 4, withheld material.** The only defaults that named the 014218 snapshot are gone: B0 runs only with
`AFLDB_B0_RETAINED_ROOT` (`tests/v2-brownlow-production-correction.test.ts:124-131`); integration cases 3, 5, 7 and
T1, T3 only with `AFLDB_BROWNLOW_REHEARSAL_SOURCE_ROOT`; preflight does an existence-only check and warns on presence
(`tools/dev/test-preflight-core.ts:152-164`, `tools/dev/preflight.ts:262`). A search of `tests/`, `tools/`,
`packages/` and `src/` found no other reader.

**D1 / D1-N.** Linux titles are unchanged; the Node-22 declaration is keyed on the runtime major, not a probe.

## 3. Not verified

Nothing was run. Not checked: the unscoped files (`tests/setup.ts` redirect order, `tests/integration/guard.ts`,
`tools/v2/rebuild-tier-p.ts`), the full text of `preflight.ts` and `preflight-core.ts` beyond the changed call sites,
Node 26 loader internals, the ISSUE-350 record, and whether any staging source tree holds a 014218 copy.
