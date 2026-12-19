# ISSUE-388 P6 — owner decisions on the S7 checkpoint (17 Dec 2026), verbatim, binding

Recorded by the main session on 17 Dec 2026 from the owner's message answering `OWNER-CHECKPOINT-S7-20261216.md` section 6
at records commit `93a7f82f`. The text between the rules is the owner's, unedited. Where it differs from
`OWNER-LAUNCH-20261215.md` or `OWNER-DECISIONS-20261215.md`, this later instruction governs.

---

Continue AFLDB-ISSUE-388 P6 from the S7 owner checkpoint
at records commit 93a7f82f.

I have reviewed the checkpoint and provide the following
individual owner decisions.

1. GATE A — A1 APPROVED

Reactivate Admin 21 separately for each required testing
window.

Keep the account disabled until the signed-in testing is
ready to commence.

I will perform the owner-controlled reactivation and
deactivation when requested.

Complete the established census, session revocation and
post-deactivation verification procedure for each window.

Continue independent work while Admin 21 remains disabled.

2. P1–P5 DEPENDENCY REMEDIATION — APPROVED

I authorise scoped remediation of all six findings listed
in section 4.4.

Footy Record:
- F-S7-01
- F-S7V-S03-1
- F-S7V-S07-1

Stats Desk:
- F-S7-01

Club Archive:
- F-S7-01
- F-S7V-S17-1
- F-S7V-S19-1
- F-S7V-S20-1

Also authorise remediation of F-S7-02, the existing Home
search placeholder clipping at 360px in Footy Record and
Stats Desk.

Apply the smallest maintainable design-scoped changes.

Verify the draft filter at 360, 390, 760, 761, 834 and
1440px, including every design-specific failure at 1440px.

Preserve Classic behaviour and existing functional
semantics.

Ensure:
- Complete statistical values remain accessible.
- Table scrolling is discoverable.
- Pinned columns preserve row identity.
- Interactive links are visually distinguishable.
- Badges and labels remain readable.
- Search placeholders fit the actual rendered text area.
- No regression to desktop, mobile or dark mode.

Do not resolve findings solely by lowering their severity.

Record the approved scope expansion in the execution plan
and issue records.

3. ISSUE-398 — COMPETITION-AWARE SEARCH APPROVED

Implement competition-aware header search across all three
designs on AFLW routes.

First verify the existing scope=aflw implementation used by
Classic /aflw and establish its supported behaviour.

Reuse the existing AFLW search contract wherever possible.

Requirements:
- AFLW pages submit searches with the correct AFLW scope.
- AFL pages retain their current AFL search behaviour.
- Verify suggestions, submitted searches, result navigation,
  empty results and competition-specific player identities
  wherever applicable.
- Preserve Classic behaviour.
- Do not silently return AFL results for an AFLW search.

This approval covers scoped header and existing search
contract integration.

If new search-engine functionality, database changes or
material parser modifications are required, report those
separately before expanding implementation.

Resolve ISSUE-398 only after appropriate verification.

4. ISSUE-399 — APPROVED

I confirm the amended E6 criterion is met based on the
recorded keyboard, pointer and Classic-equivalence evidence.

Retain ISSUE-399 for actual error recovery improvements
outside P6.

Do not mark the underlying recovery limitation resolved.

5. GATE R — FOOTY RECORD

Readiness approval withheld pending remediation and
revalidation.

6. GATE R — STATS DESK

Readiness approval withheld pending remediation and
revalidation, including F-S7-01.

7. GATE R — CLUB ARCHIVE

Readiness approval withheld pending remediation and
revalidation.

Regenerate each readiness packet after the approved fixes.

List every remaining exception individually with its ID,
severity, affected routes, user impact, evidence and
recommended disposition.

Do not infer acceptance of outstanding LOW findings.

8. HEALTH EVENTS 63–68 — KEEP

Retain all six historical health-event rows.

Preserve their documented attribution to the Classic
test run. Do not execute the guarded deletion.

BACKUPS

Retain both P5 and P6 verified backups until P6 closure.
Do not delete either under this approval.

ORCHESTRATOR COORDINATION

Before resuming, verify that no other orchestrator is
actively modifying the same worktree or DEV environment.

Establish a single active orchestrator with explicit
handover and ownership verification.

Review the previous overlap for conflicting edits,
duplicated commands, stale evidence or incomplete cleanup.

Do not repeat validated work unless the overlap materially
affected its validity.

VALIDATION AND CONTINUATION AUTHORITY

I authorise the scoped implementation, regression tests,
targeted rebuilds and captures, independent review, records
updates, push, PR creation, guarded merge and verified DEV
deployment of the approved remediation.

Keep Classic active on DEV.

Retain the established evidence carry-forward rules for
demonstrably unaffected areas.

Reconcile the screenshot coverage manifest after the new
captures and distinguish current, superseded and retained
evidence.

Verify Classic parity, backup integrity, rollback readiness,
worker identity, application health and test-data cleanup.

Maintain all previous P6 safety and acceptance requirements.

Continue autonomously through these approved stages.

Return at the next consolidated owner checkpoint with:

- Remediation results for every approved finding.
- ISSUE-398 implementation and validation results.
- Updated test and visual coverage counts.
- Remaining exceptions by design.
- Updated readiness packets.
- Admin 21 action when testing is ready.
- Confirmation of orchestrator ownership and cleanup.

No readiness switches are authorised yet.
No live switches are authorised.
Keep /beta Classic.
Do not touch production.

---

## Main-session notes (not the owner's words)

- Section 4.4 has six findings. F-S7-01 applies to three designs, so the list above has eight design entries. With F-S7-02
  in Footy Record and Stats Desk, that makes ten design-scoped items.
- Overlap review (17 Dec, main session, read-only): **no conflicting edit, no duplicated run, no stale evidence.**
  - Window: 16 Dec 10:39 AEDT (orchestrator 8 launched) to about 11:33 AEDT (orchestrator 7's work committed).
  - Orchestrator 8's brief-100 worker found the live writer and stopped before any host run or result write (return 101).
  - Only `AFLDB-ISSUE-388.md`, `p6/tools/run.sh`, `footy-record.css` and `site-design.test.ts` were changed by more than
    one commit between 08:40 and 13:05 AEDT; those commits are sequential.
  - The commit that finished the `s6a-r3-*` results (`be803966`) modified none of the result files committed at `745487d7`.
  - `sha256sum -c p6/SHA256SUMS`: no mismatch in 690 entries.
  - The code head of that window (`2f38db26`) was superseded; rule 8.3 was run again in full at `53a7bc7d` (returns 114,
    115), after the overlap. No validated work needs repeating.
- State at handover (17 Dec 07:42 AEDT):
  - No other Claude session on the workstation. No open SSH login on DEV other than the check itself.
  - No 389x listener, Playwright or Vitest process on DEV. DEV serves `220a585910d1-rUAFDM_qa3-SONpt-XGhN`.
  - Worktree clean except the untracked `.codex/`.
  - The Codex desktop app is running on the workstation. The main session did not inspect what it is working on.
  - Left over: the orphan P5 polling loop (pid 2285284, F-S6b-02). It only sleeps, and is left for the owner.
