# R6 r11: Astra's open cases 2 and 3 on draft PR 5 (29 November 2026)

**Status: PROPOSED. Nothing installed. Production was not contacted. No live permission, account, key, endpoint or tag was
changed. R6 stays NO-GO. PR 5 stays draft and unmerged.** Cases 1 (receipt) and 4 (Phase 4 selection and recovery) were closed at
r10; their evidence is reused where their implementation and callers did not change (see Verification). Historical sitting artefacts
and the r7–r10 evidence are unchanged; r11 adds files and amends the operator documents in place, each amendment labelled r11.

@@RESULTS@@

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
ancestor of the record. 15 runs, all as expected. The r11 suite (106 cases: the 76 r10 cases plus 30 for part (i)) passes; production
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

@@CASE4@@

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
