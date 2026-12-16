<!-- DOC | Launch brief for the AFLDB-ISSUE-388 phase P6 launch review and execution -->
<!-- DOC DISCIPLINE | Soft ceiling: 500 lines. One topic per file; structure under ## headings.
     The DOC line above feeds `phaneslight doc-index`, keep it accurate; it is this file's line in _index.md.
     If this file exceeds the ceiling: split it into a same-named folder of focused topic files;
     carry both header lines into every part; update every inbound reference in the same change set;
     finish by running `phaneslight doc-index`.
     Consumers: NEVER bulk-read documentation folders, read _index.md first, load only what you need.
     Audit: `phaneslight doc-check`. -->
# AFLDB-ISSUE-388 P6 launch brief (rev 39 DRAFT, 15 Dec 2026)

Two parts: the self-contained brief for the independent launch review (`afldb-reviewer`), and the brief for the successor
orchestrator that executes P6 after the review passes. The owner's launch instructions are already given (verbatim in
`issues/open/AFLDB-ISSUE-388-evidence/p6/OWNER-LAUNCH-20261215.md`): command authority, admin 21, execution authority and
efficiency measures are decided; readiness and live switches need six separate approvals later.

## Part A: launch review brief (to paste to `afldb-reviewer`)

**Role.** You review a plan, not code. You may read the repository and write only the review artifact
`documentation/plans/PLAN-issue388-site-designs-REVIEW-p6.md` (already created; fill it). You run no command (CLAUDE.md
sections 9 and 12); you hold no DEV, database or Git capability. Grade findings CRIT / HIGH / MED / LOW / INFO on user impact
and plan correctness; give each a `file:line` anchor and a concrete amendment. Return a verdict: PASS, PASS-WITH-MED or
BLOCKED.

**Read (narrowly):** the plan `documentation/plans/PLAN-issue388-p6-execution.md` (all of it); the owner file above (all);
`issues/open/AFLDB-ISSUE-388.md` sections 3.2-3.5 (lines ~186-390), 3.6 (~391-434), section 4 row P6 (~520), 5.3-5.7
(~598-672), 6a-6 (~737, ~764), 7j rows R11-388-*, P5-E1-LAYOUT, F-M7-01, P5-EXIT-* and the resume point (~1063-1176);
`docs/aflw.md:55-141`; `docs/deployment.md:419-460`; the code the plan cites (`src/app/aflw/**/page.tsx`,
`src/app/about/page.tsx`, `src/app/privacy/page.tsx`, `src/app/not-found.tsx`, `src/app/error.tsx`, `src/app/layout.tsx`,
`src/lib/site-design-coverage.ts`, `src/lib/site-design-names.ts:35`, `src/components/site-design/club-archive/nav.ts:55-95`,
`tests/site-design.test.ts:880-960, 500-530, 2410-2550`). Use semble to enumerate where you need every instance.

**Check, at least:**

1. **Route inventory accuracy** (plan section 1): `/aflw` plus nine children, `/about`, `/privacy`; rendering modes (only
   `/aflw` ISR 3600, the nine children `force-dynamic`, `/about` and `/privacy` static); guards before each branch; no
   segment-level `layout`/`not-found`/`error`/`global-error`; no earlier phase covers any of them.
2. **Error, global-error and not-found boundary:** the CSS-only definition (section 1, P6-I-1, P6-I-2) is precise and
   enforceable; both files stay byte-identical; the boundary still works in every design (error boundary is a client
   component inside the design frame; `reset`, the beacon and the digest line unchanged; route-level `notFound()` and the
   static `/_not-found` both render in the design frame without hydration error); the error-evidence method P6-I-3 (rule
   between (b) fault injection on loopback and (c) synthetic frames, or require both); `/aflw/<unmatched>` hydration
   mismatch correctly declared pre-existing.
3. **AFLW semantics** (P6-I-4, E5): not-recorded versus zero, the AFLW real-zero scoring rule, signed values, omitted
   columns, absent facts not shown as zero, season identity by `season_key`, the 2020 conferences and no premier, unplayed
   fixtures, AFLW identities by `team_code`/`player_slug`, no AFL primitive or men's label, nav swap. Is the static import
   test plus parity enough to prove it?
4. **`/beta` stays Classic** and the staff frames are unchanged, on every design build and during each live switch (E10).
5. **Readiness and live-switch mechanism** (P6-I-10, P6-I-11, section 9): faithful to issue plan 3.3 and 5.7 and
   `docs/deployment.md` 3b; no invented mechanism; the flip's location and tests; E1 at the flip head; the per-worker proof;
   the restore and rollback route (DEV forward restore (b), the script's automatic rollback 54, owner-attended rollback);
   who saves the selection; six separate approvals never folded into the deploy authority; packet contents match the
   owner's list.
6. **Admin 21 need and timing** (P6-I-12, 9.4): first needed at S6c; loopback E8 skipped; census guard; deactivation and
   census before exit; audit history kept; no deletion (P6-I-14).
7. **Acceptance criteria measurability** (section 5): each criterion has a numeric or binary test; the owner's visual list
   is fully mapped (360/390/760/761/834/1440; light and dark; representative, empty, long-name, missing-data, historical,
   error states; scrolled states; no page-level horizontal scroll; no clipping; table access; row identity; pinned columns;
   long text; placeholders >= 12 px and >= 4 px on the rendered text area incl. the native clear-button space; keyboard and
   focus; missing-data meaning; direct screenshot review); P5 regression C-012, F-M7-01, F-V5b-02 retained (E11) with the
   ISSUE-394 failures kept as failures.
8. **Efficiency rules** (section 8) do not weaken any standard: the CSS remediation boundary; the targeted re-capture
   admissibility rule (scope plus masked control frame) against P5's basis (15.13k R19-388-05, 15.13q); carry-forward for
   P1-P5; combined reviews; the launch and final closure reviews kept.
9. **Classic parity method** (section 3, E1): base `1d819a91`, frozen normaliser, masked chunk gate, declared differences
   3.6 (1)-(8) and P5-E1-LAYOUT only; `/privacy` now compared to base exactly.
10. **DEV safety:** fresh verified backup before every deploy; previous-release verify with node 22; the retained P5 backup
    kept until a replacement exists and disposal is separately authorised; no secrets in evidence; tagged rows and
    workspaces cleaned and recounted; the one-guarded-merge rule and its stop.
11. **No `src/search/`, `src/db/`, importer, migration or data change** (section 3 item 6 guard covers every forbidden path).
12. **Scope:** ISSUE-394..397 and the P1-P4-at-360 follow-up stay separate; P6-I-9's readiness sweep is measurement only;
    any dependency goes to one consolidated owner decision.
13. **Resume convention** (section 12) is sufficient for a successor to resume from records alone.

**Output.** Fill the artifact: verdict line; a findings table (ID `R22-388-NN`, grade, `file:line`, finding, amendment);
rulings on P6-I-1..15 (accept / accept with amendment / reject with alternative); any point that needs a genuine owner
decision listed separately with options. Then stop.

## Part B: successor orchestrator brief (after the launch review passes)

- **Plan:** `documentation/plans/PLAN-issue388-p6-execution.md` rev 39 (launch-review amendments R22-388-01..-20 are applied in the body; dispositions in its section 15; review `PLAN-issue388-site-designs-REVIEW-p6.md`).
  Start at the 7k "Resume point" row of `issues/open/AFLDB-ISSUE-388.md`; re-read from disk.
- **Authority:** owner decisions 1-4 (owner file); command table plan section 11; stop conditions plan section 12.
- **First steps:** S0b (preflight, read-only facts incl. the admin 21 census, `grid_solver.audience`, free disk and release retention, instances), then S1a/S1b, then E1-early with the error-boundary pilot. S2 waits for the owner's OD-1 answer (plan 9.5).
- **Controls from the start:** the allowlist guard (plan section 3 item 6); boundary CSS only as `.ds-main > .empty`; one build at a time and the slot budget; run tag, ledger and census;
  every frame's expected state asserted; boundary files SHA-pinned; scope tests; one guarded merge per PR; backups verified.
- **Gates:** A (admin 21) at S6c; R (three readiness approvals, one message) at S7; L (three live-switch approvals) at S9;
  exit batch at S10 (admin 21 deactivation, contact sheets, retained P5 backup disposal question).
- **Returns:** `.phaneslight/returns/issue388-p6-<date>/`, one file per return, verbatim, before the next dispatch.
- **Never:** production; `wsl`; `lxc`; the quarantined stores; ports 3100/8090 outside a gated deploy; printing a secret,
  DSN, cookie or token; creating or deleting an admin; changing a stored setting outside gate L; redirecting
  `sync-dev.ps1` output; a second merge attempt.
