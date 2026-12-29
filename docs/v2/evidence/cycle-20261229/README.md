# 29 December review

**Corrected and completed on 30 December, see [the later record](../cycle-20261230/README.md).** The seeded profile has since passed, all eleven profiles are verified and the DEV release took place. This page left out that eight of the 24 files finished in the second seeded attempt were marked as failed. The tables below show the state of 29 December.

## Recovery and publication

The transfer helper now refuses an oversized dump, a second writer and an incomplete batch. The [acceptance procedure](../../../../tools/maintenance/bounded-pull.md) requires proof of the storage boundary before installation. The final synthetic test had 36 passes and no failures. The previous checks for receipts, retention and restore remain separate. A downloaded file alone cannot establish the release gate. No installation or policy decision occurred.

The [publication check](../../../development/publication.md) found its own example during preparation. The first version of the detector checked only the first environment mentioned on a line. Independent review found a second mention could be missed. The final synthetic examples include changed proposal text, removed additions, identity, evidence and repeated environments. The command complements the identity check. Every proposed update needs the exact text and revision checked before publication. Existing records need separate approval.

## Registrations and settled results

A player created manually without a draft selection can now receive a published profile through the existing attachment action. Attaching an identity requires the existing draft permission. The edit uses the player lock, an active identity override and an audit record. One of two competing requests succeeded. No attachment can substitute for deciding whether the person is correct. See the [operator procedure](../../../player-identity-review.md).

The proposed confirmation rule remains pending. Summing the final all-seasons block of the [prior replay](../cycle-20261228/332/replay-seasons.txt) gives 1,344 first appearances over 15 seasons. Each year reconciles. There were 1,210 registrations offered, 134 manual cases and zero observed wrong offers. The list approach required 588 submissions across those seasons, compared with 2,688 for the evidence-only option and 3,018 previously. An average of 39.2 is a historical workload estimate. The first season of use still needs staffed review. Earlier seasons lack independent provider snapshots. The linked-name comparison uses the club feed and registered display name. Sixteen of the 723 previously linked identities already had a full-name discrepancy. None differed in surname. Repeated variants can therefore yield further notices. Warnings go to the operator log and preserve the batch outcome.

## Imports

The old selection lookup crossed the database boundary once per person. The new query keeps an ordinal per selection and unions direct names and aliases before checking season and club. It leaves every manual decision and duplicate check in the original decision loop. For each size, the benchmark compared three samples of each implementation on the same read-only snapshot. Times are median seconds for lookups only.

| Selections | Previous | Batched |
| ---: | ---: | ---: |
| 82 | 15.1151 | 0.0152 |
| 165 | 30.4237 | 0.0262 |
| 330 | 61.3483 | 0.3974 |

The prepared records matched for each sample. On a disposable copy the full write preserved all 330 material rows including 329 assigned and one still unresolved. Comparison excluded generated identifiers, batch stamps and timestamps. The birth-date check now checks the exact player, date and evidence source of every planned fill and refuses missed writes. An unrelated manually recorded date survives. The clean rebuild continues to enforce its pinned global counts.

## Browser evidence

The two earlier traces stopped at different actions. The first reached the assertion after clearing the era. The second resolved the decade link within about 0.1 seconds and waited for actionability. A snapshot or continued script activity does not establish compositor progress. A single sentence about the cause would overstate the evidence.

The original case passed 30 consecutive desktop executions with one worker, retries disabled and the original limits. Five more passed during the importer benchmark. Neither run matched the peak load in both earlier failures. These are baseline observations. Keep ISSUE-451 open until an explanation and a verified correction are available.


## Consolidated validation

The four engineering merges were #193, #194, #195 and #196. The clean checkout at `846d8e740` supplied the application, tests and dependency lock. The correction changes the two promotion references in [the stage map](../../architecture.md) to the export lines 154 and 419. Regenerating the table in a separate Linux checkout produced the same Git blob as the proposed table. The stage check passed. [PR #197](https://github.com/stuv1983/afldb/pull/197) merged as `bc0597712`. Its tree matches the reviewed head and its only change from `846d8e740` is the stage table. All four designs, accessibility runs and isolated restart transitions used the application tree retained by #197. The runner evaluates each integration profile against the same application tree.

| Suite | Revision | Passed | Failed | Skipped | Exit | Verdict | Evidence |
| --- | --- | ---: | ---: | ---: | ---: | --- | --- |
| Type check | 846d8e740 | n/a | 0 | n/a | 0 | Pass | gate.exit |
| Lint | 846d8e740 | n/a | 0 | n/a | 0 | Pass | gate.exit |
| Database-free original | 846d8e740 | 15586 | 1 | 24 | 1 | Stale stage map | unit.log |
| Acquisition pipeline with regenerated table | 846d8e740 with the regenerated table from #197 | 24 | 0 | 0 | 0 | Pass | doc-pipeline.log |
| Four browser designs | 846d8e740 | 764 | 0 | 12 | 0 | Pass | all-designs.log |
| Four accessibility suites | 846d8e740 | 332 | 0 | 0 | 0 | Pass | all-designs.log |
| Isolated restarts | 846d8e740 | 8 | 0 | 0 | 0 | Pass | restart-check.log |
| Integration first invocation | 846d8e740 | 4071 | 0 | 5 | 143 | Interrupted after one verified profile | original summary |
| Stage map check | 846d8e740 with the regenerated table from #197 | 1 | 0 | 0 | 0 | Pass | doc-stage.log |
| ISSUE-451 controlled | Earlier desktop build, pin unconfirmed | 30 | 0 | 0 | 0 | Baseline | controlled.log |
| ISSUE-451 with benchmark | Earlier desktop build, pin unconfirmed | 5 | 0 | 0 | 0 | Baseline | loaded.log |
| Integration resume | 846d8e740 | 4071 | 0 | 5 | 143 | Interrupted in seeded again | resume.log |
| Integration selection before interpreter recovery | 846d8e740 | 4221 | 0 | 5 | 1 | Phase B failed before assertions | others.log |
| Selected integration result | 846d8e740 | 4232 | 0 | 5 | 3 | Partial, 10 of 11 verified | phase-recovery.log |
| DEV acceptance and restart | Pending | — | — | — | — | Held | Deployment gate |

Counts describe each execution. The focused check covers the sole failing assertion and overlaps the original run. The database-free command retains exit 1. Each design passed 191 journeys and skipped three. Accessibility passed 83 per design. The isolated restart checks used a disposable service. ISSUE-446 still needs the journal from the next DEV restart showing all workers stopped, no replacement scheduled during shutdown and no old build returning.

The first integration process received SIGTERM 7,202 seconds after launch with a 7,200-second budget. The accessible kernel log showed no memory kill around termination. Timeout is the likely explanation. The sender is unconfirmed. The wrapper returned zero but the summary recorded interruption. The runner verified the original full-data report against the clean revision, manifest and prepared database identities before reuse. The interrupted seeded attempt lacks a report. The first invocation stopped before the other nine profiles. The second attempt uses the runner's normal isolation and original limits. Restricted logs stay outside the repository.

## Release decision

ISSUE-451 remains open. On 28 December one trace stalled after clearing the era and another stalled before clicking the decade. Both lost about ten seconds of frames. A process occupied one core during both failures and during successful tests. The controls changed both host load and process state. The five benchmark passes started and ended with one-minute load averages of 1.36 and 2.37. Neither endpoint reproduces the earlier peaks. The risk is a further delayed interaction or a failed browser gate. Visitor impact remains unknown.

Independent review supports one reversible DEV release only if the owner explicitly waives the cause requirement and every other gate passes. Capture a trace and process timing on recurrence. The initial DEV assessment at `bc0597712` returned 41. The database had 120 applied migrations with matching names and checksums. The approved transition was 120 to 120. The existing release passed verification and the job check was clear at that instant. The assessment lacked an approval window and a verified backup. Reassess the final pin with a fresh restore proof, rollback evidence, Classic and a clear maintenance window before deployment. DEV acceptance and ISSUE-446 remain outstanding.

The owner still needs to decide the registration rule, the attended correction procedure and the recovery policy. No new production action or backup installation forms part of this record.

## Integration evidence

The private run directory holds a separate result for every profile. The table gives passed, failed, skipped and child exit at the application revision above. The runner checked each reused report against the revision, clean tree, manifest and prepared base. A second check matched the report digests and Vitest counters. Each profile result below lives under its named directory in the retained matrix. The initial summary and the two interrupted logs are archived separately because the final selection excluded seeded. Profile totals count each verified report once. Exit 3 is the selected command's partial verdict. The full command requires all eleven profiles with exit zero.

| Profile | Passed | Failed | Skipped | Exit | Verdict | Evidence |
| --- | ---: | ---: | ---: | ---: | --- | --- |
| tier-p | 4071 | 0 | 5 | 0 | Verified | Original report, revalidated |
| seeded | — | — | — | 143 | Interrupted twice, 8 of 24 finished files failed in the second | Both attempt logs and interrupted summaries |
| schema-only | 29 | 0 | 0 | 0 | Verified | Profile result |
| od5 | 81 | 0 | 0 | 0 | Verified | Profile result |
| brownlow-pending-populated | 4 | 0 | 0 | 0 | Verified | Profile result |
| brownlow-policy | 8 | 0 | 0 | 0 | Verified | Profile result |
| brownlow-eligibility | 3 | 0 | 0 | 0 | Verified | Profile result |
| import-role-match-lock | 1 | 0 | 0 | 0 | Verified | Profile result |
| promotion-receipts | 7 | 0 | 0 | 0 | Verified | Profile result |
| populated-lifecycle | 17 | 0 | 0 | 0 | Verified | Profile result |
| settle-promotion-phase-b | 11 | 0 | 0 | 0 | Verified | Second attempt and profile result |

The second invocation ran detached. Its two-hour limit returned 124 and the runner recorded SIGTERM and exit 143 after cleanup. The first invocation took almost exactly the same time and recorded the same signal. Each wrapper status is separate from the runner verdict. The runner created a new database for the resumed suite from the verified prepared base. The second seeded attempt recorded only 24 file headings out of 100 and produced no JSON report. Eight of the 24 were marked as failed (added on 30 December; [list and cause](../cycle-20261230/README.md)). No count from it contributes to the totals. Host I/O pressure was elevated throughout much of the attempt. Its contribution to the slow run remains unquantified.

The lock refused an early selection while the interrupted runner cleaned up. Once it released the lock the remaining profiles ran. Phase B used the system interpreter because the validation checkout lacked its local Python environment. The reference loader refused to start. Matching pinned requirements and the existing cycle environment supplied the missing dependency. The rerun used a fresh private cluster, which the script removed after use. The remaining integration work requires a complete seeded execution from a clean isolated copy within the original limits and a full runner verdict using verified reports. Preserve each prior attempt and finish that gate before release.

## Retained work and ownership

The proposal and evidence scans cover this change. The recovery preparation remains a fixture exercise. Installation, independent storage limits and the remaining acceptance tests stay with ISSUE-352. ISSUE-351 still needs a replacement review package after the preparation tool changed. No external handoff has occurred. Existing owner decisions and private records stay with their respective custodians.

The isolated checkout, logs, generated inputs and recovery checksums remain available for resumption. The runner released its lock with an empty profile database ledger. The isolated tool removed the marked inactive test copy identified by the first summary. An unmarked copy from the second interruption remains quarantined in the test workspace. Its origin marker is missing, so it requires separate ownership verification before cleanup. The temporary service checks are separate from DEV acceptance. No application release, rollback or live backup change took place.
