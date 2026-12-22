<!-- DOC | Launch plan review of the ISSUE-351 migration 119 ledger compatibility plan -->
<!-- DOC DISCIPLINE | Soft ceiling: 500 lines. One topic per file; structure under ## headings.
     The DOC line above feeds `phaneslight doc-index`, keep it accurate; it is this file's line in _index.md.
     If this file exceeds the ceiling: split it into a same-named folder of focused topic files;
     carry both header lines into every part; update every inbound reference in the same change set;
     finish by running `phaneslight doc-index`.
     Consumers: NEVER bulk-read documentation folders, read _index.md first, load only what you need.
     Audit: `phaneslight doc-check`. -->

# REVIEW: PLAN-issue351-m119-compat (launch plan review, one pass, 22 Dec 2026)

Reviewer: `afldb-reviewer`. Artefact: `documentation/plans/PLAN-issue351-m119-compat.md`. Checked against the worktree
`D:\dev\afldb-issue-351` on disk, not against the plan's description. No command was run (CLAUDE.md §9); this file was
written with the Write tool because `new-file` could not be executed, so `documentation/plans/_index.md` is NOT
regenerated (orchestrator: `doc-index` when authorised). Nothing else was written. No code was touched.

## Verdict

**PASS-WITH-MED. No CRIT, no HIGH.** The contract (exact rows + last + ordered-names digest, reviewed pin, base/pending
split, no tolerance, no override, no runtime derivation) satisfies every owner requirement and weakens no existing
check. The plan may execute once the six MED findings are folded into it; none needs an owner decision. Each MED has a
concrete failure scenario and a stated resolution below.

## Findings

| ID | Grade | Where | Summary |
|---|---|---|---|
| F-001 | MED | `prod-stage.sh:29-30`, `capture-prod-stage.sh:28-29`, `restore-assemble-host.sh:24-25`, `gap029-ops-lib.ts:162-181`, `tests/gap029-ops.test.ts:58` | The new key names `EXPECT_LEDGER_SHA256` / `RELEASE_BASE_LEDGER_SHA256` contain digits; the profile grammar is `[A-Z_]+` in four enforcers and is pinned by a test. The contract cannot be implemented as named; the plan also never states the allowlist / `PROFILE_KEYS` updates |
| F-002 | MED | plan §6; `sim/sim-setup.sh:12,26,50-52,56`, `sim/sim-env.mjs:28`, `restore-assemble-host.sh:28`, `release.mjs:79` | The lifecycle does not say how one simulated host serves two execution revisions. As written, step 6's "R0 preflight REFUSED exit 5" can false-pass or refuse for the wrong reason, and the stock sim scripts use ports outside 55520-55529 and the DEV checkout's venv |
| F-003 | MED | `release.mjs:2351-2399` (`cmdAdopt`) | E2 guards `build` only. `adopt --afldb-env production` writes a promotable release record (`migrationHead` at `:2399`) with no candidate/profile check |
| F-004 | MED | plan §6 steps 1, 6-10 | No lifecycle step isolates the names digest (steps 7-9 are all caught by rows or last); E2's legacy and CAND5 outcomes, the roll-forward, and "refused bare" are unproven or ambiguous; step 1's "if memory admission allows" can silently remove the rollback boot evidence |
| F-005 | MED | plan §3 E2 | "Legacy profile" is an open-ended lighter path. It must be a closed set, and a missing profile or a partial key set must refuse |
| F-006 | MED | plan §3 E6/E8; `capture-prod-stage.sh:3-10,37`, `restore-assemble-host.sh:3-7`, the two `*-vs-reviewed.diff` files | "Regenerate the reviewed diffs" has no acceptance check (no test reads either diff), and both script headers assert "these substitutions ONLY", which becomes false |
| F-007 | LOW | `tests/gap029-ops.test.ts:23,47,89` | The synthetic `capture()` fixture uses invented names (`000_x.sql` …); under E7 every capture test goes red until it is built from the real tree. Implied, unstated |
| F-008 | LOW | plan §3 E9; `sim/sim-env.mjs:1-2,23`, `sim/sim-setup.sh:54` | "six ledger keys" but §2 defines seven; generator comments say "from the live cluster"; a sim built from a 118 dump at a main revision now refuses until migrated (correct, undocumented) |
| F-009 | LOW | `docs/deployment.md:283,319-324,1879,1885`; `release.mjs:344-346` | `not-checked` and `target-unknown` still pass through. The rollback rows must assert the printed status, and confirm the target's `release.json` carries `migrationHead` (else `--checkout`) |
| F-010 | LOW | plan §6 step 3; `tools/db/migrate.ts:85-90,206-250` | The migrate invocation is unspecified (target name, variable, DSN transport; the clone needs the base ref for `collectMigrationSources`) |
| F-011 | LOW | plan §1 I1; defect record R1.3 | I1 must REFUSE a `*.sql` name outside the grammar. The R1.3 sample test FILTERS by the grammar, which would hide exactly the file the runner still applies (`migrate.ts:188`) |
| F-012 | INFO | Q1 | Names-only digest is adequate (reasons in the answers) |
| F-013 | INFO | Q4 | A candidate-R stage after an app rollback is the same state as the normal forward window between the migration row and promote; the procedural rule is proportionate |
| F-014 | INFO | Q2 | After this lands, no `main` revision can drive a GAP-029 stage on production until production is migrated; `7d92042f`'s own wrapper still can. A stale `RELEASE_BASE_*` is caught only by the packet's `ledger … base` row |
| F-015 | INFO | plan header | `issues.md` / `IssuesIndex.md` / `CHANGELOG.md` are deferred to `LEDGER-PROPOSAL.md`; §14 requires them applied before the change is declared complete or merged |

LOW and INFO create no work; they are recorded so the orchestrator is not surprised.

## MED resolutions (what to change in the plan)

### F-001 key names and grammar

Failure: with the plan's names, `prod-stage.sh:29` stops every phase with "profile contains a line that is not
KEY=\"plain value\"", and `parseProfile` (`gap029-ops-lib.ts:175`) reports the same. The tempting repair, widening
`[A-Z_]+` to `[A-Z0-9_]+`, edits a safeguard regex in three production scripts and the assertion at
`tests/gap029-ops.test.ts:58`; if `:30`'s extraction regex `^[A-Z_]+=` were missed, digit-bearing keys would also
silently escape the key allowlist.

Resolution (smallest, no safeguard edited): rename to digit-free keys, e.g. `EXPECT_LEDGER_NAMES_DIGEST` and
`RELEASE_BASE_LEDGER_NAMES_DIGEST`. State in §2/§3 that the five new keys are added to the three shell allowlists
(`prod-stage.sh:30`, `capture-prod-stage.sh:29`, `restore-assemble-host.sh:25`) and to `PROFILE_KEYS`
(`gap029-ops-lib.ts:162`), and that the grammar regex itself is unchanged. Acceptance: the existing test at `:58`
passes unmodified; a new assertion that all three allowlists and `PROFILE_KEYS` name the same key set.

### F-002 simulated host for two revisions, ports, venv

Failure scenarios, all from code on disk:
- `7d92042f`'s `sim-env.mjs` derives `EXPECT_LEDGER_*` from the live database (`sim-env.mjs:20,28`). If the R0 profile
  is generated or regenerated after step 3, it reads 119 and step 6's R0 preflight PASSES.
- If the N-generated profile (new keys) is handed to R0's wrapper, R0 stops at its key allowlist with the default
  exit 20 (`prod-stage.sh:24,30`), not exit 5. Recorded as "REFUSED", that is evidence of the wrong check.
- `sim-setup.sh` takes one `TAR`/`R`, initialises and starts a restore cluster on a hard-coded 55493 (`:50-52`),
  defaults `SIM_PORT` to 55494 (`:12`), and links `/home/arm/projects/afldb/.venv` (`:26,56`).
  `restore-assemble-host.sh:28` defaults to 55493; `release.mjs:79` smoke port defaults to 3199.

Resolution: add to §6, before step 1: (a) two profiles, one per execution revision: `profile.sim-r0.env` generated
ONCE by `7d92042f`'s own `sim-env.mjs` while the database is at 118 and never regenerated; `profile.sim-n.env`
generated by N's `sim-env.mjs`. Each wrapper runs only with its own revision's profile. (b) Record the sha256 of both
profiles in the evidence, and for every refusal record the exit code AND the STOP line; step 6's R0 refusal must be
the "live identity, ledger or extensions differ" line, exit 5. (c) The host is built by a lifecycle script kept in the
evidence directory (or `sim-setup.sh` is parameterised and listed in §3 as changed); either way every listener is
named: sim cluster 55520, restore 55521 (`PORT=55521`), release smoke `--smoke-port` in 55522-55529, own venv. Add an
acceptance line: `ss -ltn` before and after shows no listener outside 55520-55529 attributable to the run. (d) Name
the flags the disposable release root needs (`--root`, `--skip-host-gate "<reason>"` / `--no-live`, the `promote` of N
that step 6 presupposes), since `rollback` reads the real `afldb.service` unit read-only otherwise.

### F-003 adopt

Failure: an operator adopts an in-place production build of a revision whose profile disagrees with its tree; the
release is promotable and the incompatibility surfaces only when a GAP-029 stage refuses after the migration.
Resolution: E2's helper is also called in `cmdAdopt` directly after `checkRevision` (`release.mjs:2357`), same
production/development rule, same `migrationLedger` field in the record; one harness case. If the owner's intent is
that adopt stays unguarded, the plan must say so explicitly rather than by omission.

### F-004 lifecycle acceptance gaps

Add or tighten:
1. **Digest-only case** (new step): rename one MID-ledger row (rows and last unchanged) -> preflight, `ledger
   candidate` and the capture script REFUSED; restore the saved row exactly. Without this, E4/E6's SQL and bash digest
   forms are never shown to refuse anything rows/last would not.
2. Step 7: `prod-stage.sh capture` never reaches the capture script when preflight refuses (`prod-stage.sh:181`). To
   show E6, run `capture-prod-stage.sh` directly with `GAP029_PROFILE`.
3. E2 evidence: build `7d92042f` with **N's** `release.mjs` (must print `legacy`), and attempt CAND5 `24a21815` with
   N's `release.mjs` (must print `REFUSED: candidate/profile ledger incompatibility` before any lock or npm). The
   bundle must carry `24a21815`.
4. Step 6: replace "refused bare" with the three exact invocations: `--ledger-head 119…` without the acknowledgement
   (REFUSED), with a wrong acknowledgement (REFUSED), with the exact one (`accepted`). Add: no `--ledger-head` at all
   proceeds as `not-checked` (existing, intended; record it so nobody reads "bare" as refused). Add 6b: roll forward
   `rollback --to <N id> --ledger-head 119…` -> `match`, before steps 7-10 run at R = N.
5. Step 1: if memory admission refuses the `7d92042f` build, the report must say `ROLLBACK BOOT: UNVERIFIED` and the
   successor draft must not claim the 118-built app was booted on 119.
6. Steps 7-9 mutate `afldb_meta.schema_migrations` in the sim: save each row (all four columns) first and show the
   ledger TSV byte-identical to its pre-mutation copy afterwards.

### F-005 legacy path is a closed set

Failure: a later revision that keeps `EXPECT_LEDGER_ROWS/_LAST` equal to its tree but loses the new lines (bad merge
resolution) would build for production under the lighter rows+last rule, with no digest, base or pending check.
Resolution in E2: `legacy` only when NONE of the five new keys is present AND the tree has at most 118 migrations;
any revision with 119 or more must satisfy I1-I5 in full; some-but-not-all new keys refuses; a revision with no
profile file refuses for production (state it; `gitShow` at `release.mjs:1414-1418` already throws). Tests: one case
each.

### F-006 reviewed diffs and header claims

Resolution: list as changed text the header claims in `capture-prod-stage.sh:3-10` and `:37` ("not asserted against a
remembered value") and `restore-assemble-host.sh:3-7` (item 3, "the ledger prefix"). Add an acceptance check run on
Linux: the committed `capture-vs-reviewed.diff` and `restore-assemble-vs-reviewed.diff` are byte-identical to a fresh
`diff` of the reviewed originals under `docs/v2/evidence/gap029-hardening-20261103/scripts/` against the new scripts,
and every added hunk is one of the listed substitutions.

## Answers to the review questions

**1. Contract and owner requirements; names-only digest.** Satisfied, nothing weakened: every existing equality
(`prod-stage.sh:127-128`, `capture-prod-stage.sh:119-120`, `gap029-ops-lib.ts:245-248`) stays and gains the digest;
E8 replaces a prefix test and an environment override (`restore-assemble-host.sh:71-72`) with byte equality. Names-only
is the right digest: stored checksums are not a pure function of the tree (`migrate.ts:326-327` accepts several stored
representations, `:381` writes canonical-LF), so a pinned checksum digest would be unreproducible. Checksum integrity
stays with the runner (drift refusal `:326-334`, unknown-applied refusal `:338-347`), the capture's before/after
name+checksum digest (`capture-prod-stage.sh:117,160`) and E7's sidecar-equals-TSV check. The successor draft should
keep a read-only `migrate --status` at the candidate after the migration row as the all-rows checksum evidence. The
three digest forms agree byte for byte (`ledger-before.tsv` is written with a trailing newline, `:140`). The real tree
is 001..119, contiguous, all names inside the grammar (checked by listing the directory).

**2. RELEASE_BASE / PENDING.** Sound. With `ledger R base` green and I3/I4 holding, the runner's pending set equals
`RELEASE_PENDING_MIGRATIONS` by construction, provided the migration runs from the same revision as the wrapper (say
so in §7). No state lets a wrong ledger through: every mis-set pin fails closed at `ledger base`, `ledger candidate`
or preflight. k = 0 is coherent. One legitimate-operation consequence to record (F-014): a later migration added
before the pin-advance commit leaves base at 118 against a production at 119, and `ledger … base` refuses until base
is advanced; that is correct and legible, and it is why D-R4 must not be left open indefinitely.

**3. E2.** `build`, before the lock and npm, is the right place and the earliest point with nothing to undo. It only
exists once the executing `release.mjs` is itself at or after this change; the packet's fast-forward before the build
row provides that, and the re-pin procedure must run the unit test at the candidate as well. The legacy branch is not a
weakening of any existing check (there was none), but it must be closed (F-005). Development builds should stay
log-only: `sync-dev-release.sh:305-308` builds DEV with `--afldb-env development`, and the DEV ledger is not what the
production pin describes. Make the line a distinct `WARNING` and record the status in `release.json`. Extend to
`adopt` (F-003).

**4. E10.** Safe. No automated caller acknowledges the behind case (`sync-dev-release.sh:185-187` only prints the
command; the harness at `tests/deploy-release.test.ts:1452-1470` exercises ahead and not-checked). The emergency path
is preserved because omitting `--ledger-head` still proceeds as `not-checked` (`release.mjs:344`). The fixture line
`tests/deploy-release.test.ts:508` and the docs sentence "ahead of (or behind)" (`docs/deployment.md:322`) must change
with it. Other hazard: none new. After the rollback the production checkout stays at the candidate, so only the
candidate wrapper can `prep` (`prod-stage.sh:160-161`) and it passes the ledger checks; that state (old app, 119
schema, candidate tooling) is identical to the normal window between the migration row and promote, so the documented
rule is enough (F-013). See F-009 for the two pass-through statuses.

**5. E8 / E9.** Correct. Tracked consumers of `LEDGER_PREFIX`: only `restore-assemble-host.sh:71-72` and its diff file;
every other hit is a sealed evidence script under `docs/v2/evidence/`. Tracked consumers of `sim-env.mjs`:
`sim-setup.sh:57` and `sim-episode.sh:26`. Behaviour change to document: a sim restored from a 118 dump at a main
revision reports `SIM_READY` and then refuses at the first preflight until the sim database is migrated (F-008). The
two-revision problem is F-002.

**6. Lifecycle.** Order is right (pre-migration checks, migrate, post-migration checks, capture/restore, rollback,
negative cases, scratch tree). Gaps are F-002 and F-004; with them folded in it is sufficient evidence.

**7. Missed scope.** Complete list of tracked `EXPECT_LEDGER_*` consumers outside `docs/`: the three wrapper scripts,
`gap029-ops-lib.ts:162-163,245-246`, `sim-env.mjs:28`, `tests/gap029-ops.test.ts:23,47,89`, and the two reviewed diff
files. `tools/v2/gap029-stage.ts:199-200` loads the workstation's profile through the same parser, so it inherits the
new keys with no edit. `tests/gap029-assembly.test.ts:20` carries a synthetic 118 that is a fixture, not a pin; it does
not go stale. Stale literals that are records, not code: the successor packet scripts (`r1-m119-migrate.sh:127-129,
166-167`, `r1-p1-precheck.sh`), already listed as invalidated in §7. Unstated work: the profile header facts line
(`profile.production.env:1-3`, R1.1), F-001's allowlists, F-006's headers, F-007's fixture, `docs/deployment.md` lines
in F-009.

## Self-check

Every cited line was read from the worktree in this pass. Not verified, because it needs Git or a host: the contents
of `7d92042f` and `24a21815` (taken from the defect record F2/F3), whether the production `7d92042f` release record
carries `migrationHead`, and the exact `diff` invocation behind the two reviewed diff files.
