# Coordinated production plan, all production-dependent open issues (10 Dec 2026, completion run b)

Status: **PLAN, nothing executed.** Written from the repository records on `main` `05171c16`; production was not contacted.
It orders the work that the open issues 332, 350, 351, 352, 357, 362, 367, 376, 383, 384 and 388 still need on
production, and lists every owner approval. ISSUE-387 and ISSUE-392 were being handled live by the main session during this
run: they are referenced, not changed. The production SSH alias `afldb` is the owner's; every step below is attended and
owner-run or owner-approved one by one (CLAUDE.md §9, §12).

## 1. State the plan starts from

| Fact | Source |
|---|---|
| Production serves `7d92042fd110-XWruOm_9nLCSMY8nGPqYU` (A1, 22 Nov 2026). Schema at migration 118 | `docs/v2/evidence/owner-packet-20261208/README.md` §3 |
| Successor release candidate **CAND5 `24a21815`** (owner D-R1, 8 Dec: "Keep the release pinned to 24a21815 unless I explicitly change it"). Re-pinned packet `SREV4` `0da4fe66`, manifest `64592b33…`, re-review PASS. **UNDATED** | owner packet §1; `IssuesIndex.md` row 351 |
| No off-host endpoint is qualified, so the release G0 cannot pass (D-R2 open) | owner packet §2 |
| `main` is **94 non-merge commits** past CAND5 (ISSUE-388 P1a/P1b incl. `deploy/release.mjs`, 389, 391, 393, 384 A-01, 392 DEV tooling). No migration since CAND5 (119 is the newest) | `git log 24a21815..05171c16`, `git diff --name-only 24a21815 05171c16 -- src/db/migrations deploy` |
| ISSUE-384 follow-up A-01 (Opening Round matching while round 2 is partly loaded) is fixed only on `main` (PR #50, `1e2b30a2`); recommended on production before round 2 of 2027 | `issues.md` ISSUE-384 |
| 2027 opening on production planned Tue 23 Feb 2027 11:00 AEDT; read-only capture Fri 19 Feb 2027 (owner, 8 Dec). Opening Round 17 Mar 2027 | owner packet §5; ISSUE-332/350 |

## 2. Owner decisions and approvals (exact list)

| # | Approval | Issue | Recommended / form |
|---|---|---|---|
| O-1 | **D-R2**: nominate an independently administered off-host endpoint (fill the form in the owner packet §2; Q1–Q5) | 351 (gates 352, 367, 376, 383, 384) | Needed before anything in the release path can be dated. Kinds that can qualify: a small physical machine administered only from the workstation (not HomePi), or a VPS in an account streamanator never held |
| O-2 | **D-R1b (new)**: keep CAND5 `24a21815`, or re-pin to **CAND6** = a `main` commit after this run's PR | 351, 384, 388, 391 | **Re-pin to CAND6**, one release before the opening: only `main` has 384 A-01 (needed before 2027 round 2), and 391 removes the release build's Google Fonts download (an intermittent build failure). Cost: a re-pin session (SREV, manifest and harness re-derived because `deploy/release.mjs` changed in 388 P1a) and its review; production also gains 388's Classic-only plumbing (admin Site design section, preview, about 9.5 KB gzip of inert design CSS on every page; Classic HTML proven equal). Alternative: CAND5 first, then a CAND6 release before round 2 (two sittings) |
| O-3 | **D-R3**: the release date, by the recorded rule: the first weekday other than a Tuesday, at least 2 days after the endpoint's first genuine scheduled 03:10 receipt, once the qualification is pinned and the packet reviewed; not Fri 19 Feb or Tue 23 Feb; window 10:30–12:30 AEDT (cutoff 11:30, rollback start by 12:15) | 351 | Owner packet §3 |
| O-4 | **Release execution approval** (RUNBOOK §6 text filled with the pinned revision, `SREV`, manifest pin and dated window) | 351, 367, 376 | At the sitting |
| O-5 | **ISSUE-383 data step** (`rekey_brisbane_bears_bf.py` then the club_bf reload) | 383 | After P5, its own approval; `RELEASE-DATA-STEPS-383-384.md` §1–§2 |
| O-6 | **ISSUE-384 first-kick-goal reload** | 384 | After 383, its own approval; same file §3 |
| O-7 | **ISSUE-357 Phase B** (prune deletion) and the beta-gate decision, after the 14-day assessment | 357 | Separate decisions; nothing is proposed before the assessment output |
| O-8 | **ISSUE-362 R5 disposal execution** (Option 1 approved 8 Dec; the owner runs it) | 362 | At an attended sitting on or after Thu 7 Jan 2027 |
| O-9 | **ISSUE-352 D-HO-7** written per-database disposal decision at R7 | 352 | Same sitting window as O-8 |
| O-10 | **ISSUE-332 G0b** signature (statement in the owner packet §4) | 332 | Before the opening |
| O-11 | **ISSUE-350 execution approval** of the plan re-derived from the 19 Feb capture (digest, write set, revision, window) | 350, 332 | After Fri 19 Feb 2027 |
| O-12 | **ISSUE-351 attended reboot** to the pending kernel (the 25 Nov window lapsed) | 351 | Its own window; not inside the release sitting |
| O-13 | **ISSUE-388 production design switch** (19 Dec 2026: ISSUE-388 resolved; activation tracked in **ISSUE-405**) | 388 → 405 | Not in this plan: a later, separate release after P2–P6 and readiness, with production tracing on (D-388-9 (a)). Shipping READY-capable code is not activation: see section 6 |

## 3. Execution order

1. **Now, no production contact:** O-1 (endpoint nomination) and O-2 (candidate). If CAND6: the re-pin session on DEV
   (re-derive `SREV`, manifest, `TREE_APP`, bound tools; rerun the deploy-release and rollback harnesses; re-rehearse the
   383 and 384 data steps at CAND6 on a fresh copy of the newest production dump, because 384's reload now runs the A-01
   resolver), then one independent review of the packet and of the application delta from the last reviewed candidate.
2. **Endpoint path** (owner packet §2 "what follows a nomination", steps 1–9): production Phases 0–2, provisioning with the
   Q1–Q5 evidence, the verifier on production and the host, the pull under the forced `rrsync -ro` key, the first genuine
   scheduled 03:10 receipt, `candidate-version` and `candidate-g0` (exit 3 COMPLETE each), the qualification record with a
   second reader and the owner's `QREV` pin, merge, tag, independent review.
3. **Sun 20 Dec 2026, after 13:37 AEDT:** ISSUE-357 assessment, read-only: the production journal piped through
   `docs/v2/evidence/closeout-20261208/i357/assess-phase-a.sh` (if production's awk lacks `mktime`, copy the journal text to
   streamanator). Then O-7.
4. **First attended sitting on or after Thu 7 Jan 2027** (for example Tue 12 Jan): ISSUE-362 R5 (verify with
   `r5-retained-paths.sh`, pin `ba5ccc17…`, then `sudo rm -r -- /var/log/afldb-r5-prefix-retained-20261124`, per
   `R5-RETENTION-PROPOSAL.md` §5) and ISSUE-352 R7 (the per-database query of `ISSUE-352-R7-PREPARATION.md`, then O-9; any
   database whose activity stays unexplained is retained).
5. **Release sitting (O-3 date, O-4):** read-only preconditions first: `AFLDB_OWNER_DATABASE_URL` present (presence, not
   value) in the run environment for 383; `data/records/first-kick-goal.csv` (CRLF-normalised `8f234f3b…`) in the run
   directory for 384. Then, as the packet defines: P1; a fresh backup and migration 118 → 119; P2–P5; the 367 and 376
   acceptance in P5, S9 and the browser row; if CAND6, `site-design-check --expect classic` on every worker and
   `/admin/settings` showing no `[data-preview-insecure]`; then O-5 (383) and O-6 (384) with their page and Grid Solver
   checks. Rollback rules: any STOP before promotion leaves `7d92042f…` serving (119, if applied, stays: additive grants);
   after promotion, any P5 failure → `r1-rollback.sh` to `7d92042f…` by 12:15 with `--accept-schema-ahead
   119_draftguru_gate_app_read.sql`; 383/384 have their own rollbacks.
   **Target: before Fri 19 Feb 2027**, so the 350 capture reads the new revision; if the endpoint is late, the 350 path below
   proceeds at whatever production serves (owner D-350-R option (b)).
6. **Before the opening:** O-10 (332 G0b signature).
7. **Fri 19 Feb 2027:** ISSUE-350 read-only capture at the serving revision, the re-derived plan, then O-11.
8. **Tue 23 Feb 2027 11:00 AEDT:** ISSUE-350 opening; ISSUE-332 G0 by 10 Mar and G0c on the first nightly after the opening.
9. **Before round 2 of 2027:** 384 A-01 on production (in the release at step 5 if CAND6; otherwise a second release).
10. **Any time, separately:** O-12 (kernel reboot window); O-13 (388 design switch) only after P6.

## 4. What resolves each issue

| Issue | Resolves when |
|---|---|
| 332 | G0b signed; G0 by 10 Mar; G0c on the first nightly after the opening (G1–G7 seasonal reviews tracked onward) |
| 350 | Opening executed and verified on 23 Feb; G0 and G0c pass |
| 351 | Release promoted and accepted; endpoint qualified; reboot window done |
| 352 | D-HO-7 decided and executed at R7 (the scheduled copy and weekly verification are already verified) |
| 357 | Assessment read and the owner's Phase B decision recorded (or the residual accepted) |
| 362 | R5 disposal executed and verified |
| 367, 376 | Release acceptance in P5/S9/browser |
| 383 | Re-key step and club_bf reload on production with checks |
| 384 | First-kick-goal reload on production; A-01 on production before round 2 |
| 388 | Resolved 19 Dec 2026 (P6 complete). Its activation work is ISSUE-405: not by this plan (DEV switch-and-restore, then a separate design-switch release); section 6 covers shipping its code with Classic |

## 5. Not covered here

ISSUE-387 (owner-host monitor catch-up alarm) and ISSUE-392 (DEV release route, owner L0–L3 with sudo) were in progress in the
main session during this run and are not re-planned here; neither changes the order above. DEV must not be deployed with
`sync-dev.ps1` before the ISSUE-392 L0–L3 sitting.

## 6. Addendum, 19 December 2026: ISSUE-388 code in the next release (Classic retained)

`main` now carries ISSUE-388's final code `c0696402` (PR #78): Footy Record, Stats Desk and Club Archive are READY in
`SITE_DESIGN_READINESS`. A release candidate re-pinned at or after `c0696402` (O-2 CAND6, or any later candidate) ships
**READY-capable code**; that is **not** activation of a design. Production activation of a non-Classic design stays O-13,
now tracked in ISSUE-405, with its own owner approval, release and window.

Implications of including `c0696402` while retaining Classic:
1. **Selectable, not live.** The three designs become selectable in the production admin (`/admin/settings`). The live design
   is baked at build time from the stored selection; with production's `site.frontend_design` absent or "classic" the
   release builds and serves Classic.
2. **Acceptance rows for the sitting** (in addition to the existing CAND6 row of step 5): `site-design-check --expect classic`
   PASS on every production worker; production's stored `site.frontend_design` read-only checked as absent or "classic"
   before the build; `/admin/settings` showing no `[data-preview-insecure]` (already listed).
3. **No save before activation.** Nobody saves a non-Classic design in production before ISSUE-405 is approved: the next
   release build would bake it, and `promote` refuses a design change without `--accept-site-design <design>`
   (`deploy/release.mjs`), so that release would stop (fail closed). Owner guidance for the release record.
4. **Limits from that release on (ISSUE-388 RA-12, LOW):** a hand-set `AFLDB_SITE_DESIGN=<ready design>` build is no longer
   refused as unready (only the change gate stops it); `adoptSiteDesign` has no change check (who may call `adopt` on
   production is not traced). The ISSUE-405 entry carries both.
5. **Preview.** Admin-only preview of a ready design becomes available in production (D-388-7, over HTTPS); it has not been
   exercised on production. Each release build gets a new preview key (ISSUE-388 P1b-F6, closed). A production preview
   check, if wanted, belongs to ISSUE-405, not to this release.
6. **Tracing.** D-388-9 (a) (production tracing on) applies to the design-switch release only, not to a release that keeps
   Classic.
