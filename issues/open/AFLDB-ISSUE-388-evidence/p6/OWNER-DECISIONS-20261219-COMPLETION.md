<!-- DOC: ISSUE-388 P6 owner consolidated completion authorisation of 19 Dec 2026 (verbatim) -->
<!-- UPDATED: 2026-12-19 -->
# ISSUE-388 P6: owner's consolidated completion authorisation (19 December 2026)

Recorded by the main session from the owner's message of 19 Dec 2026 (received after PR #77 was merged and after the three
proposals `READINESS-ASSESSMENT-20261219.md`, `PROPOSAL-ALT-LIVE-SWITCH-CRITERION-20261219.md` and `CLEANUP-INVENTORY-20261219.md`
were written). The message is reproduced below without change. It is a **current** owner decision of 19 Dec 2026. It is not a
verbatim copy of any earlier checkpoint and must not be read as one (see its section 4).

How the earlier records relate to it:

- The three proposals above are kept unchanged as written before this decision. Their findings (RA-01 to RA-14, LA1-LA6 as
  proposed, A1-D6) are the **original assessment**. What was done about them after this decision is recorded separately, in the
  completion records of this run, never by editing the proposals.
- The owner's third-checkpoint decision (18 Dec evening: Footy Record READY, Club Archive READY, Stats Desk HOLD) has no verbatim
  record of its own (RA-03). It survives only as quoted in `OWNER-DECISIONS-20261218-CHECKPOINT4.md` and the issue plan. That
  limitation stands; this message does not recover it.

## Owner message (verbatim)

> Continue AFLDB-ISSUE-388 P6 through to completion.
>
> This is my consolidated owner approval for the following work. Execute
> the approved stages consecutively without stopping for another approval
> between routine steps.
>
> The objective is to complete P6 efficiently, resolve outstanding
> readiness findings, mark all three designs READY where supported by
> evidence, retain Classic as the only LIVE design, complete cleanup and
> merge the final records.
>
> Do not expand into P7 or unrelated work.
>
> AUTHORISATION
>
> I explicitly authorise the scoped shell commands, Git operations,
> GitHub operations, SSH, Playwright, builds, tests, read-only DEV
> database queries, disposable test environments, code changes,
> documentation changes, PR creation, merging, DEV deployment and
> cleanup required below.
>
> Follow existing repository safety requirements and approved release
> procedures.
>
> Production access and production changes are explicitly prohibited.
>
> Do not enable admin 21, reset credentials, create administrator accounts
> or change the stored design selection.
>
> Do not activate any non-Classic design on the shared DEV service.
>
> 1. PRESERVE THE CURRENT WORK
>
> Confirm PR #77 remains merged and establish the current repository,
> branch, worktree and DEV state.
>
> Preserve and commit the three existing documents:
>
> - READINESS-ASSESSMENT-20261219.md
> - PROPOSAL-ALT-LIVE-SWITCH-CRITERION-20261219.md
> - CLEANUP-INVENTORY-20261219.md
>
> Check that they contain no credentials, private connection strings,
> sensitive environment values or inappropriate personal information.
>
> Record the owner decisions in this prompt accurately. Preserve the
> original assessment and distinguish its findings from subsequent
> remediation.
>
> 2. RA-01 — FOOTY RECORD AND CLUB ARCHIVE
>
> Do not accept RA-01 as an outstanding exception.
>
> Apply the equivalent of the final Stats Desk C1 measurement and
> visual-validation methodology to Footy Record and Club Archive.
>
> Cover the applicable routes, table types, supported viewport widths,
> light and dark modes, and horizontal scrolling positions.
>
> Specifically establish whether:
>
> - Text is obscured by scroll-edge shading.
> - Meaningful content is clipped.
> - Overflow indicators remain visible.
> - First and last columns are readable.
> - Interactive elements remain accessible.
> - Any apparent obstruction affects padding only.
>
> Reuse existing evidence, private builds and measurement tooling where
> their applicability can be established.
>
> If defects are confirmed, I authorise the necessary scoped fixes across
> both designs, including directly implicated shared components and CSS.
>
> Do not mechanically apply the Stats Desk fix where a different solution
> is justified.
>
> Batch related fixes together and validate them together. Do not require
> a separate approval, build and deployment cycle for every individual
> finding.
>
> Add appropriate regression coverage using existing test suites.
>
> A design must remain unready if a material defect cannot be resolved
> and verified.
>
> 3. RA-02 — READINESS TESTS
>
> I approve the additional test-only commit.
>
> Update tests/admin-settings-actions.test.ts, tests/site-design.test.ts
> and any directly affected existing tests so that readiness changes do
> not invalidate their assumptions.
>
> Preserve meaningful coverage proving that:
>
> - Unready designs cannot be selected.
> - Invalid designs are refused.
> - Ready designs are selectable through authorised paths.
> - Preview behaviour remains isolated.
> - Release and deployment acceptance safeguards remain effective.
> - Classic remains the default and existing live selection.
>
> Use controlled fixtures or mocks where appropriate.
>
> Do not weaken assertions, remove coverage, introduce unnecessary
> production logic or permanently retain an unready design solely to
> satisfy a test.
>
> Commit the test changes separately before changing readiness flags.
>
> 4. RA-03 — FINAL READINESS PACKETS
>
> Produce a concise final readiness packet for each design:
>
> - Footy Record
> - Stats Desk
> - Club Archive
>
> Each packet must identify:
>
> - Exact application revision assessed.
> - Applicable P6 exit criteria.
> - Final validation evidence.
> - Remaining findings by identifier and severity.
> - Accepted exceptions and their authority.
> - Any evidence reused and why it remains valid.
> - Final READY or HOLD recommendation.
> - Outstanding conditions before future LIVE activation.
>
> I accept the existing five faint-shade cases, the four additional
> padding-only tables and L-C1-02 provided the evidence confirms that
> only decorative shading or empty padding is affected and there is no
> loss of readable information, functionality or accessibility.
>
> I also accept the existing documented 50 LOW and four INFO findings
> as a group, conditional on review confirming that their descriptions
> remain accurate, their severity remains appropriate and none represents
> actual content loss, broken functionality, data integrity, security or
> material accessibility impairment.
>
> Enumerate their exact identifiers in the owner decision record.
>
> Do not attribute historical agent decisions to me retrospectively.
> Record this as a new owner acceptance based on the stated conditions.
>
> Where historical wording from the third checkpoint cannot be recovered,
> record that limitation honestly. This prompt provides a current decision
> and must not be represented as a verbatim historical decision.
>
> Resolve material findings discovered during this review within the
> approved scope.
>
> 5. RA-04 — CURRENT LIVE-PATH VALIDATION
>
> Re-run the existing per-design site-design, served-design and caching
> checks against the final applicable application code.
>
> Use isolated, loopback-only builds on the DEV host.
>
> Verify the rendered design identity, caching behaviour, preview
> isolation and relevant existing safeguards.
>
> Establish whether any changes since 1c01a541 invalidate earlier
> evidence.
>
> Do not rely on the older result where current verification is practical.
>
> 6. READINESS FLAGS
>
> I approve changing the readiness flags to READY for:
>
> - Stats Desk
> - Footy Record
> - Club Archive
>
> This approval is conditional on each design independently satisfying
> its applicable readiness requirements.
>
> Make one readiness commit per design, as proposed in the assessment.
>
> Do not change the stored design setting, default design, deployment
> acceptance requirements or LIVE activation behaviour.
>
> If one design remains blocked, complete the other eligible designs and
> continue all independent work.
>
> Run the appropriate focused regression tests and final combined
> validation against the resulting revision.
>
> Avoid repeating expensive validation that remains demonstrably valid.
>
> 7. ALTERNATIVE LIVE-SWITCH CRITERION
>
> I approve Option A, LA1-LA6, with the following explicit amendment
> to LA6.
>
> LA6 permits the owner-approved readiness flag changes and their
> deployment to DEV while prohibiting changes to the stored design
> selection, activation of a non-Classic design on the shared DEV
> service and any production access or changes.
>
> My owner decision is:
>
> "I do not authorise Footy Record, Stats Desk or Club Archive to become
> LIVE on the shared DEV service or in production during P6. I approve
> the amended Option A alternative live-switch exit criterion. Classic
> must remain the only LIVE design. READY status is authorised separately
> for each design that satisfies its readiness requirements."
>
> Record this decision verbatim.
>
> Complete LA1-LA6, including the focused release and deployment
> acceptance-gate tests.
>
> Update the P6 plan, phase table, exit wording and associated tracking
> to reflect this approved amendment.
>
> Retain the following mandatory future condition:
>
> Before any non-Classic design becomes LIVE anywhere, perform the full
> approved DEV switch-and-restore sequence through the real deployment
> route under separate owner authorisation.
>
> Do not claim that isolated testing proves the real shared-service
> deployment switch occurred.
>
> 8. REVIEW, MERGE AND DEV DEPLOYMENT
>
> Review the combined change set for correctness and regressions.
>
> Resolve material findings within scope.
>
> Commit and push the approved changes, create the appropriate PR,
> verify its contents and reviewed head, and merge it into main once
> the applicable checks pass.
>
> Do not rely on the absence of GitHub CI as evidence of validation.
>
> I authorise one consolidated normal DEV deployment of the final
> approved application revision using the established release tooling.
>
> Use the existing backup, rollback, release identity and health gates.
>
> Do not bypass safeguards or provide a non-Classic design-switch
> acceptance flag.
>
> After deployment verify:
>
> - Expected deployed commit and release identity.
> - All four DEV workers serve Classic.
> - Stored design setting remains classic.
> - Approved readiness flags have the intended values.
> - Health checks pass.
> - Existing release safeguards remain intact.
> - No unexpected administrative or database changes occurred.
>
> If deployment fails, follow the established recovery procedure.
>
> 9. CLEANUP
>
> I approve the staged cleanup described in
> CLEANUP-INVENTORY-20261219.md subject to the following conditions.
>
> First preserve all required evidence, logs, measurements and reports.
> Sanitise retained evidence and verify its completeness.
>
> For A1-A11:
>
> - Remove obsolete ISSUE-388 disposable workspaces when their evidence
>   is preserved and they are no longer needed.
> - Retain final builds until readiness and LA2 validation are complete.
> - Retain the C1 DEV workspace and evidence kit until the exit census
>   is complete.
> - Remove remaining disposable workspaces after their dependencies
>   are satisfied.
>
> Before each removal verify the exact resolved path, inventory identity,
> ownership, lack of active consumers and absence of dependencies on
> the running service.
>
> Do not archive credentials, .env files or disposable database copies.
>
> For B1-B5:
>
> - Retain B1 and any newer backup required by the final deployment.
> - Remove B2-B5 only after P6 closure conditions are met and a current
>   verified recovery backup remains available.
>
> Do not remove release-tool-managed releases, current, previous,
> active services or unrelated workspaces.
>
> For workstation evidence:
>
> - Archive the ISSUE-388 screenshots and required agent return records
>   before removing their containing worktree.
> - Verify archive integrity and completeness.
> - Exclude credentials and sensitive environment material.
> - Preserve the archive outside the disposable worktree in an
>   appropriate retained location.
> - Remove obsolete originals only after successful archive verification.
>
> After the final records PR is merged, remove the completed P6 branch
> and disposable worktree where safe.
>
> Do not discard unrelated or uncommitted user work.
>
> Report actual storage reclaimed.
>
> 10. FINAL RECORDS AND CLOSURE
>
> Update as applicable:
>
> - issues/open/AFLDB-ISSUE-388.md
> - issues.md
> - IssuesIndex.md
> - CHANGELOG.md
> - P6 evidence and decision records
> - Relevant handoff documentation
>
> Record final readiness decisions, RA-01 through RA-04 dispositions,
> LA1-LA6 evidence, deployment identity, cleanup results and the future
> real live-switch requirement.
>
> Commit, push, open and merge the final records PR after verification.
>
> Mark P6 complete only when its amended exit criteria are genuinely
> satisfied.
>
> Do not close the overall ISSUE-388 if later phases remain outstanding.
>
> Do not begin the next phase.
>
> 11. EXECUTION EFFICIENCY
>
> We have spent too long addressing individual findings through
> separate approval cycles.
>
> Work through this authorisation continuously.
>
> - Batch related fixes.
> - Reuse valid evidence.
> - Run focused checks before broad checks.
> - Consolidate builds and deployment.
> - Avoid unnecessary repeated investigations.
> - Avoid unnecessary documentation-only review cycles.
> - Do not stop after writing a proposal when implementation is already
>   authorised.
> - Do not stop merely because a routine next step requires SSH, Git,
>   Playwright, testing, a commit, push, merge or approved DEV deployment.
>
> Only stop for a genuine unresolved blocker, a material contradiction
> with the approved plan, an action outside this authorisation, an
> unacceptable operational risk or a decision requiring new owner input.
>
> Continue independent authorised work wherever possible.
>
> 12. FINAL REPORT
>
> Provide one concise completion report containing:
>
> - PR numbers, commit hashes and merge status.
> - Final READY and LIVE status for each design.
> - RA-01 through RA-04 results.
> - LA1 through LA6 results.
> - Validation totals and outstanding findings.
> - DEV release identity and four-worker verification.
> - Backup and rollback status.
> - Cleanup completed and storage reclaimed.
> - Evidence archive location and verification.
> - Confirmation that production was untouched.
> - Confirmation of admin 21 status where safely verifiable.
> - P6 exit verdict.
> - Remaining ISSUE-388 phases or genuine blockers.
>
> Begin now.

## The live-switch decision, quoted on its own (section 7, as the owner asked)

> "I do not authorise Footy Record, Stats Desk or Club Archive to become LIVE on the shared DEV service or in production during
> P6. I approve the amended Option A alternative live-switch exit criterion. Classic must remain the only LIVE design. READY
> status is authorised separately for each design that satisfies its readiness requirements."

## Owner acceptances made by this message (new, 19 Dec 2026; conditional)

These are new acceptances by the owner, made on 19 Dec 2026 subject to the stated conditions. They are not historical decisions
and do not ratify, after the event, the "ACCEPTED" marks an orchestrator wrote in `DISPOSITIONS-20261217.md`. Whether each
condition is met, and the exact identifiers covered, are recorded in the completion records of this run (section "Owner
acceptance enumeration" of the final readiness packets).

| Acceptance | Condition (owner's wording, section 4) |
|---|---|
| The five faint-shade cases (L-C1-01), the four additional padding-only tables (RA-06) and L-C1-02 (RA-07) | "provided the evidence confirms that only decorative shading or empty padding is affected and there is no loss of readable information, functionality or accessibility" |
| The documented 50 LOW and four INFO findings, as a group | "conditional on review confirming that their descriptions remain accurate, their severity remains appropriate and none represents actual content loss, broken functionality, data integrity, security or material accessibility impairment" |
| RA-01 | **Not accepted as an exception**: Footy Record and Club Archive must be measured with the C1 method and fixed if defective |
