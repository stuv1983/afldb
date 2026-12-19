<!-- DOC: ISSUE-388 P6 final readiness packets, part shared by Footy Record, Stats Desk and Club Archive (19 Dec 2026) -->
<!-- UPDATED: 2026-12-19 (P6 exit, section 7) -->
# ISSUE-388 P6 final readiness: shared part (19 December 2026)

Written by the main session (completion run, orchestrator 11) under the owner's authorisation of 19 Dec 2026
(`OWNER-DECISIONS-20261219-COMPLETION.md`, section 4, RA-03). The three design packets (`READINESS-FOOTY-RECORD-20261219.md`,
`READINESS-STATS-DESK-20261219.md`, `READINESS-CLUB-ARCHIVE-20261219.md`) carry what differs per design; this file carries what
they share. The original assessment (`READINESS-ASSESSMENT-20261219.md`, RA-01 to RA-14) is unchanged; what follows is what was
done after it.

## 1. Revision assessed

**`ac35f4735939f5d7c1a002b06c11a63adfc98551`** (branch `claude/issue-388-p6`), on top of `cfd27c9b` (= `origin/main` after PR #77; code
equal to the DEV release `8cac2953`):

| Commit | What |
|---|---|
| `5bf1a252` | records: the three 19 Dec proposals unchanged, the owner's authorisation verbatim |
| `82694f32` | RA-02 tests: readiness cases no longer depend on the live constant (test-only) |
| `8a13132d` | RA-01: Footy Record and Club Archive scroll-cue covers solid, `calc(0.5rem + 2px)`; R-3 holds every design |
| `759caedd` | F-002: `PinnedFocusReveal` (design root only): keyboard focus clears pinned table cells and fixed bars |
| `a59ef172`, `51af8ced`, `2fc16876` | readiness flags: Stats Desk, Footy Record, Club Archive (one entry each) |
| `ac35f473` | F-002 code-review follow-ups (pointer window, tall panels, engine fallback, tests), comment and message wording |

Final loopback builds on the DEV host at `ac35f473` (stamp `20261219T0451Z`): Classic candidate `-lQm5WGwt2ScYeaEU9RQZ` (source `db`,
classic), Footy Record `EsgLzAnLYSLbL9aU2dc7x`, Club Archive `OOl0wBruvrmB5gekMKeg8`, Stats Desk `uYXvnCJeRhNLxY6mUk3vx` (each source
`env`: no longer `env-unready` after the flips). `results/final-validation-summary-20261219.md`.

## 2. Applicable P6 exit criteria and where each stands at `ac35f473`

| Criterion | State | Evidence |
|---|---|---|
| R1 manifest covers every public page; the ready-design test runs | **Met.** `tests/site-design.test.ts` "every non-Classic design marked ready has no uncovered routes" now runs with all three ready: PASS | `results/final-*` G; workstation runs |
| R2 every capture verdict PASS; exceptions listed by name | **Met with exceptions**, listed in each packet section 4 ("NOT PASS WITHOUT EXCEPTIONS") | packets |
| R3 live-path proof at the final head (RA-04, LA2) | **Met**: route tables identical; `site-design-check --expect <design>` PASS on four workers, `cache=HIT` on every path, fresh cold slug each; anonymous preview isolation 35/35 per build; body, SEO, unmatched URL PASS | `results/final-validation-summary-20261219.md` A-D |
| R4 owner readiness approval verbatim | **Met**: `OWNER-DECISIONS-20261219-READINESS.md` (READY x3) and `OWNER-DECISIONS-20261219-COMPLETION.md` section 6 (flag change, conditional) | — |
| R5 flip merged, deployed, DEV still Classic | **Met, with one limitation**: PR #78 merged (`c0696402`), deployed (release `c0696402165f-6JMvTHwB5DFXw-6e6Zp4c`), Classic on four workers, selection "classic", prior release `8cac2953...` VERIFY PASS in the gate. `/admin/settings` itself **not seen** (needs a sign-in; admin 21 stays disabled by owner decision): the deployed bundle holds the readiness map with all four `true` | `results/finaldev-20261219/`, `OWNER-DECISIONS-20261219-CLOSURE.md` section 4 |
| E1 Classic equals base | **Met**: Classic candidate vs the `a557e41b` candidate: HTML 205/206 equal (the 206th `coach-josh-carr-zero-games` is streaming variance, equal on 2 of 3 reruns, both builds vary), CSS differs only by the FR/CA cue rules, client chunks differ exactly by the attributed set (DECL-01 below) | `final-validation-summary` E |
| E2 tests | **Met**: focused 613/613 on Linux; full unit suite on Linux has the identical failing set to `8cac2953` (91 tests, 100 suites, environmental) with 14 new tests all passing; typecheck and lint of the changed files clean | G, H |
| E7 live path per design | as R3 | — |
| E8 preview on the DEV cluster | **Carried forward** (not re-run: it needs admin 21, which the owner's authorisation forbids enabling). E8 PASS on `3208d929` (18 Dec) and the signed-in Stats Desk preview PASS on `8cac2953` (19 Dec). Still valid: no preview, draft-mode, cache or session file changed since `8cac2953` (`git diff 8cac2953 ac35f473` touches only `SiteFrame.tsx`, the new focus component, two design stylesheets, the readiness constant, a tool message and tests); anonymous isolation re-proved at the final head (35/35 per build) | `results/e8-dev-20261218/`, `results/c1dev-sd-preview-20261219/`, `final-validation-summary` C |
| E9 fit, identity, keyboard | **Met, with F-002 fixed**, one qualification: after hydration keyboard focus does not land under pinned cells or the Stats Desk tab bar (0 failures of 16,506 / 15,760 / 12,940 focus tests FR / CA / SD). A Tab pressed in the first ~1 s after load on the two largest Club Archive club pages, before the listener attaches, is not revealed (F-002-INFO; 1 and 5 failures at the probe's 150 ms settle, 0 of 8,128 at 2 s) | `results/final-measure-summary-20261219.md` |
| E10 staff frames Classic | **Met** (unchanged): the focus component renders only in `SiteFrame`'s design branch; the staff branch has none (unit test) | tests |
| E11 P5 lessons retained | **Met**: `pw-live` FR 37, CA 37, SD 38 passed, 0 failed (same as before) | `final-pw-*` |
| E12 closure, review, merge, DEV, cleanup | **Met** (section 7): code review of `cfd27c9b..2fc16876` (no CRIT/HIGH/MED; four LOW fixed in `ac35f473`), the acceptance review, the independent closure verification PASS-WITH-FLAGS (no MED+), guarded merge PR #78, DEV deploy with a fresh verified backup, telemetry clean, workspaces removed, owner acceptances of 19 Dec | `results/final-code-review-20261219.md`, `OWNER-ACCEPTANCE-REVIEW-20261219.md` |
| LA1-LA6 (owner-approved alternative to L1-L3, amended LA6) | see the exit records `LIVE-SWITCH-CRITERION-20261219.md` | — |

## 3. Shared findings and how each was closed

| ID | Grade | Finding | Disposition |
|---|---|---|---|
| RA-01 | MED (assessment) | FR/CA cue covers hid the shade until ~27 px were hidden | **Fixed** `8a13132d`: before FR 5 / CA 8 text-cutting regions under a weak shade, after 0 / 0 (plus CA F-003 below). `results/ra01-summary-20261219.md`, `final-measure-summary` |
| RA-02 | MED | Flip would break refusal tests | **Fixed** `82694f32`; mutation check run 19 Dec (closure flag C-04): removing the gate fails exactly the refusal test, restored 17/17 (`results/ra02-mutation-check-20261219.txt`) |
| RA-03 | MED | No packets; exceptions not accepted by name | **Closed** by these packets and the owner's 19 Dec acceptances (section 5) |
| RA-04 | LOW (MED by its own rule: `1c01a541..11eabb7a` changed `src/db/queries/aflw.ts` and `src/lib/aflw-club-aliases.ts`) | per-design `site-design-check` two heads old | **Re-run at `ac35f473`**: PASS x3 + Classic (section 2 R3) |
| F-002 | MED (new, 19 Dec) | Keyboard focus could land under pinned cells (all three designs) or Stats Desk's bottom tab bar (WCAG 2.2 2.4.11) | **Fixed** `759caedd` + `ac35f473`: before FR 294 / CA 278 / SD 525 `.focus()` failures in the sample, after 0 / 0 / 0; Tab and Shift+Tab 0; already-clear controls never move; clicks unaffected; console errors 0. `results/f002-summary-20261219.md`, `final-measure-summary` |
| A1-01 | MED (acceptance review) | DECL-01 incomplete once `SiteFrame` imports the focus component | **Closed by measurement**: the only new client module on any Classic route is `PinnedFocusReveal`; Classic renders no `.ds-root` and registers no extra listener (CDP: focusin 2 / pointerdown 2 on base and candidate). DECL-01 now reads: "the layout script Classic loads holds the code of the three design headers, `header-search-scope` and `PinnedFocusReveal`; none of it runs on Classic" |
| CR F-001..F-004 | LOW (code review) | tall panel as bar; text field tap; engine without `:focus-visible`; DOM-walk test | **Fixed** `ac35f473` |
| F-002-INFO (final) | INFO | The focus listener attaches after hydration (0.7-1.1 s on the two largest Club Archive club pages); a Tab pressed in the first second there is not revealed | Recorded; inherent to a client enhancement |
| F-004-INFO (final) | INFO | The left pinned shade at mid/max scroll can differ between loads of the same build | Recorded; no reading effect |
| RA-05 | LOW | Not every changed frame viewed; measurement stands in | Disclosed; the RA-01 and F-002 changes were measured on every route instance at the audited widths and their text-cut / focus frames viewed |
| RA-08 | LOW | C1 had no closure pass | Partly closed: C1's rule is unchanged and is now one of three identical cue rules reviewed in the 19 Dec code review; no separate closure pass |
| RA-10 | LOW | FR/CA never shown by the DEV cluster | Stands (no non-Classic design may be live on DEV in P6; LA criterion) |
| RA-12 | LOW | What the flip exposes (no `env-unready` refusal for a ready design; a saved selection blocks routine DEV deploys with exit 48; `adopt` has no change check) | Stands, by design; future-live condition in each packet |
| RA-13, RA-14 | INFO | records reconciliation; health row 73 | Unchanged |

## 4. Tracked issues shared by all three designs (open, LOW, outside P6)

ISSUE-395 (footer "—", designs print n/r), ISSUE-399 ("Try again" cannot recover; owner ruled E6 met as amended), ISSUE-400 (literal
"null" AFLW club name, latent), ISSUE-401 (dark theme and AFLW nav lost on error/404), ISSUE-403, ISSUE-404 (shared reading faults).
Equal to Classic where noted in `issues.md`. Accepted in aggregate before; they remain tracked.

## 5. Owner acceptances of 19 Dec 2026 (new, conditional) and whether each condition is met

Reviewer check: `OWNER-ACCEPTANCE-REVIEW-20261219.md` (judged afresh; the orchestrator's "ACCEPTED" marks were treated as a list).

- **Group: the 50 LOW and 4 INFO of `DISPOSITIONS-20261217.md`.** Condition met for **54 of 54** after one correction: DECL-01's
  description was incomplete after F-002 (A1-01, MED) and is closed by the chunk measurement above; the other 53 met all three tests
  (accurate, severity appropriate, no content loss / broken function / data integrity / security / material accessibility). None is
  the F-002 defect or another focus, contrast or target-size impairment. Wording corrections C-1 to C-8 of the review apply to the
  descriptions. Identifiers: see the owner decision record, section "Owner acceptance enumeration".
- **Stats Desk: L-C1-01 (five faint-shade measurements), RA-06 (four padding-only tables), L-C1-02.** Condition met **10 of 10**:
  every case `cut` 0 / `PADONLY` (the classifier cannot print `PADONLY` with a cut glyph); L-C1-02 with the review's wording correction
  (A2-01: in a table with no body rows the head covers the shade entirely; only column labels of an empty table are at stake).
- **Not covered by any acceptance (at the time of writing):** the 2026 Semi Final 2 px text cut at 1024 in Stats Desk (cued since C1; C2
  not authorised); listed in the Stats Desk packet as its own row. **Accepted by name at the final closure** (below).
- **Final closure, 19 Dec 2026 (`OWNER-DECISIONS-20261219-CLOSURE.md` section 2):** the owner accepted by name, as LOW residual
  exceptions with conditions, RA-01 F-003 (Club Archive), RA-01 F-004 and F-005 (Footy Record and Club Archive) and the Stats Desk 2026
  Semi Final cut. Each condition was found met on the existing evidence.

## 6. Future LIVE activation (all three designs; mandatory, owner 19 Dec 2026)

Before any non-Classic design becomes LIVE anywhere: perform the full approved DEV switch-and-restore sequence through the real deployment
route (`sync-dev.ps1 -AcceptSiteDesign <design>`, plan 5.7 / execution plan 9.3: save the selection, the two gate refusals, the switch,
`site-design-check` on four workers, restore Classic, rollback capability, selection census) under **separate owner authorisation**.
Isolated loopback testing in P6 does **not** prove that the shared-service switch works. Also open for production: the owner's tracing
decision (issue plan `:730-734`), and the fact that once this change is on `main`, the next production release makes the three designs
**selectable** (not live) in the production admin.

## 7. P6 exit (19 Dec 2026)

**P6 COMPLETE.** All three designs READY (merged and deployed); Classic the only LIVE design. Per criterion at the exit:

| Criterion | Final | Evidence |
|---|---|---|
| E1 Classic equals base | Met | section 2; DEV after deploy: body 186/0, SEO 206/0 (re-runs without the fetch cache) |
| E2 tests | Met | section 2; closure re-run on the workstation 588 passed + 25 Linux-only skipped, tsc 0, eslint 0 |
| E3 captures and responsive | Met (P6 captures; RA-01 and F-002 measured on every instance, rule 8) | earlier P6 records; `final-measure-summary` |
| E4 forbidden zones and data | Met: no file under `src/search`, `src/db`; telemetry tagged 0, log 2,294, health 73 unchanged | `results/finaldev-20261219/` |
| E5 AFLW semantics | Met (no markup change since; body witness) | earlier P6 records |
| E6 not-found and error | Met as amended (ISSUE-399 open) | earlier P6 records |
| E7 live path | Met: loopback per design at `ac35f473`; DEV cluster Classic on four workers after the deploy | section 2; `finaldev` |
| E8 preview on the cluster | Met, carried forward (no preview code changed since `8cac2953`); admin 21 not enabled | section 2 |
| E9 | Met with the F-002-INFO qualification | section 2 |
| E10 staff frames Classic | Met | section 2 |
| E11 P5 lessons | Met: FR 37, CA 37, SD 38 passed, 0 failed (against the regenerated final Classic reference) | `final-measure-summary` section 3 |
| E12 | Met | section 2; `OWNER-DECISIONS-20261219-CLOSURE.md` |
| R1-R5 | Met (R5 with the `/admin/settings` limitation) | section 2 |
| LA1-LA6 | Met for each design | `LIVE-SWITCH-CRITERION-20261219.md` |

Exit census (LA5, read-only, 09:13Z after the deploy): `site.frontend_design` "classic"; four workers Classic; admin 21 disabled, 0 active.
Re-read 09:40Z: release unchanged (MainPID 1442780), health ok, workers 1-4 answer BUILD_ID `6JMvTHwB5DFXw-6e6Zp4c`.

