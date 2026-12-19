<!-- DOC: ISSUE-388 P6 final design-readiness decision of the owner, 19 Dec 2026 -->
<!-- UPDATED: 2026-12-19 -->
# ISSUE-388 P6: final design-readiness decision (19 December 2026)

Recorded by the main session from the owner's message. Wording kept as given.

## Owner decision (verbatim)

> I approve Stats Desk as READY.
>
> The signed-in DEV preview passed:
> - All 222 measured rows match the accepted C1 reference.
> - Edge shading verified at 1024px and 360px, including dark mode.
> - No text cut-off under weak shading.
> - Preview suite 8/8 and sign-out 1/1 passed.
> - No new MEDIUM or higher findings.
> - Admin 21 deactivated and independently verified disabled, with zero active or unrevoked sessions.
>
> The five remaining faint-shade cases are accepted as documented LOW findings. No further remediation is authorised for these cases.
>
> Record the final design-readiness decisions:
>
> - Footy Record: READY
> - Club Archive: READY
> - Stats Desk: READY
> - Classic: LIVE
>
> Do not switch any design to LIVE. Classic must remain the only LIVE design.

The owner's message also limited this step to records: no application code or CSS, no remediation, no deployment, no production
change, no change of the live design setting, no reactivation of admin 21, no deletion of evidence, no unrelated file, no attempt
on unrelated test failures; no commit or push before the proposed file changes are reported.

## The decisions, READY kept apart from LIVE

| Design | Readiness decision (owner) | Live on DEV | Live in production | `SITE_DESIGN_READINESS` in code (19 Dec) |
|---|---|---|---|---|
| Classic | always ready | **LIVE** (the only live design) | **LIVE** | `true` |
| Footy Record | **READY** (approved 18 Dec, checkpoint 4; final 19 Dec) | not live | not live | `false` |
| Club Archive | **READY** (approved 18 Dec, checkpoint 4; final 19 Dec) | not live | not live | `false` |
| Stats Desk | **READY** (conditional 18 Dec; condition met, approved 19 Dec) | not live | not live | `false` |

READY means a design may be chosen for a release. It does not make a design live. No design was switched live, and the stored
selection on `afldb_dev` is `site.frontend_design` = "classic" (read-only check 2026-12-19T01:19:37Z, last set 14 Dec by the owner's
account).

**This decision is readiness condition (4) of issue plan 3.3 for each design.** The code constant `SITE_DESIGN_READINESS`
(`src/lib/site-design-names.ts:35`) still reads `false` for all three designs: plan 3.3 and execution plan 9.1 make the flag change
a separate reviewed change (the one constant and the two test files, PR, merge, DEV deploy; no live effect). That change is not
made here: this step is records only.

## Evidence the decision rests on

- Stats Desk condition: C1 merged (PR #76, `origin/main` `8cac2953`) and deployed to DEV (`8cac2953a4a6-lGt3nUklaZtsbW2xsln5s`,
  `p6/results/c1dev-*`); signed-in preview on DEV `p6/results/c1dev-sd-preview-20261219/README.md`; screenshots
  `reports/ui-evidence/2026-12-19-issue388-p6-c1-dev/sd-preview/` (gitignored).
- Admin 21: deactivated by the owner at 2026-12-19T01:22:02.381Z; census after-deactivation PASS at 01:22:25Z
  (`p6/results/c1dev-sd-preview-20261219/admin21-census-after-deactivation-012225.json`).
- Accepted LOW: L-C1-01, the five faint-shade cases (padding only, no text cut): `/seasons/2010` Elimination Final at 1024
  (3 px; shade 25 light, 23 dark), `/matches/16491` periods at 1024 (2 px; 8 light, 8 dark), `/records/most-goals-in-a-season`
  season leaders at 1024 dark (4 px; 39). No further remediation is authorised for them.
- Footy Record and Club Archive: fourth checkpoint `p6/OWNER-DECISIONS-20261218-CHECKPOINT4.md`; their packets in
  `p6/OWNER-CHECKPOINT-S7c-20261218.md`.
