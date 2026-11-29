# R6 r11: Astra's open cases 2 and 3 on draft PR 5 (29 November 2026)

**Status: PROPOSED. Nothing installed. Production was not contacted. No live permission, account, key, endpoint or tag was
changed. R6 stays NO-GO. PR 5 stays draft and unmerged.** Cases 1 (receipt) and 4 (Phase 4 selection and recovery) were closed at
r10; their evidence is reused where their implementation and callers did not change (see Verification). Historical sitting artefacts
and the r7–r10 evidence are unchanged; r11 adds files and amends the operator documents in place, each amendment labelled r11.

> **r12 amendment (29 Nov 2026; [r12 record](../review-fixes-r12-20261129/README.md)).** Astra's review of r11 left two items open:
> **OPEN 1, release case 3** (a status check just before promotion still leaves a race: the hold can be released after it) and
> **OPEN 2, F1** (the checker did not bind the wrapper packet that made 4.6, the gate verdict and the confirm, so W1c-style
> substitution passed, and NG-PRE had no wrapper check at all). The "CLOSED in the repository" statements of this README for cases 2
> and 3 are **withdrawn**: Astra has not re-reviewed them as closed. After r12 both cases are **OPEN pending Astra's re-review**; D1
> and D2 remain Stu's decisions, and r11's D3 (the bracket) is superseded by r12's lease and D4. The r11 pin table (`REV fc00ac53…`,
> `P_VERIFY 5fad80b9…`, `P_PHASE4 7420e35d…`, `P_ACCEPT 12ab8b02…`) is superseded by r12's. Two counts below are corrected in
> place (r12 label): the suite has 112 cases and the authority rehearsal 17 runs, as the Verification table already said.

## Result

| Astra case | r11 status | Why |
|---|---|---|
| 2 (revocation at acceptance; qualification from a fresh workstation) | ~~CLOSED in the repository~~ **r12: OPEN pending Astra's re-review** (F1, her OPEN 2, is fixed in r12) | the checker asks the authority itself; a stale checkout or export refuses through the real entry point; qualification starts from an empty dedicated known_hosts with console-verified enrolment. Live use waits on D1 |
| 3 (access change after confirmation) | ~~CLOSED in the repository, one boundary left to Stu (D3)~~ **r12: OPEN pending Astra's re-review** (her OPEN 1; the bracket is replaced by the use lease) | GO is consumed inside the access hold; both orderings, failure, interrupt and retry rehearsed on DEV; the release's arm-run P2–P5 are bracketed, not serialised, pending Stu |

**Revisions.** Tested revision (every executable and harness byte): `fc00ac5349d323a66865084410b57a10fa347eb8` (round 2, after the
independent review). Pin commit (text only on top of it; the reviewed pin table): `1cff256bc1f61ea15da33a55766df40d61c8f0af`.
Round 1 (tested `bd17aa8b07698840b07d536aff39e82a15bf6bea`, pin commit `8434f2e6`) was never published; its values are recorded as
superseded. Reviewed pin table: `P_VERIFY 5fad80b9…`, `P_PHASE4 7420e35d…`, `P_ACCEPT 12ab8b02…`, `P_BUNDLE 059f2ad4…` (unchanged),
`P_BACKUP e3a68821…` and `P_OWNERCHECKS 70d05b10…` (unchanged); full values in OWNER-PROCEDURE §A `ws-vars`.

**Verification.** The harness verdict is what the harness concluded; the caller exits are what each underlying command returned.

| Run | Revision | Harness verdict | Underlying caller exits (decisive) | Evidence |
|---|---|---|---|---|
| Phase 4 DEV harness | `bd17aa8b` (script and harness byte-identical at `fc00ac53`) | `R11 PHASE4 HARNESS RESULT PASS (38 of 38)`, residue 0 | refused changes exit 1 (`RESULT REFUSED`); VOID hold exit 1; hold exit 0 / command's exit (7) / 143 on TERM / 137 on kill -9; retries exit 0 | `evidence/phase4/tbd17aa8b-*` |
| Verify DEV harness (r7v) | `bd17aa8b` (wrapper and harness byte-identical) | `R7 VERIFY HARNESS RESULT PASS` (15 scenarios incl. o) | o: candidate-version 1 (not enrolled), 3, candidate-g0 3, streamanator key 1, `$V7` version/g0/confirm 0; m (receipt, case 1) unchanged | `evidence/verify/r7v-tbd17aa8b/` |
| Procedure DEV harness (r8p) | `fc00ac53` | `R8 PROCEDURE HARNESS RESULT PASS` (50 scenarios), residue 0 | printed back-out under the hold exit 1 (REFUSED), after release 0; hold on the old epoch exit 1 (VOID); A-2 in a container STOPs (exit ≠0) and its acceptance is NO-GO `failed=verdict`, separate from backup attribution | `evidence/r8p/runs-tfc00ac53/` |
| Checker suite | `fc00ac53` | `GATE ACCEPT TESTS RESULT PASS cases=112` | — | `evidence/local-tfc00ac53/` |
| Authority rehearsal (disposable remote, real entry point) | `fc00ac53` | `AUTHORITY REHEARSAL RESULT PASS runs=17` | stale checkout/export, unreviewed tip, unreachable, deleted record, edited checker, non-ancestor pin, old wrapper packet: checker exit 1; positive controls exit 0 | `evidence/local-tfc00ac53/`, `accept/evidence/` |
| Wrapper local suite (r11q) | `bd17aa8b` (wrapper byte-identical) | `R11Q LOCAL RESULT PASS (65 tests)` | — | `evidence/local-tbd17aa8b/` |
| Printed commands (§A as printed, DEV) | doc `1cff256b` | `PRINTED COMMANDS RESULT PASS` (run final2b; final2 FAILed only on a false hit of the harness scanner, fixed in the harness and kept as history); static scan blocks=19 hits=0 | each block's own PASS/STOP line; every block exits 0 even when it prints STOP (the text is the signal) | `evidence/printed/final2-*` |
| Independent review | doc `8434f2e6` | requirements 1–3 MET, 4 PARTLY; 5 MED, no CRIT/HIGH; all MED fixed in round 2 | — | `INDEPENDENT-REVIEW-R11.md` |

> **Superseded suites (r12 and r13 pointer, 29 Nov 2026).** The r11q wrapper suite, the checker suite, the authority rehearsal and
> the printed-commands harness above drive the current wrapper and checker, and cannot pass as written after r12: the wrapper header
> gained `wrapper-packet=` and production GO needs `--wrapper-packet`. They are the record of this round only. The list and the
> superseding copies are in the [r12 README, Verification, "Superseded suites (review F-09)"](../review-fixes-r12-20261129/README.md#verification);
> r13 supersedes the r12 checker suite, authority rehearsal and printed-commands harness in turn ([r13 README](../review-fixes-r13-20261129/README.md)).

The production path of part (i) against GitHub, the enrolment against production, every block marked *(contacts production)* and
the hold on production were not run: production access was out of scope.

## Case 2a. Revocation is effective at acceptance

**The authority.** The authoritative reviewed ref is `refs/heads/main` on `https://github.com/stuv1983/afldb.git`. The review record
is the tag `refs/tags/afldb-gate-reviewed` on that remote, which Stu moves to a commit only after its review; revoking or superseding
a pin is a reviewed commit plus moving that tag (QUALIFY-OFFHOST 'Revocation'). Neither exists in that form today: PR 5 is unmerged
and no tag has been set, so every production acceptance STOPs at part (i) until Stu merges and records a review (decision D1).

**The check.** `afldb-gate-accept.sh` part (i), judged in production for both gates: the checker's own file and
`$R9/accept/SHA256SUMS` must equal their blobs at the checkout's HEAD; `git ls-remote` (read-only, 60 s limit, no prompt) must return
the ref and the record; ref tip, record commit and HEAD must be one commit; and `--pin-rev` must be an ancestor of (or equal to) that
commit. Any failure is `failed=authority` and names the cause: unreachable, absent ref or record, unreviewed tip, stale checkout,
modified checker. GO prints `checker-rev=<HEAD> authority-record=<commit>` beside `pin-rev=`. A rehearsal checks the authority only
when given `--authority-remote` (production refuses that flag), so no flag or variable lets a non-GitHub authority give a production
GO. r10's local comparison (pin at `--pin-rev` = pin at HEAD) is kept, but it no longer carries revocation: a stale checkout satisfies
it trivially, which is the defect Astra named.

**Rehearsal (disposable remote, the real entry point).** `accept/authority-rehearsal.sh`: a bare `file://` remote with `main`
and the record tag; the owner's clone and export at commit A, qualified at A. Revocation at reviewed commit B (pin removed, tag moved to
B) and supersession at B′ (pin replaced): with the clone and the export still at A, the checker run from that clone prints
`NO-GO failed=authority reason="authority: stale checkout: checker HEAD A is not the reviewed B …"` (exit 1). The same run
without the authority check (r10's local comparison) still says GO, which is the gap closed. Positive controls: the clone at B′ with
B′'s pin, `--pin-rev` B′, prints `GO … pin-rev=B′ checker-rev=B′ authority-record=B′` (exit 0). Also refused: an unreviewed tip
(main past the tag), an unreachable remote, a deleted record, a working-tree edit of the checker, and a `--pin-rev` that is not an
ancestor of the record. ~~15~~ 17 runs (r12 correction: with the round-2 W1 and W1c), all as expected. The r11 suite (~~106~~ 112 cases
(r12 correction: the 76 r10 cases plus 36 added in r11, round 2 included)) passes; production
cases run through the test hook, which never gives GO, so the production path against GitHub itself has never run (no network was
allowed); its first live run will be the owner's first acceptance after D1.

**Residuals.** A copy of the checker older than r11 has no part (i) and can still print GO from a stale clone; the procedure therefore
treats a GO line without `checker-rev=` and `authority-record=` (equal to the tag's commit) as not an acceptance, and `P_ACCEPT`
pins the r11 bytes. An edited checker can delete the check (the guarantee covers honest stale copies and stray edits, not a hostile
workstation). Whoever can push `main` or move the tag controls acceptance: GitHub tag protection is recommended (D1). Any unreviewed
push to `main` blocks every acceptance until the tag catches up, by design.

## Case 2b. Qualification from a fresh workstation

**Procedure.** QUALIFY-OFFHOST §3a and OWNER-PROCEDURE §A: `ws-kh` starts a dedicated known_hosts file `KH` empty, checks that the
wrapper's alias `afldb` resolves to the typed `PROD_ADDR`, and enrols that exact address only when the key it offers (captured in a
temporary file with `StrictHostKeyChecking=accept-new`) has the fingerprint read at the provider console; `q-enrol` does the same
for the candidate's exact address. `q-vc` exports the tested revision for the candidate calls; `q-candidate` runs
`candidate-version` and `candidate-g0` with `--known-hosts "$KH"`, and exit 3 (COMPLETE, no OWNER VERDICT) is the expected
result. `ws-v7` defines `V7` once, from the reviewed pin commit's archive, after checking it against `P_VERIFY` and `P_BUNDLE`;
4.6 (`ws-4.6`), release G0 (`ws-gate-g0`) and the confirm call use that `V7`, and the checker runs from the checkout `CK`
(`ws-accept`). A STOP in `ws-v7` or `q-vc` unsets `V7`/`VC`, so no later block can use an unchecked export.

**Wrapper.** `--known-hosts <file>` (before the mode): every ssh call uses one private snapshot of that file as both user and
global known_hosts; the header names its sha256; a missing or unreadable file STOPs before any ssh call; without the option nothing
changes. **DEV (scenario o, r7v):** empty file → candidate-version exit 1 (INCOMPLETE, not enrolled); enrol production stand-in with
the console fingerprint → PASS; enrol the candidate with a wrong fingerprint → STOP, file unchanged, still exit 1; correct
fingerprint → enrolled, file exactly 2 lines; candidate-version exit 3 and candidate-g0 exit 3 (COMPLETE, no OWNER VERDICT line);
a streamanator-named key → exit 1 refused; `$V7` 4.6, g0 and confirm exit 0 with the committed pin. The production-form enrolment
command was run once on this workstation's Windows OpenSSH 9.5p2 against streamanator (never production): PASS.

## Case 3. An access change after confirmation stops the use of GO

> **r12:** OPEN pending Astra's re-review. The `hold-status` bracket described below is withdrawn and replaced by the hold's use lease
> ([r12 record](../review-fixes-r12-20261129/README.md), Case 3).

**Where GO is consumed.** Release G0 is consumed before release P2; the actions relying on it are P2–P4 (arm-run release scripts),
the owner's restart in [ADM-ROOT] and P5. R6 NG-PRE is consumed by the reboot E-1, typed by the owner in [ADM-ROOT]. In r10 both
followed a saved transcript and a confirm call, so a change between the check and the action was invisible.

**The mechanism.** One root lock, `/var/lib/afldb-access/lock`. `afldb-phase4.sh apply`, `backout` and `invalidate` take it
exclusively and without waiting as their first action, before any check, epoch write or change. The new `hold --epoch E --boot B`
takes the same lock, then compares the live epoch and boot with the GO line's `access-epoch=` and `boot=` while holding it.

**Both orderings, coordinated by FIFOs, not timing** (`afldb-phase4.sh` DEV harness, 38 scenarios; procedure harness, 50).
*Change first:* after `invalidate` (or the printed back-out) records a new epoch, `hold --epoch <old>` prints
`PHASE4 HOLD REFUSED: VOID: the live access epoch is <new>, not the GO's <old>` (exit 1) and nothing is held; a change still in
progress makes `hold` refuse (lock held) and, once it records, the old GO is VOID. *Consumption first:* while a hold is ACTIVE,
`invalidate`, the planned `apply` as printed and the printed `backout` each exit 1 with `RESULT REFUSED an access hold is
active … nothing was changed`; the epoch file, `changes.log` and the applied record are byte-identical; the change can proceed
exactly when the hold prints `RELEASED … refused-changes=<n>`, i.e. after the action that relied on GO has finished (with
`hold … -- <action>` the action is the hold's child: `ACTION-DONE` is followed directly by `RELEASED … command-exit=0`). So the
authorised action cannot run on a stale epoch: the epoch it was checked against cannot change through a supported path until it ends.
*Failure, interrupt, retry:* a failing action returns its exit (7) and frees the lock; SIGTERM gives `RELEASED … interrupted=TERM`
(exit 143), record removed; `kill -9` leaves a stale record that `hold-status` reports as ended and the next hold replaces;
`kill -9` during an action keeps the lock until that action exits (changes still refused); every case was followed by a successful
change or hold. In the owner's procedure path (procedure harness), the `adm-hold` block as printed, with the run's real epoch and boot,
refused the printed back-out (exit 1, epoch identical, `refused-changes=1`), the back-out then passed after release, and a hold on
the old epoch was VOID.

**Residuals and the boundary left to Stu.** (1) An access change made outside `afldb-phase4.sh` takes no lock and writes no epoch;
the rule is that no access change is made while a hold is active, and one that is made or discovered is recorded with `invalidate`
after releasing the hold, which voids the GO; 4.4's owner checks remain the only detection (as in r10). (2) The release's P2–P5 run
from arm's session outside the hold's process tree: the bracket (`hold-status --hold-id` before P2 and after P5, same id) proves the
supported paths were locked out throughout, but the owner's ordering is attested, not enforced. Whether that is acceptable, or the
next release packet must check the hold itself, is Stu's decision (D3). No exclusive maintenance interval is recorded as approved.

## Time limits (expiry checks, separate from the epoch guarantee)

The hold and the access epoch carry the access-change guarantee; these limits only bound how old saved evidence may be. None of the
exact values rests on an owner decision or a measurement.

| Limit | Checker constant and rule | Origin | Status |
|---|---|---|---|
| 3 h | `MAXEV=10800`: the gate verdict at most 3 h after the OLDER of 4.4 and 4.5 | `89e09ba4` (r9 tested revision 2), answering R9-F-1, whose suggested fix asked for "within a few hours of the verdict rather than 24 h"; R9-F-11 changed which input is measured, not the value | **proposed default pending owner acceptance** |
| 1 h | `MAXCHK=3600`: the check at most 1 h after the verdict (workstation clock) | `89e09ba4`; R9-F-1 suggested "a short window (for example 2 h)"; 1 h was the coordinator's choice | **proposed default pending owner acceptance** |
| 10 min | `MAXCF=600`: the confirm call at most 10 min before the check | `67c80882` (r10 round 2, F1); the round-2 review recorded the gap after the confirm as residual R2-3, not the value | **proposed default pending owner acceptance** |
| 5 min | `SKEW=300`: a verdict or confirm more than 5 min ahead of the workstation clock is refused | `89e09ba4`; no source | **proposed default pending owner acceptance** |

## Case 4 (r11 part). Installation instructions as printed

OWNER-PROCEDURE §A holds the 16 active blocks; §0, 3.8, 3.13, the Phase 1 `ADM`, the release RUNBOOK (G0 row, row H, §4.1a,
Step 4) and the R6 plan (A-2, A-4r7, NG-PRE, E-1, the installation note) point at them, and every superseded revision and digest is
kept only as struck history. `ws-vars` defines `R7`–`R11` before any use. **Printed-command rehearsal** (`printed/pc-run.sh`,
blocks extracted with `git show <doc-rev>:`, run from a fresh disposable HOME and clone under `set -u`, only input lines replaced,
`ADM` the one documented stand-in into a disposable DEV container): the correct export passes every block; an altered stage tar
STOPs at `adm-stage` (nothing installed); an altered export STOPs at `ws-v7` (`V7` and `PINREV` unset); an altered packet STOPs at
`ws-stage` or `adm-verify-stage`; superseded r10 pins STOP at `ws-stage` or `adm-stage`; the static scan of all active blocks finds
no superseded value and no undeclared variable. A copy whose two variable blocks are both stale cannot detect itself (only the
reviewed pin table and the static scan protect against that). Round 1 (`final1`, doc `8434f2e6`): PASS; round 2: see Result.

## Independent review (round 1 head 8434f2e6) and round 2 dispositions

Full text: [INDEPENDENT-REVIEW-R11.md](INDEPENDENT-REVIEW-R11.md). The reviewer could not make a stale or edited r11 checker say GO,
and serialised both hold orderings itself on DEV (60-round race, 0 violations).

| Finding | Disposition (round 2, tested `fc00ac53`) |
|---|---|
| F1 MED: the checker did not bind the export that ran the wrapper | fixed: part (g) requires the `$R7/verify` tree at `--pin-rev` to equal HEAD's (`failed=pin`); suite w1/w1c/w2, rehearsal W1/W1c |
| F2 MED: the R6 plan still gave r10 pins and calls without `--known-hosts` | fixed: A-2, A-4r7, the installation note and the pin paragraph point at the §A blocks; r10 values struck |
| F3 MED: NG-PRE not runnable as printed | fixed: block `ws-gate-ngpre` (the seven A-2 arguments as inputs) and `ws-accept` with input `GATE=` |
| F4 MED: `ADM` needed the default known_hosts and an unnamed alias | fixed: `ADM` is defined by `ws-kh` on the dedicated `$KH` and `PROD_ADDR`; `ws-kh` runs right after `ws-vars` |
| F5 MED: README placeholders; the PASS printed run not at the reviewed head | fixed: README filled; printed run repeated at the round-2 pin commit |
| F6, F7, F9 LOW (hold trusts typed values; ends at end of input; hung hold) | documented under `adm-hold` (interactive terminal only; type E/B only from the fresh GO line; release or `kill <pid>`) |
| F10 LOW: empty `GIT_SSL_NO_VERIFY=`, CA overrides | fixed: refused when set at all, and `GIT_SSL_CAINFO`/`GIT_SSL_CAPATH` refused; suite t1–t3 |
| F11 LOW: `q-enrol` ran after its own STOP; `ws-kh` emptied `$KH` | fixed: one chained line; `ws-kh` creates `$KH` only when absent and otherwise checks production's key |
| F12 LOW: squash or rebase would orphan `REV` | D1 now says merge commit |
| F13 LOW: "immediately" vs one minute between connections | `sleep 61` in the gate blocks; confirm at most 10 min before `ws-accept` |
| F14 LOW: E-1 and row H lacked the integrity check | added |
| F15 LOW: unprinted inputs | verify key generation, the `afldb` alias and `PROD_ADDR` source stated; `ws-sendkey` STOPs without the key |
| F16–F18 INFO (pre-r11 checker, tag protection, dated window) | in the residuals of case 2a, D1 and the unchanged decisions |
| F19 INFO: 3 h / 1 h unlabelled in two rows | labelled |

The `r10-suite-unchanged-rerun-summary.txt` in `accept/evidence/` was made against the round-1 checker (`842c3812`) and is kept as
that round's record.

**Remaining LOW notes on blocks that contact production (read, not run).** If the first production enrolment in `ws-kh` STOPs, `$KH`
is left empty and every later `ws-kh` STOPs at the key check: delete the empty `$KH` and run `ws-kh` again. In `ws-gate-ngpre`, the
inputs `R4`, `TUESDAY` and `ATTESTED` carry their `r4:`, `tue:` and `inv:` prefixes exactly as the R6 plan prints them. In `ws-accept`, a
`release-g0` run after a `ws-v7` STOP passes an empty `--pin-rev`, which the checker refuses.

## Decisions only Stu can make

* **D1.** Merge PR 5 (after Astra's verdict) and set the review record `refs/tags/afldb-gate-reviewed` on the reviewed `main` commit.
  Until then every production acceptance is `failed=authority`, by design. Merge with a merge commit (not squash or rebase), so the
  tested revision `REV` and the pin commit stay reachable from `main` (a fresh clone otherwise STOPs at 2.1.1). Recommended with it:
  GitHub protection for the tag and for `main`, since whoever can move either controls acceptance; any later unreviewed push to
  `main` blocks every acceptance until the tag is moved after review.
* **D2.** Accept or change the four time limits above (all proposed defaults).
* **D3.** Whether the hold bracket is acceptable for the release's arm-run P2–P5, or the next release packet must check the hold
  itself (a new packet and review). Not recorded as approved.
* Unchanged from r10 and earlier: Phase 4 approval itself, qualifying an independent off-host endpoint, re-dating the 24–29 Nov
  window before any real use (F3), and the owner's "before P4" ruling. R6 remains NO-GO.
