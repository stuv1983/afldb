<!-- DOC | Binding ISSUE-388 P5 amendments 15.13i onward: Y prime outcome, F-M7-01 and the second stop -->
<!-- DOC DISCIPLINE | Soft ceiling: 500 lines. One topic per file; structure under ## headings.
     The DOC line above feeds `phaneslight doc-index`, keep it accurate; it is this file's line in _index.md.
     If this file exceeds the ceiling: split it into a same-named folder of focused topic files;
     carry both header lines into every part; update every inbound reference in the same change set;
     finish by running `phaneslight doc-index`.
     Consumers: NEVER bulk-read documentation folders, read _index.md first, load only what you need.
     Audit: `phaneslight doc-check`. -->
# AFLDB-ISSUE-388 P5 execution plan, section 15 (continued): amendments 15.13i onward (14 Dec 2026)

Continues `PLAN-issue388-p5-amendments-o1.md` (15.13-15.13h) under the 500-line ceiling. **Binding over any earlier section it
contradicts.** Returns in `.phaneslight/returns/issue388-p5-20261212/` (115-124).

### 15.13i M2-M7 at Y' and the run stop on F-M7-01 (14 Dec 2026)

**Y'.** Commit `67f42a15` (local; parent Y `45a026e4`): the (B) fix (`white-space: normal` on the O-1 board-square rule), static case
O-1 (g2) red then green, kit `vr-probe.cjs` (C) correction and the V-VR-07 standard with the printed LOW register (15.13h). Targeted
check `116`: PASS-WITH-MED (R18-388-01/-02 taken before capture). Workstation gates at Y': focused + NL 19 files 2945/2945, typecheck 0,
`lint:gate` 338/43, `src/search/` guard empty, only `stats-desk.css` under `src/` (no selector line changed).

**M2/M3 (`118`).** Admissibility (R15-388-06) PASS, so base, fr and ca stay at Y. cand `HJCrAA1aQeGD6gW_e8007` and sd
`DsZL9HXMljE5PXN8geKGD` at Y' (stamp `20261213T1855Z`). Classic E1 PASS: routes identical; html 139/177 equal (38 declared
layout:false, exact-equal); only the Club Archive nav module differs (+26/+28 B, P5-E1-LAYOUT); `/error.js` masked-equal; css-bytes
+4082/+53685 (Y' over Y -3/+19); styles 798/798; font 0; overflow 0.

**M4 (`120`).** SD at Y': pw-live 38 passed, 0 failed; P1a-P1c, P3 PASS at 360/390/760/761/834/1440; P9 152/152 PASS; P4: one (c)
FAIL, the pre-declared `cLow` (ms-example-1 at 360), 0 `cSTOP`. **(B) resolved** (72/72 last-column squares inside, column 144 px,
window 166/196); **(C)** bgEqual 12/12. After-siren pin and wrap as at Y. Decision-1 LOW register: 176 per-scheme entries
(`p5/results/m4p-low-overwide.txt`). FR/CA P4 (amended probe on Y builds): 0 FAIL. Desktop unchanged (761+ 0 sticky).

**M6 (`122`).** 11 sheets in `reports/ui-evidence/2026-12-14-issue388-p5-r7/contact-sheets/`. Telemetry 41 + 818 + 410 = 1269 = DB,
one 10.2 delete n = 1269, recount 0, untagged 2294 unchanged. Every P5 host workspace and the kit deleted; DEV `/api/health` 200.

**M7 (`124`; artifact `PLAN-issue388-site-designs-REVIEW-p5-o1.md`).** RESOLVED: O-1, Item N, the "What happened" wrap, F-V5b-02,
O-6 layout at 360. LOW: decision 1 (over-wide columns), decision 2 (CA St Kilda squad 119.4 px). **NOT RESOLVED: Item P at 360,
F-M7-01 (MED, design scope).** The frames show the widest configured placeholder (`Try “Scott Pendlebury”, “Dustin Martin”,
“Lance Franklin”…`, `src/lib/site-settings.ts:523`) clipped at 360: Stats Desk shows one dot of the ellipsis with blank field to its
right (measured margin 9); Club Archive two dots (11.92); Footy Record's header field reads "Find a player or ask a questio"
(measured 8); FR page field shows the whole string (21). At 390 all fit by eye (margins 38-42). The orchestrator viewed the SD 360/390
and CA 360 frames and confirms the clip. Reading: the `i1-probe` margin is taken against the input's content box, but the rendered text
area is about 15-20 px narrower (probable cause, unconfirmed: Chromium keeps layout space for the hidden `::-webkit-search-cancel-button`
of an empty `input[type="search"]`), so every Item P margin is overstated by that amount; the 13 Dec E9 margins carry the same bias.

**Stop.** F-M7-01 is an unresolved in-scope MED and a failed acceptance of an owner-directed item (15.13b (1), 15.13f): the run stops
before closure, records commit, push and merge, for an owner decision. State: Y' `67f42a15` local, not pushed (PR #69 head and remote
branch `2fba395a`); DEV serves `216000d47d6c-59UkLIDVmf1GHklNhqtij` (Classic), not redeployed; admin 21 enabled, not used; no P5 host
workspace, 0 tagged rows. Options put to the owner: (a) accept LOW and track (360 only; the widest string loses its last one or two
characters in SD/CA and the FR header prompt its last letter; 390 fits); (b) a design-scoped CSS rule per design removing the cancel
button's space while the field is empty (`:placeholder-shown`; typed text keeps its clear button) after confirming the cause, an
`i1-probe` margin read against the rendered text area, and a full re-capture of all three designs at a new commit (M2-M13 again);
(c) further padding rungs within the hard limits (unlikely to recover 20 px in CA).

### 15.13j Owner's decision on F-M7-01 (14 Dec 2026, verbatim), readings, and the run design (15.13 run 2)

**The owner's words (14 Dec 2026, verbatim):**

> Approved — Option 1: Fix + targeted recheck.
> Retain the 360px minimum supported viewport and existing 12px placeholder font floor. Do not accept clipping as a LOW exception.
> IMPLEMENTATION
> - Confirm the actual cause of the clipping through browser measurements and visual evidence before applying the fix.
> - Apply design-scoped CSS to remove reserved search-clear button space only while the input is empty, if confirmed as the cause.
> - Restore the native clear button when text is entered.
> - Preserve keyboard interaction, focus behaviour, accessibility, rotating examples and search functionality.
> - Preserve Classic behaviour and shared placeholder content.
> - Do not introduce additional font-size reductions or excessive letter-spacing adjustments.
> VERIFICATION
> Correct the measurement probe to account for the actual rendered text area, including browser-reserved space.
> Demonstrate that the corrected probe fails against the previous implementation and passes against the fix.
> Verify all three designs at 360px, 390px and immediately around any affected responsive breakpoints, in light and dark modes.
> Check:
> - Every configured placeholder string.
> - Header and /search inputs where applicable.
> - Empty, focused, populated and cleared states.
> - Native clear-button visibility and operation.
> - Complete rendering of the final characters and punctuation.
> - Minimum 4px usable clearance.
> - No page-level overflow or layout regression.
> Inspect actual screenshots alongside automated measurements.
> Do not rely solely on calculated text or container widths.
> Add regression coverage for the false-pass condition.
> EVIDENCE AND RECAPTURE
> I approve a one-time waiver of the full M2–M13 recapture requirement for this isolated change only.
> Rebuild all affected designs and perform the targeted recapture, Classic parity checks and relevant regression tests.
> Produce an explicit evidence admissibility assessment covering the previous and current revisions, changed files, affected selectors, invalidated evidence and retained evidence.
> If the fix affects anything outside the approved scope, invalidate and repeat the affected checks.
> Require an independent review of the fix, corrected probe and evidence carry-forward decision.
> COMPLETION AUTHORITY
> Once all applicable gates pass, continue through:
> 1. Evidence and documentation updates.
> 2. Independent end-gate review.
> 3. Push to PR #69.
> 4. Final remote head and mergeability verification.
> 5. Head-checked API merge.
> 6. DEV deployment using the approved deployment procedure.
> 7. Post-deployment health, functional and visual verification.
> 8. Conditional E10 acceptance, once all conditions are met.
> 9. Report the remaining Admin 21 deactivation action to me.
> Maintain all previously approved P5 decisions and safeguards.
> Do not stop for routine implementation decisions within this approval. Stop only for a material new defect, failed gate that cannot be resolved within scope, or genuine owner decision.
> Do not begin P6 or touch production.

**Readings (main session, 14 Dec 2026; readings, not owner wording).** (1) Cause: confirmed in a real browser on a throwaway host
build of Y' by measuring the inner editor (rendered text area) against the content box, with the cancel decoration present and
suppressed (an injected style is fine for the investigation); if the cause is something else, find it and still fix it
design-scoped within the same limits; stop only if no design-scoped fix exists. (2) Fix: CSS under each design's own root, on the
affected fields only (the `/search` page field, and the header field where it clips); `:placeholder-shown` for the empty state
only, so the native clear button returns when text is typed; no selector that reaches Classic; no change to shared markup,
`SearchBox` props, `site-settings.ts`, `globals.css` or `src/search/`. (3) Corrected probe: measure the rendered text area including
browser-reserved space, never the content box; prove the false pass two ways: the corrected probe FAILS on Y' (served CSS without
the fix) and PASSES with the fix (both recorded), and a pixel check on the screenshots shows the final glyph and closing punctuation
fully drawn with >= 4 px before the field's usable edge. Regression coverage in `tests/site-design.test.ts` and
`tests/admin-nav/site-design-capture-p5.ts` (existing homes only). No dependence on a mechanic (its dispatch was denied by the
permission system in the earlier run): pixel measurement by the orchestrator or a worker. (4) Waiver scope (this change only):
rebuild every design whose CSS changes plus Classic cand at the new commit Y''; Classic E1 at Y'' with the layout and error chunk
bytes (only the accepted +26/+28 B); the placeholder matrix (every configured string, AFL and AFLW; header and page fields; empty,
focused, populated, cleared; the clear button visible and working once text is typed: click it, the field empties, the placeholder
returns, focus stays; Escape and typing; light and dark; 360 and 390; each affected breakpoint and +/-1); `/search` overflow and
layout at 360/390/834/1440; the relevant pw-live and E9 checks for the rebuilt designs; workstation gates (focused + NL vitest,
typecheck, `lint:gate`, `src/search/` guard empty, no Classic line deleted). (5) Admissibility assessment in this plan and the
evidence README (Y' to Y'', changed files, affected selectors and routes, evidence invalidated, evidence retained with the reason);
a changed rule that can match outside the placeholder and cancel-button scope invalidates and repeats the affected checks; affected
contact-sheet cells, crops and hashes regenerated. (6) Independent `afldb-reviewer` review of the fix, the corrected probe and the
carry-forward decision, looking at the screenshots itself; it replaces neither closure nor the end gate. (7) Telemetry as before
(tag `afldb-issue388-p5`, ledger = DB, one 10.2 delete, recount 0, every host workspace deleted at the end of the host work).
(8) Completion path: closure, records (M9), end gate, push to PR #69 and one head-SHA-guarded API merge (no retry, no fallback),
DEV deploy (section 9; fresh verified backup <= 12 h; `sync-dev.ps1` assess then execute with the expected revision, output never
piped, rollback on failure), post-deploy checks and the 15.13a smoke, admin 21 only under decision 2 (census guard first; never
deactivated or altered), conditional E10, post-deploy records as a LOCAL commit. Stops: a material new defect; a failed gate not
resolvable within scope; an owner decision (no design-scoped fix, scope outside the approval, a Classic byte change beyond the
accepted delta); an unexpected deployment condition or a merge that does not register; an admin 21 census other than enabled.

**Run design (orchestrator; steps N0-N12).**

- **N0** plan review of this section (`afldb-reviewer`), before any execution step.
- **N1 (worker, host; investigation and FAIL-before).** Kit refreshed from `p5/tools`. Throwaway builds at Y' `67f42a15`, one at a
  time: sd, fr, ca (stamp S5; each BUILD_ID new). Per design, at 360 (and 390 as control), light, on `/search` (AFL and `?scope=aflw`)
  and, for the header field, one non-search page: through a CDP session (`DOM.describeNode` with `pierce: true` on the input reaches
  the user-agent shadow tree; `DOM.getBoxModel` per node) read the input content box, the inner editor and placeholder element boxes
  and the `-webkit-search-cancel-button` box (computed display and visibility), served CSS and with an injected
  `<field>::-webkit-search-cancel-button { display: none }`; frames of the field in both states. The cause is CONFIRMED when the
  served inner-editor width is the content width less the cancel box (margin included) and the injected style restores it to the
  content width; otherwise the cause is found from the same boxes and reported (no fix is designed until it is known). The kit
  `i1-probe.cjs` placeholder matrix gains the corrected measure: `textArea` = the placeholder element's content width read through
  CDP (fallback, recorded if CDP cannot reach it: none; the probe FAILS closed), `margin = textArea - textWidth`, plus the
  content-box margin beside it for comparison; and a pixel read on each at-rest frame (the rightmost ink column of the placeholder
  colour inside the field, against the text area's right edge: `inkClear >= 4` and `inkRight >= textLeft + textWidth - 1`, so the
  final glyph is wholly drawn). Run at Y' over the matrix (below): expected FAIL where the frames show a clip; run again with the
  candidate fix injected: expected PASS. Frames of `/search` (and one non-search FR page) at 360/390/834/1440 light and dark kept as
  the before set. Then the three Y' workspaces are deleted (telemetry ledgered first).
- **N2 (orchestrator; commit Y'').** Affected fields = every design search field (page or header) whose N1 corrected margin is
  under 4 px at any matrix width, or whose frame shows a clip. One rule per affected field:
  `<field selector>:placeholder-shown::-webkit-search-cancel-button { display: none; }`, outside any media query (the hidden button
  takes space at every width; a bound would add a breakpoint), each a standalone rule (an unknown pseudo-element in a list drops
  the list). No other declaration changes. Static cases in `tests/site-design.test.ts` (red before green): per affected field the
  rule exists with exactly that selector shape and declaration, rooted at the design wrapper, under no media query; no new
  `font-size` under 12 px and no new `letter-spacing` on any P5 `/search` rule (the existing CA -0.02em stays the only one); no
  `::-webkit-search-cancel-button` rule outside the three design files. The capture spec's `measurePlaceholders` gains the CDP
  text-area read (`textArea`, `margin` against it, `contentMargin` kept as a record), so `placeholderMarginProblems` reads the real
  area; a static case asserts the false-pass condition: a fit with content margin >= 4 and text-area margin < 4 is a problem.
  Workstation gates; local commit Y''.
- **N3 (worker, host).** Builds at Y'', one at a time: base (`0c75e90b`), cand, sd, fr, ca (stamp S6). Admissibility gate: `git diff
  --name-only 67f42a15 <Y''> -- src/` lists only the design CSS files changed in N2, and every added selector starts at its design
  wrapper and ends `:placeholder-shown::-webkit-search-cancel-button`. Classic E1 at Y'' (as brief `117`: routes, html all, masked
  layout/error chunk gate, css-bytes traced to the design CSS, styles 798/798, font, overflow).
- **N4 (worker, host).** Placeholder matrix on sd, fr, ca at Y'' with the corrected probe: every configured string (AFL and AFLW),
  page and header fields, empty / focused / populated / cleared; the clear button absent from layout while empty, visible once text
  is typed, a pointer click on it empties the field, the placeholder returns and focus stays; Escape and typing (field state and
  suggestions as Classic); light and dark; widths 360, 390 and each affected bound +/-1 (SD 500/501, 600/601; FR page 480/481,
  600/601; FR header 760/761; CA 549/550, 680/681). Pixel check on every widest-at-rest frame. `/search` overflow and layout at
  360/390/834/1440. pw-live in full for sd, fr and ca (the FR header is on every page; full runs keep the frame sets whole) with E9,
  `e9-360` and `e9-dark` now on the corrected measure; desktop-unchanged pixel comparison of the `/search` and FR header frames at
  834/1440 against the N1 before set (expected equal; any difference explained). Telemetry per pass.
- **N5 (worker).** Affected contact-sheet cells and crops regenerated from the Y'' frames, `SHA256SUMS`; telemetry 10.2 delete,
  recount 0; every P5 host workspace and the kit deleted.
- **N6** independent review (`afldb-reviewer`): fix, corrected probe, carry-forward, with the screenshots. **N7** `afldb-closure`.
  **N8** records (M9). **N9** end gate. **N10** push, verify, one guarded merge, verify main. **N11** DEV deploy and smoke.
  **N12** conditional E10; local post-deploy records commit; return.

**Admissibility (pre-declared; confirmed at N3/N6).** Y' `67f42a15` to Y''. Changed under `src/`: the affected design CSS files only
(one standalone rule per affected field). Affected: the user-agent cancel-button pseudo-element of those fields while the
placeholder is shown, so only the empty field's text area. Routes: `/search` in each changed design; every page in a design whose
header field changes. **Invalidated:** every placeholder margin and fit reading (I1, M4/M5, M4' and every E9, `e9-360`, `e9-dark`
margin), every `/search` frame of a changed design, and every frame of a design whose header field changes; all re-taken at N4.
**Retained (reason: no changed rule reaches them; the only declaration is `display: none` on a pseudo-element of an empty search
field):** O-1 pin and board evidence, vr-probe P1-P9 and (e-paint), after-siren pin and wrap, E3/E4/E6, sdcheck, body, seo,
decision-1 and decision-2 LOW registers, F-V5b-02 P8, the 13 Dec visual-review verdicts other than Item P. If N4 shows any
difference outside the field's text area (a frame comparison other than the placeholder strip), the affected checks are
invalidated and repeated.

#### 15.13k N0 plan review (R19-388-01..09; verdict PASS-WITH-MED; binding over 15.13j)

Returns `125` (brief) and `126` (review): 0 CRIT, 0 HIGH, 5 MED, 3 LOW, 1 INFO. Every MED and LOW taken as written in `126`:

- **R19-388-01.** `fits` is computed against `textArea` (not the content box) in the spec and the kit; a missing or non-numeric
  `textArea` is a problem for every non-transparent row (fail closed); the static false-pass cases cover `margin`, `fits` and
  `textArea: NaN`. Each design's Home page at 360 and 390 joins the N1 and N4 reads; a Home field that clips is an affected field
  under N2's rule, one that does not is recorded.
- **R19-388-02.** The pixel check compares the ink extent with an unclipped reference of the same string and font (the same field
  with the cancel button suppressed in N1; the 390 frame in the same regime where one exists): PASS is
  `abs(inkExtent - inkExtentRef) <= 1` CSS px and `inkClear >= 4` against the CDP text-area right edge; the device-scale conversion
  and the anti-alias threshold are stated in the tool and the results. For the Footy Record page field (`text-overflow: ellipsis`)
  the screenshot acceptance is the closing quote present before the ellipsis.
- **R19-388-03.** `textArea` is read once per input in the empty state with a non-empty placeholder pinned; populated rows carry
  the empty-state value; widths from the content quad (not the integer `BoxModel.width`); N1 records the placeholder and the inner
  editor widths, `textArea = min(both)`, and a difference over 0.5 px is reported before any fix is designed. If CDP `pierce` does
  not return the user-agent shadow tree, N1 stops and reports.
- **R19-388-04.** N3: in each built design CSS chunk every `::-webkit-search-cancel-button` occurrence is in a rule whose selector
  list holds only selectors ending in it, and the count equals the number of N2 rules; the cand Classic CSS holds none. N2 places
  each rule beside the field's `::placeholder` colour rule, never beside another `display: none` rule.
- **R19-388-05.** Carry-forward basis: for every design with a changed field, each re-taken N4 frame is compared with its Y'
  counterpart (the N1 before set, extended to the header page and Home) at 360, 390, 834 and 1440, light and dark, with the search
  field's border box masked; equality outside the mask is the basis for each retained item; any difference invalidates and repeats
  that item's check; the result goes in the admissibility table at N6.
- **R19-388-06.** The N4 bounds are "plus the bounds +/-1 of any header or Home field N1 finds affected".
- **R19-388-07.** N4 adds: type again after the clear (the button returns), and a populated-on-load `/search?q=` case (button
  present, text not shifted; a logging load, tagged and ledgered).
- **R19-388-08.** The PASS of record for "passes against the fix" is N4 on served Y'' CSS; N1's injected PASS is provisional.
- **R19-388-09 (INFO).** The Footy Record page field gets the rule only if it meets the affected-field criterion; N4 must show >= 4 px
  on served CSS either way.

#### 15.13l N1 outcome (cause CONFIRMED), the affected fields, and commit Y'' (14 Dec 2026)

**N1 (`128`, brief `127`; throwaway Y' builds sd `p-SdGjGEldpasUP5xcA7j`, fr `-BK2akjbBfZVsoI2R7QJb`, ca `LXCkJQqBMxOlr8-V1mm8b`, all
deleted; kit tool `p5/tools/ph-probe.cjs`; results `p5/results/n1-*`; frames `reports/ui-evidence/2026-12-14-issue388-p5-r8/n1/`).**
CDP `DOM.describeNode` with `pierce` returned the user-agent shadow tree: `div#placeholder` (pseudo `-webkit-input-placeholder`),
the inner editor (element child of `div#editing-view-port`) and `div#search-clear` (pseudo `-webkit-search-cancel-button`). **Cause
CONFIRMED** in all three designs (18 of 18 reads): the cancel button is `display: block; opacity: 0; pointer-events: none`, 11x11 (SD)
or 12x12 (FR, CA) with margins 1 + 3 px, in layout while the field is empty; placeholder = inner editor = content width less 15 (SD)
or 16 (FR, CA) px; injected `display: none` restores both to the content width. Placeholder and inner-editor widths never differed
(0 of 746 reads over 0.5 px). **FAIL-before on served Y' CSS (corrected measure and pixel check):** SD page 360 (-6) and 501 (-1.59);
CA page 360 (-4.08), 550 (-8), 681 (-6.87); FR header 360 (-8.11) and 761 (1.94); SD Home 360 (-21); FR Home 360 (-8.11). The
content-box measure had passed every one of them. **Provisional PASS** with the candidate rule injected (R19-388-08: provisional):
SD page 9 (360) / 13.41 (501); CA 11.92 (360) / 8 (550) / 9.13 (681); FR header 7.89 (360) / 17.94 (761); FR Home 7.89; SD Home still
-6 at 360 (text 178 px against a 172 px content box, a second cause the rule does not reach). States (21 reads per design, served and
injected): typed text keeps the caret and last character inside and clear of the button; a click on the button clears, fires
`input`, restores the placeholder and keeps focus; typing again brings the button back visible; Escape clears natively and keeps
focus; the SearchBox suggestions open and close on Escape. Telemetry: 0 logging loads, 0 tagged rows; autocomplete and prefetch
reads ledgered.

**Affected fields and the Home reading (orchestrator).** By the 15.13j criterion, within the field scope the owner approved
("Header and /search inputs where applicable"; readings (2): the `/search` page field and the header field where it clips): **SD
`/search` page field, CA `/search` page field, FR header field.** Not affected: SD header (min 19), FR `/search` page field (min 4.00
at 481, pixel clear 5; R19-388-09: stays without the rule, N4 must show >= 4 on served CSS), CA header (transparent at 681 and
narrower, 156 above). **Home fields** (read under R19-388-01): SD Home and FR Home clip at 360 only (390: 9 and 21.89). Home is a P1
page; P1-P4 are not claimed at 360 (O-6, 15.13a R15-388-08) and the SD Home case is not fixable by this rule. 15.13k's "a Home field
that clips is an affected field" is therefore narrowed to the approved field scope: no Home rule; both Home readings are recorded
against the tracked ISSUE-388 follow-up "P1-P4 not verified at 360" (with the measured values), and the end-of-run report names them.
The P2 capture spec's own header and Home fit checks (`site-design-capture.spec.ts:1777-1888`) still measure the content box; they
are P2 evidence, not re-run here, and the same follow-up records the false-pass risk for any P1-P4 360 work.

**Commit Y'' `fe553e80`** (local; parent Y' `67f42a15`): one standalone rule per affected field,
`<field>:placeholder-shown::-webkit-search-cancel-button { display: none; }`, no media query, each right after that field's
`::placeholder` colour rule (`stats-desk.css`, `club-archive.css` page-scoped to `[data-ds-page="search"]`, `footy-record.css`
`.ds-fr-search-row input[type="search"]`); `measurePlaceholders` reads the text area through CDP (`placeholderFit`, fail closed,
`contentMargin` kept as a record); three static cases (the rule per design: one selector, rooted, no media, `display: none` only,
placed after the colour rule; no other stylesheet under `src/` names the pseudo-element; the false pass for `margin`, `fits` and
NaN), red on Y' sources (2 + 1 failing) and green (329/329); kit `ph-probe.cjs`. Workstation gates: focused + NL 15 files
2688/2688, typecheck 0, `lint:gate` 338/43, `src/search/` guard empty, 0 deleted lines under `src/`.

**Admissibility at Y'' (refines 15.13j).** Changed under `src/`: three rules. Routes reached: `/search` in Stats Desk and Club
Archive; every Footy Record page (header field). N3 builds base, cand, sd, fr, ca; N4 re-takes the placeholder matrix on all three
and pw-live in full on all three (frame sets stay whole); the R19-388-05 masked comparison runs against the Y' counterparts (SD r7
`live/sd` at Y'; FR and CA r6 `live/fr`, `live/ca` at Y, admissible at Y' by R15-388-06) and the N1 before set.

#### 15.13m N3 outcome at Y'' (14 Dec 2026)

`130` (brief `129`), stamp `20261214T0222Z`: base `1QStygDUQ9g2JQBenQyYJ` (`0c75e90b`), cand `XI_uqrZbL82iJ1Wy3E21z`, sd
`0tnxi5qTdzPmnzapsXae_`, fr `b26e6xgs5uwXcfVFS-HJz`, ca `P4cG-qY6CSlL3pdbDVPv7` (all at `fe553e80` but base; every id new).
Admissibility PASS (three design CSS files, 9 added and 0 deleted lines each, selectors rooted and ending as declared). **Classic E1
PASS:** routes identical; html 139/177 equal (the same 38 declared `layout:false` exact-equal names); only the Club Archive nav module
differs, raw `/layout.js` +26 B (P5-E1-LAYOUT); `/error.js` masked-equal; css-bytes +4164/+54245 (over Y' +82/+560 = the three minified
rules exactly); styles 798/798; font 0; overflow 0; pw-classic 6/6/4. R19-388-04: in the built design CSS each rule is standalone,
`display:none` only, no media query, exactly one per design file. **F-N3-01 (MED, ruled by the orchestrator):** the brief's "cand count
0" was a wrong premise: every build ships the three design stylesheets (the declared css-bytes growth, R13-388-08), so cand holds the same
three rules as the design builds and base holds 0; the rules are rooted at a wrapper no Classic page carries and E1 styles are equal, so
the clause is restated as "cand equals the design builds, base 0". Telemetry 154 = DB 154 (`telemetry-n1` 0 + cand ledger 154).

#### 15.13n N4 outcome at Y'': the placeholder matrix (PASS of record), pw-live and the carry-forward comparison (14 Dec 2026)

`132` (brief `131`). **Matrix on served Y'' CSS: PASS.** Affected fields: SD `/search` page min margin 9 (360), 39 (390), 13.41 (501),
pixel 32/32 PASS (min inkClear 10); CA `/search` page 11.92 (360), 8 (550), 9.13 (681), pixel 32/32 (min 8.5); FR header 7.89 (360),
17.94 (761), pixel 80/80; the clear button out of layout in every empty read (0/32, 0/80, 0/32) and in layout and visible once text
is typed (6/6, 12/12, 6/6); click on it clears, fires `input`, restores the placeholder and keeps focus; typing again brings it back;
Escape clears natively; suggestions close on Escape. Unaffected fields: SD header 19, FR `/search` page exactly 4.00 at 481 (pixel
clear 5; R19-388-09), CA header 156 (transparent at 681 and narrower). Populated on load (12 tagged logging loads): button in layout,
opacity 0 at rest and 1 on hover/focus (native), text not shifted. **FAIL-before to PASS-after** (both schemes; each flip +15 SD or
+16 FR/CA, the button's width): SD 360 -6 to 9, 501 -1.59 to 13.41; CA 360 -4.08 to 11.92, 550 -8 to 8, 681 -6.87 to 9.13; FR header
360 -8.11 to 7.89, 761 1.94 to 17.94 (`p5/results/n4-fail-before-pass-after.*`). Home (record only): SD Home -21 at 360, FR Home -8.11
at 360, unchanged, as 15.13l. **pw-live:** sd 38/0, fr 37/0, ca 35 passed and 2 failed (one group, light and dark: the known decision-2
LOW, St Kilda squad window 119.4 px at 360, identical in r6); `marginProblems` 0 at `e9`, `e9-360`, `e9-dark` in all three (text-area
measure); record keys and frame names unchanged. **Overflow:** 0 sideways in 183 loads per design (390/834/1440) and 0 of 208 probe
loads (360 to 1440). **Masked comparison (R19-388-05):** sd vs r7 1085 frames, 1074 identical, 2 differ only inside a field box, 9
outside by corner and logo-edge anti-alias (max 1-58, no shape or position change); fr vs r6 1049, 784 identical, 259 differ only
inside the header field (at 360 "questio" now "question"; the one 390 frame of the 259, the `brownlow-index` `#brownlow-winners`
anchor frame, is not a field difference: at that scroll position the unscrolled header box lies over the winners table, and the 449
differing pixels are rows 176-178 of the table's head rule, a 1 px raster shift of the F-N4-02 anchor family; R20-388-01, 15.13q), 6 outside (F-N4-01: the "Played in a decade" `select` text on the Grid
Solver builder, 1 px up and right, at 834 and 1440 only; boxes identical); ca vs r6 1045, 1038 identical, 6 inside a field box, 1 outside
(F-N4-02: `brownlow-index` 390 `#brownlow-winners` anchor frame, the pinned name column 1 px higher). Probe frames vs the N1 before set:
outside-mask differences only in the Home "recent meetings" rows (dynamic data). **Desktop unchanged:** affected fields at 834/1440
rest-of-box 0 px, ink-left equal; text-strip differences are the typewriter tail only. Telemetry: N4 ledger 426 = DB; whole history
0 + 154 + 426 = 580 = DB tagged.

**F-N4-01/-02 (MED, orchestrator; classification pending N5 Part 0).** Neither region can be matched by the only CSS that changed
between the counterparts (FR at Y and Y'': the FR header rule alone, R15-388-06 and N3's css-bytes increment equal to the three rules;
CA: the `[data-ds-page="search"]` rule alone): one is the selected text of a `select`, the other a pinned column on a P4 page scrolled
to an anchor. Reading: capture-time rendering differences between the 13 Dec and 14 Dec captures. N5 Part 0 decides it with evidence
before any sheet or deletion: same-build served vs served-again vs the rule removed through the CSSOM; a difference between served and
rule-removed in those regions stops the run.

#### 15.13o N5 Part 0 and the classification of F-N4-01/-02 (14 Dec 2026)

`134` (brief `133` Part 0; stopped on its literal stop rule, F-N5-01). On the Y'' builds, fresh context per load, non-logging: the FR
"Played in a decade" `select` text (834 and 1440) and the CA `brownlow-index` 390 anchor name column each take exactly **two byte-distinct
variants** (the r6 and the r8 frame) over 63 loads, **with the rule served and with it deleted through the CSSOM** (FR 834: served vs
served-again differ in the same clusters; rule-removed produced the r8 variant in FR 834 round 2 and CA rounds 1, 3 and 6). The one served
vs rule-removed pair that differed (FR 834) equals a served vs served-again pair. **Ruling (orchestrator; F-N4-01, F-N4-02, F-N5-01
closed as MED handled): a load-to-load 1 px rendering variant independent of the F-M7-01 rule; no layout change, not a defect, no
evidence invalidated.** Retained evidence stands on the masked comparison of 15.13n; the stop rule's purpose (the rule reaching those
pixels) is answered in the negative by direct evidence. N5 Parts A and B resume.

#### 15.13p N5 sheets and cleanup, and the N5s state frames (14 Dec 2026)

**N5 Parts A and B (`137`, brief `136`).** Eleven sheets in `reports/ui-evidence/2026-12-14-issue388-p5-r8/contact-sheets/` from the
Y'' frames (SD a/b, FR a/b, CA a/b/c, three 360 supplements, the F-M7-01 crop sheet), read back, hashed; the r7 sheets are superseded
for every shared cell. Telemetry: ledgers 0 + 580 = DB tagged 580, `--check` clean, ONE 10.2 delete n = 580, recount 0, untagged 2294
before and after. Every `20261214T0222Z` workspace and the kit deleted; DEV `/api/health` 200. Host text archive
`D:\tmp\afldb-i388-p5-fm701-host-evidence-20261214\` (sha256 `9cff8cf0...6818`).
**N5s (`139`, brief `138`; F-N5A-01: the sheet had NO FRAME cells for the states and the bound+1 widths).** Throwaway sd, fr, ca at Y''
(S7 `20261214T0634Z`; `2QLGMh4j2cu3bre3jfHYw`, `EcfxbUHEZ8e0duoUiRICJ`, `5PXAc0I5jv2bZOt8S8rRB`), 324 frames, non-logging only (ledger 0 =
DB 0, no delete needed), workspaces and kit deleted. Bound+1 BEFORE (the rule deleted through the CSSOM: Y' CSS for these fields) and
AFTER, light and dark: SD 501 -1.59 to 13.41, CA 550 -8 to 8, CA 681 -6.87 to 9.13, FR header 761 1.94 to 17.94 (the visible cut at 1x
is clear at CA 550/681; SD 501 and FR 761 fail by the 1 px extent and the 4 px clearance). States at 360 and 390 (16 loads x 7 frames):
empty, focused and after Escape: no button box (48/48); typed and hover: button in layout, opacity 1 (32/32; R21-388-01 corrected the earlier 36/36); a click on it clears,
fires `input`, the placeholder returns, focus stays (16/16); typed again: button back (16/16); overflow 0. The F-M7-01 crop sheet now
has 12 NO FRAME cells (the Y' state cells, measured at N1, values printed). FR `/search` page field at 481: 4.00 px, inkClear 5, PASS.

#### 15.13q N6 independent review (R20-388-01..08; PASS-WITH-MED) and the admissibility assessment (14 Dec 2026)

`140` (brief `135`): **PASS-WITH-MED**, 0 CRIT, 0 HIGH, 2 MED, 4 LOW, 2 INFO; the reviewer opened 56 images itself. Fix smallest and
correctly scoped; probe fails closed and agrees with every native crop pair; FAIL-before/PASS-after shown for every affected field and
width; carry-forward sound; the Home narrowing an acceptable reading. Dispositions (orchestrator):
- **R20-388-01 (MED, handled).** Cropped the recorded header box (16, 159, 278 x 50, +4 px) from the r6 and r8 FR
  `brownlow-index__390x844__light__anchor-brownlow-winners` frames and viewed them with a diff panel
  (`reports/ui-evidence/2026-12-14-issue388-p5-r8/part0/crops/fr-390-brownlow-anchor-headerbox-r6-vs-r8.png`, sha256 `6f51fbc3...93f7`).
  At that scroll position the box lies over the winners table (SEASON/WINNER/CLUB heads, "2026 Nick Daicos"), not over the header field,
  which is not in the viewport; all 449 differing pixels are rows 176-178 (x 16-240), the table's heavy head rule. Classified: the 1 px
  raster variant of the anchor-frame family (F-N4-02, same route and anchor); the rule cannot reach it; nothing re-taken. Sentence added
  to 15.13n. Limit noted: the comparison placed field masks at unscrolled coordinates, so in a vertically scrolled frame a mask may cover
  page content; this was the only inside-mask frame with a rest-of-box difference, and every other inside-only frame is a 360 FR header
  frame, an SD/CA/FR `search-none` frame (re-taken), or the one SD/CA 360 page frame.
- **R20-388-02 (MED, handled).** Basis per group in the table below; no recapture.
- **R20-388-03, -04 (LOW).** Recorded in the ISSUE-388 follow-up with the P2 content-box note at N8. No code change.
- **R20-388-05 (LOW).** SD Home (-21) and FR Home (-8.11) at 360 go to the owner as OPEN clipping, not accepted, in the final report and
  in `issues/open/AFLDB-ISSUE-388.md` and `IssuesIndex.md` at N8; FR Home is a one-rule fix (the candidate rule injected there measured
  7.89 px at N1); SD Home has a second cause (178 px of text in a 172 px content box).
- **R20-388-06 (LOW).** CHANGELOG entry at N8, checked at N9.
- **R20-388-07 (INFO).** Evidence is Chromium only; WebKit not confirmed; recorded as a declared limit in the follow-up.
- **R20-388-08 (INFO).** Noted; 1/255 at the SD field corners at 1440.

**Admissibility assessment (owner's 14 Dec requirement; R19-388-05/-06, R20-388-01/-02).**

| Item | Content |
|---|---|
| Revisions | Previous Y' `67f42a15` (frames of record: SD r7 `live/sd` at Y'; FR, CA r6 at Y, admissible at Y' by R15-388-06). Current Y'' `fe553e80`. |
| Changed files | `src/styles/designs/stats-desk.css`, `club-archive.css`, `footy-record.css` (+9/-0 each); `tests/site-design.test.ts`, `tests/admin-nav/site-design-capture-p5.ts`, `tests/admin-nav/site-design-capture-p5-tables.ts`; kit `p5/tools/ph-probe.cjs`. Nothing else under `src/`; no shared markup, `SearchBox`, `site-settings.ts`, `globals.css` or `src/search/`. |
| Affected selectors | `...ds-stats-desk[data-site-design="stats-desk"] .ds-page[data-ds-page="search"] .ds-p5-searchbox form input[type="search"]:placeholder-shown::-webkit-search-cancel-button`; `...ds-club-archive[...] .ds-page[data-ds-page="search"] .ds-ca-enquiry form input[type="search"]:placeholder-shown::-webkit-search-cancel-button`; `...ds-footy-record[...] .ds-fr-search-row input[type="search"]:placeholder-shown::-webkit-search-cancel-button`. Each `display: none` only, standalone, no media query. Reach: SD and CA `/search`; every FR page (header field). |
| Invalidated and re-taken | The placeholder matrix (all strings, header and page fields, all states, 360/390, bounds +-1, light and dark: N1, N4, N5s); pw-live in full on sd, fr, ca (r8); `/search` overflow 360/390/834/1440; Classic E1 and pw-classic (N3); every contact-sheet cell from these frames (r8 sheets supersede r7 for every shared cell); SHA256SUMS. |
| Retained | Every frame the rule cannot reach, on the masked comparison: SD 1074/1085 identical, FR 784/1049, CA 1038/1045, with the differing groups below; E4 (NL subtree), E5 (gates), E6 (not-recorded versus zero) and E8 unaffected by a CSS-only change; E7 re-run on the DEV cluster at N11. |
| SD outside-mask, match pages (5 frames: `match-4866-pre1965`, `match-9524-draw` x3, `match-2762-bv-null-stats`, scrolled-squad clips, 360/390) | Corner pixels max 1-2. Basis: selector scope, `[data-ds-page="search"]` cannot match a match page. Not A/B-tested; carried by scope alone. |
| SD outside-mask, `/search` 1440 dark (`nl-coach-record`, `search-none`) | Field right corners, max 1 (R20-388-08, possibly the rule's own effect, invisible). Basis: the frames are re-taken; the r8 frame is the frame of record. |
| SD outside-mask, `search-none` 834 light and dark | Logo-edge cluster x 29-49, y 21-39, 21 px, max 58, plus field corners max 1. Basis: re-taken frames; the r8 frame is the frame of record. The logo cluster was **not A/B-tested** and **no retained item rests on it**. |
| FR outside-mask (F-N4-01: Grid Solver "Played in a decade" `select` text, 834/1440) | Load-to-load 1 px variant, A/B-tested at N5 Part 0 with the rule served and removed (15.13o). |
| CA outside-mask (F-N4-02: `brownlow-index` 390 anchor name column) | As F-N4-01 (15.13o). |
| FR inside-mask, `brownlow-index` 390 anchor (R20-388-01) | Table head rule, 1 px; anchor-family variant; above. |

#### 15.13r N7 closure (14 Dec 2026)

`142` (brief `141`; scope `2fba395a..fe553e80` plus the uncommitted records, the first closure since PR #69's head): **11/11 PASS, no
CRIT, HIGH or MED.** Re-derived: typecheck rc 0; focused + NL 15 files 2688/2688 (`site-design.test.ts` 329/329); `lint:gate` 338/43
PASSED; drift none (13 files, all intended); forbidden zones empty; no Classic line deleted; every added rule rooted at its design
wrapper, one standalone cancel-button rule per design, no `font-size` under 12 px, CA `-0.02em` the only letter-spacing; the false-pass
cases read correctly; eight images viewed (PASS); the 11 sheets hashed (crop sheet `522585c6...0d98`, 3200 x 4694); records wording and
evidence hygiene PASS. Dispositions: F-N7-01 (INFO, the brief named the N1 candidate frame as BEFORE; the true BEFORE is
`n1/<design>/ph__<design>__served___search__360__...__served.png`) applied in the owner file; F-N7-02 (INFO, the FR 761 crops are
byte-identical: that pair fails by the 1.94 px clearance only, as declared); F-N7-03 (LOW, `git@github.com` remote and an
`example.invalid` LIKE pattern in evidence text: not personal addresses, the same strings are already committed in the kit and DEV
console records; no work); F-N7-04 (LOW, stale `documentation/plans/` index: `doc-index` at N8); F-N7-05 (INFO, o1 at 497 lines: no
addition there); F-N7-06 (INFO). API baseline not regenerated (CSS-only under `src/`; the one new export, `placeholderFit`, is in a test helper).

#### 15.13s N9 end gate (14 Dec 2026)

`144` (brief `143`; scope `2fba395a..c362c19b`; artifact `PLAN-issue388-site-designs-REVIEW-p5-o1.md` section 10): **PASS**, no CRIT,
HIGH or MED; **merge ready: yes** (no in-scope HIGH or MED unresolved; the Home 360 clipping stays open, not accepted, visible to the
owner). Ten records spot checks against `p5/results/`, nine equal; R21-388-01 (LOW, the typed-state count) corrected in the owner
file (48/48: typed, hover and typed again x 16 loads) and in 15.13p; R21-388-02..04 INFO. Next: N10 push and one guarded merge.

#### 15.13t N10 merge and N11 DEV deploy (14 Dec 2026)

**N10.** Pushed `2fba395a..c7f4d575` to PR #69 (title and body updated). PR head `c7f4d575`, base `main` `f7551a82` (its tree equals the
merge base `357d3acd`: #67 and #68 add nothing the branch lacks), mergeable clean, no checks configured; `git diff --name-only fe553e80
c7f4d575 -- src/` empty. ONE head-SHA-guarded API merge (method merge): **`574948f840c4d7c3d248f15adf8b9296cc426405`**, 07:33:22Z;
`git ls-remote` main and the API (merged true, same SHA) agree; merge tree `66f02b67` = PR head tree (R15-388-07).
**N11** (`146`, brief `145`). Backup `BACKUP-VERIFIED` about 2 min before execute (`/mnt/ssd/afldb-i388-p5-dev-20261214T0735Z`); assess
READY exit 0; execute exit 0, `STATUS PASS`, `SITE DESIGN CHECK PASS classic`; release **`574948f840c4-758OdT0rsI-9Lkq81Mgil`**,
BUILD_ID `758OdT0rsI-9Lkq81Mgil` on workers 1-4, health 200; run-tag counts 0; route table identical to the retained Classic tables
(F-N11-03: the `fe553e80` cand table was not retained); E7: separate `site-design-check --expect classic` PASS on 4 workers (cold slug
`laurie-yates-8451`), body 141/141 and SEO 155/155 equal to the pre-deploy DEV base; smoke: the eight P5 routes at 390 and 1440, overflow
0, `h1` present 16/16 (the route-level 404 read differs only in reader, F-N11-02); CSS witness on each worker: the F-M7-01 selector once
in each design sheet, the O-1 `.ds-page:is(` rules in the Stats Desk 760 px blocks; `nl_search_log` and `app_health_events` deltas 0
on every pass; 0 tagged rows. The orchestrator viewed `390-search-none` and `1440-players-default` (Classic as before; the Classic
`/search` placeholder cut at 390 is ISSUE-396). **F-N11-01 (MED, owner):** the deploy workspace (backup, kit, a 0600 `.env` copy,
about 2.5 GB) was NOT deleted: the worker's host delete was refused by the session's permission classifier and was not retried or
worked around; it needs the owner. F-N11-05 (LOW): two read-only workstation Git reads outside the brief's list; disclosed, no effect.
DEV design visual: `VISUAL: UNVERIFIED` (DEV serves Classic and no signed-in step ran; design evidence is loopback at `fe553e80`, with
src tree equality to the deployed revision proven).

**N12, E10 (conditional acceptance of 13 Dec): NOT recorded satisfied.** Met: every required check, review and closure; push; one
guarded merge verified; DEV deploy, health, build identity, E7, smoke and the CSS witness. Unmet: the deploy workspace deletion
(F-N11-01), an exception that stands; and the owner's own review of `EYEBALL-20261214.md` and the admin 21 deactivation, which
precede the P5 exit.

#### 15.13u P5 exit (14 Dec 2026, main session)

**Owner, 14 Dec 2026 (verbatim, excerpt):** "I approve E10 visual acceptance for the revised evidence dated 14 December 2026, including
the documented LOW limitations and tracked follow-ups. Retain ISSUE-394 through ISSUE-397 and the outstanding Home page 360px clipping
follow-up. Do not represent the two known Club Archive browser failures as passing tests. Record them accurately as accepted tracked
LOW exceptions. Admin 21 has been deactivated by the owner." It also authorised deletion of the deploy workspace
`/mnt/ssd/afldb-i388-p5-dev-20261214T0735Z` only, after verifying release health, independence, the previous release, a backup outside
the workspace and no lost evidence; and the records-only exit PR through the guarded merge procedure. P6 not begun; production excluded.

**Done (evidence `p5/README.md` "P5 exit", `p5/results/exit-*`).** PR #69 re-verified (merged `574948f8` = `origin/main`). DEV: `release.mjs
status` STATUS PASS on `574948f840c4-758OdT0rsI-9Lkq81Mgil`; previous `216000d47d6c-59UkLIDVmf1GHklNhqtij` `release.mjs verify` PASS. The
BACKUP-VERIFIED deploy dump copied to `/home/arm/backups/afldb-i388-p5-dev-20261214T073613Z/` and hash-checked (no other DEV backup
existed). The workspace proved independent, its evidence archived (no `.env`), then deleted at 10:58:45Z: **F-N11-01 RESOLVED**. Admin 21:
disabled since 12 Dec 19:43:45Z (audit 1530); census `after-deactivation` PASS 10:59:49Z (99 / 0 / 0); no active temporary session. 0
tagged rows. **E10 MET; P5 EXITED.** Accepted LOW exceptions, recorded as failures: Club Archive pw-live 2 failed (ISSUE-394). Corrections:
admin 21 was disabled, not enabled, during 13-14 Dec (15.13i above and the resume points said "enabled"); E3 at Y'' reworded from
"PASS". Exit records go in one records-only PR (with the local post-deploy commit `6f991f2b`), one head-SHA-guarded API merge.
