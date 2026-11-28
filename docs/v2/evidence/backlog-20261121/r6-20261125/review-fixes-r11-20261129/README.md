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

@@CASE2A@@

## Case 2b. Qualification from a fresh workstation

@@CASE2B@@

## Case 3. An access change after confirmation stops the use of GO

**Where GO is consumed.** Release G0 is consumed before release P2; the actions relying on it are P2–P4 (arm-run release scripts),
the owner's restart in [ADM-ROOT] and P5. R6 NG-PRE is consumed by the reboot E-1, typed by the owner in [ADM-ROOT]. In r10 both
followed a saved transcript and a confirm call, so a change between the check and the action was invisible.

**The mechanism.** One root lock, `/var/lib/afldb-access/lock`. `afldb-phase4.sh apply`, `backout` and `invalidate` take it
exclusively and without waiting as their first action, before any check, epoch write or change. The new `hold --epoch E --boot B`
takes the same lock, then compares the live epoch and boot with the GO line's `access-epoch=` and `boot=` while holding it.

@@CASE3@@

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
  Until then every production acceptance is `failed=authority`, by design.
* **D2.** Accept or change the four time limits above (all proposed defaults).
* **D3.** Whether the hold bracket is acceptable for the release's arm-run P2–P5, or the next release packet must check the hold
  itself (a new packet and review). Not recorded as approved.
* Unchanged from r10 and earlier: Phase 4 approval itself, qualifying an independent off-host endpoint, re-dating the 24–29 Nov
  window before any real use (F3), and the owner's "before P4" ruling. R6 remains NO-GO.
