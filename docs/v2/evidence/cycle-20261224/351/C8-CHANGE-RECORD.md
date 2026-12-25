# ISSUE-351 C8 change record: fix A-prime for RUNBOOK row 5a (24 Dec 2026, cycle c24 stream R)

**Status: PREPARED AND QUALIFIED ON ISOLATED COPIES; UNDATED; NOT REVIEWED BY ASTRA; NOT APPROVED FOR RELEASE.**

## 1. Authority

Owner decision **OD-R1** (owner instruction of 24 Dec 2026, §3), verbatim:

> "I approve implementation and isolated qualification of the proposed A′ correction for RUNBOOK row 5a in the dated C8 revision,
> subject to preserving all existing release safety requirements. This approval is for remediation and qualification only. It is
> not production release approval."

Nothing in this record is production release approval, an Astra review or a §6 approval. Production was not contacted. CAND-M
`3439bb3f` is unchanged (no application code changed; only the release packet's scripts, RUNBOOK, PINS and harnesses).

## 2. The defect it fixes

Cycle 23b, confirmed by the independent review RR3: `main` has carried `src/db/migrations/120_data_issue_adjudications.sql` since
`85b96b41`; CAND-M does not ship it. P2 leaves the production checkout's `refs/remotes/origin/main` = PREP (= `main` on the day, so
it contains 120). Row 5a's call to the runner's own inventory then reports `missing-base-migration … 120 … from
ref:refs/remotes/origin/main`, and CAND-M's `tools/db/migrate.ts` refuses in apply mode with no production override. The sitting was
NO-GO at row 5a ([MIGRATION-120-VS-CANDM.md](../../cycle-20261223b/351/MIGRATION-120-VS-CANDM.md); the four migration sets and every
interaction, with `file:line`: [INTERACTION.md](INTERACTION.md)).

## 3. What changed (two scripts; the other twelve members are byte-identical to `bb6bcb24`)

| Commit | Content |
|---|---|
| `659f92e3371eae2316517a09753122a08d0ca65e` (C8 r1, superseded by r2 below) | `scripts/r1-m119-migrate.sh` (sha256 `407a7bf9…`), `scripts/r1-ready.sh` (`7db2265a…`), `scripts/SHA256SUMS` (manifest **`5fac15907c886d2dbfd47b0ed374b7e5d82e3e32dc0ad3b36f98971c266b267e`**, 14 members, 15 entries). Diff: `git diff bb6bcb24 659f92e3 -- …/scripts/` |
| `b924365b74e92c3d3907be04c87581b750e22299` (**C8 r2, the current SREV4**; review RR) | `scripts/r1-m119-migrate.sh` (sha256 `febcfd0e293463d5d878d8198c7d9f8a3479ff344a11ab23263f275c81cd299f`) and `scripts/SHA256SUMS` (manifest **`004d081482deb3029f070f9294a934dec598cee0547c64feb3021a9520753adb`**); `r1-ready.sh` unchanged. Diffs: [C8.diff](C8.diff) = `git diff bb6bcb24 b924365b -- …/scripts/` (the whole C8 logic, what Astra reviews), [C8-r2.diff](C8-r2.diff) = `git diff 659f92e3 b924365b -- …/scripts/` |
| the tested commit T (see [README.md](README.md)) | RUNBOOK §0 (`SREV4`, manifest), row 5a (A1/A2 carry `: "${PREP:?}"` and send `"$PREP"`; the expected lines; the bracket), row 0 (input 8), §2 (C8 note), §4a (`5a bracket` stop boundary), §5 item 13, history; PINS.md §5; the m119 harness, its driver and printed-check (C8 revisions) |

`P_VERIFY` (`f0b2da80…`), `P_BUNDLE`, `REV` and every other owner-path pin are unchanged: the verify packet is not touched. The old
revision is intact: `bb6bcb24` / `f8a32c8b…` and every earlier `SREV4` stay in their commits and in the RUNBOOK history; no
historical record was rewritten.

### 3.1 `r1-m119-migrate.sh`

* **C8 excluded-migration block** (byte-identical in `r1-ready.sh`): `R1_X_NAME`, `R1_X_PATH`, `R1_X_BLOB`
  `db11d48da3a8aecf12cda86f2fc5fe796e320131`, `R1_X_SHA` `8b28942ea99337c9a753de7f8bf551ef4dd8ce39779619b8129fb207021b4ccf`;
  `r1_excluded CHECKOUT CAND REF` passes only when REF is a commit descending from CAND and `git diff-tree -r --no-renames
  --name-status CAND REF -- src/db/migrations` is exactly `A src/db/migrations/120_data_issue_adjudications.sql` with those bytes.
  Anything else STOPs with the delta printed: a 121 (or any migration) merged after C8, 120 missing, renamed or with other bytes
  (including CRLF line ends), a changed or deleted 119 or earlier migration, a REF that does not descend from CAND.
* **C8 bracket block** (this member only): `m119_bracket_open` (repair, `origin/main` = PREP, `r1_excluded`, one atomic `git
  update-ref --stdin` transaction creating `refs/remotes/r1-hold/prep` = PREP and moving `refs/remotes/origin/main` PREP -> CAND with
  the old value checked), `m119_bracket_close` (accepts `origin/main` CAND or PREP, one transaction back to PREP and the hold
  deleted, otherwise STOP and leave everything for the owner), `m119_refs_assert`, `m119_bracket_trap` (EXIT; C8 r2: `set +e; trap '' PIPE`, and when its first write fails the rest of its output goes to
  `/dev/null`, so the close runs even when the session is dead; `M_BRK=open` is set before the open transaction, so a signal during it
  still reaches the close).
* **Rows:** `m119_row_backup` and `m119_row_apply` open the bracket, run the unchanged inventory, state, backup and apply bodies
  (`m119_in_backup`; `m119_apply` now sets the result text instead of printing it), close the bracket, and print `M119 RESULT …` only
  when everything passed and the refs were restored.
* **main():** `backup <PREP> <HOLD_ID>` and `apply <PREP> <HOLD_ID> <BACKUP_DIR>` (PREP must be 40 hex, exit 2 otherwise, before any
  read); `M_CAND=$CAND; M_PREP=$PREP`, the EXIT trap with HUP/INT/TERM turned into exits, after `r1_at_cand` and `m119_bytes` and before
  the row; `m119_refs_assert` at the end of both modes. `verify` is unchanged and needs no PREP (it reads no ref).
* **Text:** the inventory's PASS line names its base (RR3 I-3); the header's claim that 119 is P2's only class change is corrected
  (review 2 G-012); a C8 FORM header line.
* **Unchanged:** the lease block, the D4 checks block, the CAND5 migration-119 state block (still byte-identical with P4), the runner
  invocation, every database check, the backup rules (B-02), the sitting-date gates (B-01) and verify mode.

### 3.2 `r1-ready.sh` (row 0)

Input 8 `refs`, the read-only pre-freeze ref check (RR3 MED-2), with PREP = the owner clone's HEAD (§0a has verified HEAD = main =
the tag): (a) `r1_excluded CK CAND HEAD`; (b) `r1_refscan`: CAND, PREP and every `refs/remotes/origin/*` ref (not `*/HEAD`) that is not
an ancestor of CAND must give one blob per migration file name, one file name per migration number, and only `NNN_description.sql`
names. That is the runner's collision rule over the refs row 5a's bracket makes relevant, at blob identity (stricter than the
runner's CRLF-normalised content). Inputs 0-7 are unchanged. Run it at row 0 and before the tag move (C11) at the commit the tag will
name. It cannot see refs that exist only in the production checkout; the in-bracket inventory on the day still checks those, and can
only STOP.

## 4. RR3's conditions and where each is met

| Condition (RR3 / OD-R1 brief) | Met by | Evidence ([README.md](README.md) §2) |
|---|---|---|
| Exact allowlist of the one excluded migration by name + sha256 (+ blob, I-2); any other difference STOPs | `r1_excluded` | m119 §6a: 121 on PREP, 120 missing, 120 other bytes, historic 120 bytes, CRLF 120, 120 renamed, 119 changed, 118 deleted, PREP not descending from CAND; each STOPs and the bracket does not open |
| Read-only pre-freeze ref check (before C11 and at §0a/row 0) | row 0 input 8 | printed-check row 0 `READY refs PASS`; m119 §6e (each fixture's verdict equals the runner's in-bracket inventory); GitHub's 21 branches today: PASS |
| Harness: with and without the bracket | m119 §1 | without: inventory and runner refuse (`missing-base-migration`); with: PASS |
| Harness: interrupted bracket plus mid-row fetch | m119 §6d | SIGTERM/SIGHUP through main's trap line, the child under main's `set -euo pipefail` (C8 r2); a dead session in three forms (stdout dead with the row writing; stdout and stderr dead with the row writing; both dead then SIGHUP), each with a control on the C8 r1 bytes that must leave the refs OPEN (review RR M-1/M-2); SIGKILL then repair; SIGKILL, fetch, stale-hold repair; a fetch during the row; `origin/main` moved elsewhere (STOP) |
| Harness: a ref at `b2677109` -> duplicate-name STOP | m119 §6b, §6e | inside the bracket the inventory and the runner refuse; without it the ref is merged and adds no finding |
| Incorrect candidate selection (brief) | main's `CAND` literal, `r1_at_cand` and P2 (unchanged); the bracket refuses CAND = PREP and a CAND whose delta to PREP is not exactly 120 | m119 §6a: CAND = PREP and CAND = 7d92042f STOP; CAND5 `24a21815` carries 119 too, so CAND5..PREP is exactly 120 and the pin passes (it identifies the excluded set, not the candidate; first run c8-t1 expected a STOP here, a harness error, corrected); `r1_at_cand` with CAND5 against the CAND-M checkout STOPs |
| No migration ≥ 121 merged to main between C8 and row N | row 0 input 8 and row 5a's delta pin STOP; RUNBOOK §5 item 13(c) | §6a (synthetic 121) |
| I-3: reword the inventory PASS line | `m119_inventory` | §1 (the line names base = CAND-M) |
| Date-dependent literals stay marked placeholders | the seven `PENDING` literals are untouched | m119 §5 (shipped `SITTING_DATE='PENDING'`, verify STOPs before any connection) |
| Keep the old revision intact | `bb6bcb24` and C8 r1 `659f92e3` untouched; new commits only | `git diff bb6bcb24 b924365b` touches only `scripts/r1-m119-migrate.sh`, `scripts/r1-ready.sh`, `scripts/SHA256SUMS` |
| Preserve all existing release safety requirements (OD-R1) | no check removed or weakened; every earlier harness case still runs | printed-check 78/78 (was 76: two new refusals), succ4 13/13, m119 all earlier cases plus the new ones |

### 4a. C8 r2: review RR (24 Dec, MERGE-WITH-FIXES, 0 CRIT/HIGH, 2 MED, 3 LOW) and what changed

The independent internal review RR (not Astra) found the core sound and one real defect. Applied in C8 r2 (`b924365b`):

| Finding | Change | Evidence |
|---|---|---|
| **M-1 (MED)** the EXIT trap did not close the bracket when the session's output was dead: under main's `set -e`, with SIGPIPE ignored, the trap's first `echo` returned EPIPE and errexit ended it, refs left open (fail-safe; the next run repaired). This is the usual shape of an ssh drop or Ctrl-C on `\| ssh … bash -s` | RR's validated form: `set +e; trap '' PIPE; echo … 2> /dev/null \|\| exec > /dev/null 2>&1; m119_bracket_close "$1" \|\| exit 1`; SIGPIPE is still not ignored for the row itself | m119 §6d dead-session cases: refs restored on the r2 bytes, left OPEN on the r1 bytes (control) |
| **M-2 (MED)** §6d's signal cases ran without main's errexit and with live output, so they could not detect M-1 | `sigrun` now runs `set -euo pipefail` after sourcing, as main does; new `sigdead` (output to a pipe whose reader exits after `OPENED`) in three modes, each on the shipped bytes and on the C8 r1 bytes | same; a scratch pre-check on streamanator gave r1 OPEN / r2 restored in all three modes before the full run |
| **L-1 (LOW)** a signal during the open transaction could leave the bracket open with `M_BRK=closed` | `M_BRK=open` before the transaction; a refused open closes as "nothing to restore" (`PASS refs:`) | by reading: no harness case makes `git update-ref` itself refuse; the close then finds no hold and `origin/main` = PREP and ends in `m119_refs_assert` (`PASS refs:`); every refused open in m119 §2/§6a stops before this line and still leaves the refs unchanged |
| **L-2 (LOW)** RUNBOOK "Any STOP before `Applied` changed nothing" | row 5a: "changed nothing in the database, and the bracket's two refs are restored before that STOP is final (`PASS refs: …`), or see §4a" | printed-check |
| **L-3 (LOW)** the repair cannot tell an interrupted bracket from a concurrent one | a note, not code: header, RUNBOOK row 5a and §4a "one row 5a at a time" | none needed (a sitting has one operator) |
| **I-4 (INFO)** every unmerged origin branch is in the collision check inside the bracket | a sitting precondition in [RELEASE-READINESS.md](RELEASE-READINESS.md) (no unmerged origin branch carrying a different file of a migration name or number that CAND-M or PREP has, or a second file of one number; the c24 schema branches for ISSUE-425 and ISSUE-426 are named) | row 0 input 8 shows it before the sitting (m119 §6e) |

## 5. Re-dating procedure (the dated C8 revision; nothing here is done yet)

**Corrected on 26 December 2026** ([record](../../cycle-20261226/351/RELEASE-READINESS.md), section 3, rows 1 to 4): `g0date` in step 6 is superseded, `rehearse-d4` needs no
special authorisation, and the "reinstall" in step 4 changes no installed file.

The C8 logic is complete and testable now; only the date-dependent literals remain. Dating is a **new revision** and needs, in order:

1. **Owner inputs (OD-2 / D-R3):** the sitting date D, window start and end, `CUTOFF_LOCAL` and `RESTART_BY_LOCAL`, meeting the §2 shape
   (window ≥ 120 min; cutoff ≥ 60 min before its end; restart deadline 1-30 min after the cutoff; no new connection at :16-:18).
   Check the Australia/Melbourne offset for D and D+1 (AEDT +11:00 until early April 2027).
2. **Freeze check first:** branch the dated revision from `main` only after every pending merge; run
   `bash "$SUCC4/r1-ready.sh" …` (or `r1_excluded` and `r1_refscan` as in §3.2) in the owner's clone at that `main`. If `main` has gained
   a migration ≥ 121, or 120 changed, STOP: that is new design (a second exclusion is not "re-dating") and needs a reviewed revision.
3. **The seven literals, exactly** (no other byte changes): `SITTING_DATE='D'` in `r1-p1-precheck.sh`:134, `r1-p2-ff.sh`:204,
   `r1-p3-build.sh`:121, `r1-rawhead.sh`:187 and `r1-m119-migrate.sh`:392; `CUTOFF_LOCAL='D HH:MM'` and
   `RESTART_BY_LOCAL='D HH:MM'` in `r1-p4-gate-promote.sh`:81-82 (line numbers at `659f92e3`; unchanged in `b924365b` except `r1-m119-migrate.sh`, whose `SITTING_DATE` line moves: re-derive with `grep -n`). Regenerate `scripts/SHA256SUMS`;
   commit: the new `SREV4`; record the manifest digest.
4. **G0 verify packet:** in `docs/v2/evidence/backlog-20261121/r6-20261125/review-fixes-r7-20261128/verify/afldb-verify-call.sh`:394
   change the release rule `^(2026-12-02|2026-12-03)$` to `^(D|D+1)$` (the sitting date and the next morning; the core has been
   date-independent since 4 Dec), regenerate both manifests only with `verify/build-sums.sh`, then `build-sums.sh --check`; the new
   `P_VERIFY` is the sha256 of `verify/SHA256SUMS`. Put it at every `P_VERIFY` pin site in `review-fixes-r8-20261128/OWNER-PROCEDURE.md`
   (:115, :188 at `659f92e3`) with a history note. `P_BUNDLE` and the installed bundle stay unless the bundle bytes change (they do not
   for a release-rule change). The owner reinstalls the verify packet (OWNER-PROCEDURE Phase 3) before G0.
4a. **Sitting preconditions into the RUNBOOK:** B21's ref check is already row 0 input 8; add B22's read-only reboot pre-check and its
   STOP rule (RELEASE-READINESS §3a) to the row 0 and row 7 text.
5. **Pins commit (the tested commit):** RUNBOOK §0 `SREV4` and the manifest; §2 dated text; PINS.md §5; record the dated diff
   (`git diff b924365b <dated SREV4> -- …/scripts/` must show exactly the seven literal lines).
6. **Harnesses at the dated revision** (streamanator, through the cycle's semaphore): m119 (its DATED verify branch), printed-check
   (row 0's expected pending list becomes `approval endpoint` only), succ4-block-test, **rehearse-d4, d4p4 and g0date** (not run in
   c24: rehearse-d4 installs systemd user units and uses port 3272 and workspaces outside stream R's, which the c24 rules prohibit;
   d4p4 needs docker; g0date covers the verify packet, which C8 did not change). Each needs its cycle's authorisation. Before
   rehearse-d4 runs, its two row 5a guard cases (`rehearse-d4.sh`:221-222, pre-C8 `backup <HOLD>` / `apply <HOLD> <DIR>`) are
   brought to the PREP form (a harness change, its own commit, reviewed with the rest).
7. **Astra (C10):** the C8 logic diff ([C8.diff](C8.diff)), the dated diff, the verify-packet change and the pins. Then the owner's §6
   approval naming the new `SREV4`, manifest and `P_VERIFY`, then the merge commit, the tag move and the `main` freeze (C11).

## 6. Residual risks (recorded, not accepted on the owner's behalf)

* **Production-only refs.** Refs that exist only in the production checkout (not on origin) are invisible to row 0. If one collides
  inside the bracket, row 5a STOPs before any write (fail-safe, rehearsed); the remedy is the owner's, on the day.
* **SIGKILL or power loss during the row** leaves `origin/main` = CAND and the hold. It has no database effect; the next `backup` or
  `apply` repairs it first (rehearsed). Until then a `git fetch origin` restores `origin/main` and leaves a stale hold that the next run
  deletes (rehearsed). Never delete the hold by hand while `origin/main` = CAND (RUNBOOK §4a).
* **The bracket writes two refs in the production checkout's `.git`** for the duration of the row. That is a new production write
  class (reviewed by RR3 as acceptable in form); it must be in Astra's C10 scope.
* **Reboots during the sitting (stream H, c24).** CAND-M's frozen host gate does not see logind scheduled shutdowns, unattended-upgrades
  `Automatic-Reboot`, reboot timers or an overdue kernel, and production's reboot settings have not been read since 2026-11-14. Sitting
  precondition B22 ([RELEASE-READINESS.md](RELEASE-READINESS.md) §3a): the owner's read-only pre-check at sitting start and before the
  promote, with its STOP rule. CAND-M is not changed; the dated revision (§5) should carry the commands into RUNBOOK row 0 / row 7 text.
* **Migration collision on origin (review RR I-4).** Sitting precondition B21 ([RELEASE-READINESS.md](RELEASE-READINESS.md) §3): no
  colliding unmerged branch at the freeze and no further migration merged to `main` before row N (the ISSUE-425 / ISSUE-426 schema
  branches named there).
* **The rollback's ledger literal** (`r1-rollback.sh`:167) is not read from the database ([INTERACTION.md](INTERACTION.md) §6, INFO).
