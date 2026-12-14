<!-- DOC | ISSUE-388 P5 targeted independent visual review of seven findings -->
<!-- DOC DISCIPLINE | Soft ceiling: 500 lines. One topic per file; structure under ## headings.
     The DOC line above feeds `phaneslight doc-index`, keep it accurate; it is this file's line in _index.md.
     If this file exceeds the ceiling: split it into a same-named folder of focused topic files;
     carry both header lines into every part; update every inbound reference in the same change set;
     finish by running `phaneslight doc-index`.
     Consumers: NEVER bulk-read documentation folders, read _index.md first, load only what you need.
     Audit: `phaneslight doc-check`. -->

# ISSUE-388 P5: independent review of seven visual findings (V3 final, 13 Dec 2026)

Author: `afldb-reviewer`. Status: **FINAL verdicts and fix plan (V3).** V1b drafted sections 2 to 6 before any probe ran;
V2 ran the 13 probes of section 6 (return `70`, `p5/results/vr-v2-*`, 420 images in
`reports/ui-evidence/2026-12-13-issue388-p5-visual-review/before/probe/`, called `probe/` below). Grades are on user impact
in the design as rendered. "Exists in Classic", "reused component", "parity", "declared" and earlier rulings are not grade
reasons anywhere; they appear only in the Classic and fix-scope columns. No code was edited by this review.
**Section 12 (V5r, 13 Dec) holds the verdicts after fix commit `01d8677a`.** Sections 1 to 11 are the V3 state, kept as written.

## 0. Flagged at the top

- **After the fixes (section 12): six of the seven confirmed findings are RESOLVED; V-CA-02 is NOT RESOLVED as rendered.** The
  Club Archive pinned edge has the new colour in computed style (5.95:1), but no rule is visible in any of the six Club Archive
  after crops read, light or dark, and the after crop is indistinguishable from the before crop. FIX-3's Club Archive half
  needs rework, and its acceptance check must read pixels (12.2). That check and the root cause in section 2 were the reviewer's.
  **Superseded by 12.8 (V8): V-CA-02 is RESOLVED after FIX-3b (`e8ce9d75`), by the pixel rule on 34 of 34 regions and four crops.**

- **C-012 is HIGH in Footy Record and in Club Archive (above MED: goes to the main session at once).** With the catalogue's
  longest row question (`src/search/grid-solver-spec.ts:286`, 69 characters with its parameters) the pinned question column
  is as wide as the scroll region at 390: window 0 px in fr0 and 0.41 px in ca0 (rule fixed before the probe: under 44 px
  is HIGH). **No square of the board can be seen or tapped at any scroll position on a phone.** Images
  `probe/C-012__fr0__390__light__long-row-label-max-scroll.png` and `probe/C-012__ca0__390__light__long-row-label-max-scroll.png`.
- **Two probe rules were wrong or run narrower than written, and three tool readings were artefacts** (section 7). Every
  correction is applied to all builds alike and both readings are recorded. None was chosen by its outcome.
- **Three statements in return `70`'s table disagree with its own result files** (section 7, item 11). The result files
  were used.

## 1. Order of work and rules

V1b wrote the design verdicts from design frames and source before any Classic frame, return 39 to 41, 47, 51 or
`EYEBALL-20261212.md` was opened (R13-388-03). V3 read, in order: the artifact, return `70`, the result files, the probe tool
(`p5/tools/vr-probe.cjs`), the deciding images at full resolution, then the source for root causes and fixes. A provisional
MED falls only on a passing probe against a rule written before the probe ran.

## 2. Final verdicts

Numbers are light and dark alike unless a second figure is given (light / dark). "Corrected" means the readings of section 7.

| ID | Verdict, grade | Deciding numbers and images | Root cause | Fix scope; parity and scoping guard |
|---|---|---|---|---|
| **C-012** Footy Record | **CONFIRMED, HIGH** | P1c 390: window 0 (pinRight 374 = regionRight 374), r1, r2, r3, r6 FAIL. P1a 390: window 191 against a 215 px square, last cell 160 to 374 against pinRight 183 (23 px covered), r1, r2, r6 FAIL. P1b 390: window 128, cell 261, caption 237. 834 PASS (window 617, 554, 338). Click and hit pass (r3, r4). `probe/C-012__fr0__390__light__long-row-label-max-scroll.png`, `...__solved-max-scroll.png` (`0 eligible`, `5 eligible`, `7 eligible` for 960, 555, 57), `probe/P1b__fr0__390__light.png` | `src/styles/designs/footy-record.css:1204-1206` (`min-width: max-content`), `:1316-1323` (pin at every width), `:2831-2836` (`white-space: normal` cannot act inside a `max-content` table); `footy-record/pages/GridSolver.tsx:132` | **Design** (FIX-1). No parity row; selector page-scoped |
| **C-012** Club Archive | **CONFIRMED, HIGH** | P1c 390: window -0.59 as run, 0.41 corrected; row header 471.59 px in a 356 px region. P1b 390: window 109.41 (110.41 corrected) against a 144 px square, r1, r2, r6 FAIL under both readings. P1a 390 PASS corrected (window 172.41, square 144). 834 PASS corrected. `probe/C-012__ca0__390__light__long-row-label-max-scroll.png`, `probe/P1b__ca0__390__light.png` | `src/styles/designs/club-archive.css:2656-2660` (squares wrap) and `:2685-2687` (heads wrap), but the row header `th[scope="row"]` of `club-archive/pages/p5-grid-parts.tsx:73` never wraps; pinned by `:2728-2735` | **Design** (FIX-2). No parity row; page-scoped |
| **C-012** Stats Desk | **NOT CONFIRMED** | No pinned column. P1a 390 and 834 PASS corrected (cell 181 to 373, region edge 373); P1b PASS on r1 to r3, r6 and caption; P1c: squares about 192 px in a 356 px window. The tool's "MED by rule" counted the row-label cell (445 px) as a square (section 7, item 10). See V-VR-01 and V-VR-05. `probe/C-012__sd0__390__light__long-row-label-max-scroll.png` | none | none |
| **V-FR-07** (b) caption | **CONFIRMED, MED** (same defect and fix as C-012) | P1b fr0 390: caption 237 px against a 128 px window, caption FAIL; `probe/P1b__fr0__390__light.png` shows `ches any player here` | as C-012 Footy Record | **Design** (FIX-1) |
| **V-FR-07** (a) labels | **NOT CONFIRMED** (provisional MED falls; LOW polish recorded) | P2 fr0: (a) to (e) PASS at 390, 834, 1440, 479 to 1001 and 360, both schemes: 19 and 20 labels, min gap 0, no intersection, font 13 px, contrast 8.45 / 8.63, controls at least 83.59 x 42. Recorded: 6 or 7 same-line gaps under 4 px; every control under 44 px high. `probe/V-FR-07__fr0__390__light__grid-default-builder.png` | `src/app/grid-solver/GridSolverForm.tsx:338-362` (label text then an inline-width input) | LOW: no work |
| **V-FR-08** | **NOT CONFIRMED** (provisional MED falls) | P3 fr0 834: scrollWidth 1023, client 784, 51 pinned cells, 50 of 50 rows keep the name inside the region, hit the link, alpha 1. 390 the same. `probe/V-FR-08__fr0__834__light__players-scrollmax.png` | none (`PlayersIndex.tsx:130` pins) | none. The edge of that pin is V-VR-03 |
| **V-CA-02** | **CONFIRMED, MED** | P4 ca0, 8 routes at 390 and 3 at 834: (e) FAIL, pinned edge 1.66 / 1.36 against 3:1 (board 1.28 / 1.23); (b) FAIL at 390 on `players-default` (a 367.59 px column, window 196.41) and `ms-example-1`; (a), (d), (f) PASS; (c) PASS corrected. Images show clipped neighbours read as content with no edge: `MEASURE RFIELD LEADER` (`probe/V-CA-02__ca0__390__light__compare-modern-r1-scrollmax.png`), `IONSHIP`, `nents`, `mates` (`...compare-modern-r3-scrollmid.png`), `X+ career games (300) es Kane Cornes` (`probe/C-012__ca0__390__light__solved-max-scroll.png`) | `club-archive.css:2728-2735`: `box-shadow: 1px 0 0 var(--border)` on `background: var(--bg-raised)` (`#cbbd9f` on `#f7f2e6`; dark `#3f372a` on `#26211a`) | **Design** (FIX-3): that rule is P5-page-scoped. No parity row. The same pattern at `:2040-2063` (P3) and `:2187-2208` (P4) is V-VR-06, an owner item |
| **V-CA-04** | **CONFIRMED, MED** (all three designs) | P5: tied Leader text `—` (2 rows pre-1965, 1 row modern); no key defines the Leader mark (`keyDefinesLeader` false for both tables in all three designs); (a), (d) PASS; (c) N/A (neither instance has a not-recorded row). **(b): PASS as run, FAIL as written** (section 7, item 5b): the tool looked for a defining sentence inside `main#main` only, and the page footer of every design says `Statistics not collected in a given era are shown as "—", never as zero.` (`src/lib/site-content.ts:740`, seen in the V1b frames). At 390 full scroll one value column is hidden beside the dash: `probe/V-CA-04__ca0__390__light__compare-modern-career.png` (`Clubs 2 —`) | `src/app/players/compare/page.tsx:53-56` (`leader()` returns `—` for a null on either side and for a tie); printed unchanged at `club-archive/pages/p5-compare-parts.tsx:115,140`, `footy-record/pages/fr-p5-compare.tsx:201,213`, `stats-desk/pages/sd-p5-compare.tsx:150,169` | **Design** (FIX-4), Leader text unchanged, parity rows 4.5 (`PLAN-issue388-p5-parity.md:170-171`) unchanged. The wording is bound by the existing `dash` rule (`tests/admin-nav/site-design-capture-p4-tables.ts:420-423`). A change to `leader()` and the footer line are owner items O-3 and O-4 |
| **V-CA-09** | **NOT CONFIRMED** above LOW | P2 ca0: (a) to (e) PASS at every width, both schemes: min gap 0, font 12 px, contrast 8.12 / 8.19, controls at least 81.2 x 40. Seen at full resolution: `probe/V-CA-09__ca0__390__light__grid-default-builder.png` (`Games` and `Decade start (e.g. 1990)` touch their inputs; legible, controls whole) | as V-FR-07 (a) | LOW: no work |
| **V-SD-06** | **CONFIRMED, MED in stored dark** (light NOT CONFIRMED) | P6a sd0 dark, 390 and 834: placeholder contrast **3.55** against 4.5 (12 px at 390, 16 px at 834); light 4.61 PASS. P6b PASS (widest 317 of 330.4 at 390). P6c PASS (scrollLeft 119 of 119). P6d: see section 7, item 1 (FAIL by the method run, PASS by a user's method on the proxy). Input 46.78 px high, 16 px text; button 42 px high (recorded). `probe/P6a__sd0__390__dark.png`, `probe/P6d__sd0__390__light.png` | `src/styles/designs/stats-desk.css:2332-2338` and `:2692-2710` set no placeholder colour on the P5 search box, so the browser default grey is used in both schemes (the header and home fields set `var(--text-muted)` at `:444-447`, `:1723-1726`) | **Design** (FIX-5). No parity row; page-scoped |

## 3. Classic observations (cand0; none is a grade reason)

| ID | cand0 as measured (no rule is evaluated against it) | 12 Dec grade |
|---|---|---|
| C-012 | No pinned column (window 336). P1a r1 to r3, r5, r6 PASS; r4 not comparable (no `#grid-drill-down` heading). P1c 390: the row-label column is 461.19 px in a 336 px window; squares visible | INFO |
| V-FR-07 | P2 was not run on cand0. V1b frame: the same label-to-input adjacency. P1b caption fits (247 of 336) | LOW |
| V-FR-08 | P3 FAIL on 50 of 50 rows at 834 (scrollWidth 850, client 530) and at 390: no pinned column, the name scrolls away. **A Classic item** | LOW |
| V-CA-02 | No pinned cells; P4 (b), (c), (f) PASS on 8 routes | LOW |
| V-CA-04 | P5 N/A (the tool finds no hooked table). Source: Classic prints the same `—` from the same function (`page.tsx:278, 324`) under the same footer, where `—` is also Classic's not-recorded glyph. **A Classic item** | not read |
| V-CA-09 | As V-FR-07 | not read |
| V-SD-06 | P6a 390 light PASS. P6b FAIL: 7 of 7 strings do not fit (426 of 248.4). P6d as sd0 (0 of 200 by the method run, 199 of 200 by click then End). **A Classic item** (placeholder fit) | not read |

## 4. Answers to the owner's six questions (final)

1. **Final square at maximum scroll.** Footy Record at 390: **no.** The last square is 23 px under the pinned column
   and counts lose their leading digits; in the empty-axis board the square (261 px) and its caption (237 px) exceed the
   128 px window; with a long row question nothing is visible (HIGH). Club Archive at 390: yes for the solved board; **no**
   for the empty-axis board (144 px square, 110 px window) and nothing with a long row question (HIGH). Stats Desk at 390:
   yes, but the row questions are out of view (V-VR-01). All three at 834: yes. Interaction passes wherever the link is
   visible: the hit test returns the link and a click opens `cell=2-2` with the right heading, in every design, both schemes.
2. **Labels, captions, controls.** Readable and usable at 390, 834, 1440, every breakpoint plus and minus 1 px, and 360
   (observation), both schemes: no overlap, no clipping, fonts 12 to 14 px, contrast 7.65 or better, no page-level scroll.
   LOW, recorded: label and input touch (gap 0) on 6 or 7 labels; every builder control is 36 to 42 px high (above the
   24 px minimum, under 44). The one failure is the Footy Record empty-axis caption at 390 (V-FR-07 (b)).
3. **Players table at 834.** Footy Record: yes, the name stays pinned and whole on 50 of 50 rows (834 and 390). Stats Desk
   and Club Archive do not scroll at 834. At 390 Club Archive keeps the name; **Stats Desk does not** (50 of 50 rows show
   figures only, V-VR-01).
4. **Club Archive pinned columns.** They prevent reading in one case, the grid board (C-012, HIGH). Elsewhere every cell
   can be read at some scroll position, but the pinned edge is not visible (1.66:1 light, 1.36:1 dark), so clipped
   neighbours read as content (V-CA-02, MED). Footy Record has the same faint edge (V-VR-03).
5. **Compare `LEADER` tie.** **Yes.** The tie mark is the glyph the page footer defines as "not collected", no key on the
   page says what it means in the Leader column, and the same glyph is printed when one side is not recorded (source).
6. **Stats Desk search input at 390.** Light: readable and usable (16 px text, 12 px placeholder at 4.61:1, every
   configured string fits, a long typed or submitted question scrolls to its end). **Stored dark: the placeholder is
   3.55:1** (MED). A submitted long question shows its first 39 characters and nothing else on the page prints it whole (LOW).

## 5. Methodology points 1 to 5 (final)

1. **How the 500 were selected.** The sum of three per-design worker counts: Footy Record 235 (return 39 :2), Stats Desk
   145 (return 40 :2, :19), Club Archive 120 (return 41 :4), of 493 P5 frames plus 2 banner frames per design (about 1,485).
   **No sampling rule, seed or stratum was recorded.** Each worker tiled frames into review sheets and reported what it had
   looked at. Not looked at: FR about 260 ("mainly remaining 390 dark and 834 dark siblings and some scrolled crops"), SD
   about 350, CA about 370 ("most 390 scrolled variants"). **The Footy Record 235 were r2 frames**; after the pin change
   only about ten r3 frames were viewed (return 47 :55-67, return 51 :19). C-012 exists only in r3.
2. **Automated checks on the remaining frames** (`tests/admin-nav/site-design-capture-p5.ts`). Every frame, both schemes,
   three widths: one wrapper and page witness, `h1` count, Club Archive single trail (`:224-252`); stray classes, the
   page-level overflow probe, hydration, page errors, run tag, `/search` document count (`:277-309`); overflow with every
   disclosure open (`:325-334`); stored theme and the `/search` state judge (`:473-477`). Light only: E9 layout, placeholder
   fit, shell geometry, Classic parity, NL equality (`:376-434`). 390 light only: each wide region scrolled to its end and
   shot (`:415`, `:437-462`). **None tests** a pinned column against its region, the last cell at full scroll, a long row
   label, the pinned edge, placeholder contrast, or what a tie mark means. Each of those is now a probe rule, and the
   regression coverage of section 9 adds the first four to the capture spec and the static suite.
3. **Mobile and tablet dark.** Captured and machine-checked before this review; viewed only in part; no scrolled state
   existed in dark, nor at 834 in either scheme. **Now covered by measurement:** every probe ran in stored dark at 390 and
   834 with the same rules. Geometry is identical to light on every build. Dark differs only in contrast: Footy Record
   pinned edge 2.24, Club Archive 1.36 (1.23 on the board), and one **dark-only defect the 12 Dec review did not find**:
   the Stats Desk search placeholder at 3.55:1.
4. **The four substituted tablet states.** P7 measured the four real 834 states in every design, light and dark: no
   page-level scroll, escape 0, content overflow 0, one page witness, one `h1`; identity, (b) and (c) pass wherever a
   region scrolls (Club Archive (c) after the correction of section 7, item 2). **The substitution concealed no material
   defect.** The only defect in those states is the faint pinned edge (V-CA-02, V-VR-03), which the substitutes show too.
5. **Later Footy Record changes against the SD and CA evidence.** They cannot invalidate it. The orchestrator ran
   `git diff --stat 11975436 357d3acd -- src/` read-only: exactly six Footy Record page files (`GridSolver.tsx` +2,
   `Match.tsx` +1, `MatchSearch.tsx` +1, `QualifyingMatches.tsx` +1, `fr-p5-compare.tsx` +3, `fr-p5-search.tsx` +2), ten
   added `pin={1}` lines and nothing else (return `67` footer). `pin` is read only by `FrP5Table`
   (`fr-p5-parts.tsx:37-88`); the dispatchers render one design (`pages/GridSolverDesign.tsx:4-17`); the pinned-table CSS
   is under `[data-site-design="footy-record"]` (`footy-record.css:1312-1332`) and is not in the diff. The count is ten
   (return 43's table listed nine).

## 6. Probe spec for V2 (rules fixed here, before any probe runs)

Unchanged from V1b. Corrections and readings are in section 7, never edited into the rules below.

### P0. Common setup (every probe)

- Through the kit only (R13-388-02): `serve.sh`, the `lib-telemetry.cjs` context, `kit-selfcheck` PASS first; the probe tool
  is one disclosed kit addition in `p5/tools/`. Before each pass on each build: the read-only `grid_solver.audience` read
  and an anonymous `/grid-solver` 200.
- Builds: fr0, sd0, ca0 are measured against the rules. cand0 is measured the same way and reported in a separate
  observation column; **no rule refers to it**.
- Context: `deviceScaleFactor` 1; consent cookie declined; beta cookie; scheme by the capture spec's mechanism, an init
  script setting `localStorage['afldb-theme']` (`site-design-capture-p5.ts:153`), then assert
  `document.documentElement.dataset.theme` equals the scheme (`:473-475`).
- Viewports: 390x844, 834x1112, 1440x900. Sweep widths (height 900): FR 479, 481, 599, 601, 760, 762, 999, 1001; SD 499,
  501, 599, 601, 760, 762, 1023, 1025, 1319, 1321; CA 548, 550, 639, 641, 679, 681, 760, 762, 899, 901, 1023, 1024, 1099,
  1101 (the `@media` widths of each design's stylesheet, plus and minus 1).
- **Narrowest supported width: 390** (issue plan 5.3, `issues/open/AFLDB-ISSUE-388.md:588`; P5 plan
  `PLAN-issue388-p5-execution.md:167`). No narrower width is declared anywhere. 360 is run as an observation only (Classic
  was once repaired at 360, `src/styles/globals.css:845-850`); whether 360 is supported is an owner question.
- Dark: every probe below runs in stored dark at 390 and 834 as well as light, with the same rules.
- Terms. `R`: a `[data-ds-scroll]` region. `client` = `R.clientWidth`; `max` = `R.scrollWidth - client`. Pinned cells: cells
  of `R` whose computed `position` is `sticky`. `pinRight` = the largest `getBoundingClientRect().right` of a pinned cell;
  `regionRight` = `R.getBoundingClientRect().left + client`; `window` = `regionRight - pinRight` (`client` when nothing is
  pinned). Text boxes come from `Range.getBoundingClientRect()` over the text nodes. Tolerance 0.5 px. After any scroll wait
  200 ms.
- Output: `reports/ui-evidence/2026-12-13-issue388-p5-visual-review/before/probe/<probe>__<build>__<width>__<scheme>.png`
  (a region or element shot at the measured state) and one `probe-results.<build>.json` with every number.

### Probes

| Probe | Build, URL, viewport | Steps and measurement | Pass rule | Logging |
|---|---|---|---|---|
| **P1a** Q1 solved board | fr0, sd0, ca0; route `grid-solved` of `routes.cjs`; 390 and 834 | `R` = region of `[data-ds-table="board"]`. Set `scrollLeft = max`. For each of the three last-column cells: cell box, text boxes, its link `a[href*="cell="]`. `elementFromPoint` at the link's centre. Click the row-3 link. Then `a.focus()` on that link at `scrollLeft` 0 and at `max`. | (1) cell left >= `pinRight` and right <= `regionRight`; (2) every text box inside the same bounds; (3) `elementFromPoint` is the link or inside it; (4) after the click the URL has `cell=2-2` and `#grid-drill-down` holds the heading `<row 3 label> × <column 3 label>`; (5) after focus the link's visible width between `pinRight` and `regionRight` is > 0 (WCAG 2.2 SC 2.4.11); (6) every non-pinned column width <= `window`. | no |
| **P1b** Q1 empty axis | as P1a with route `grid-empty-axis` | As P1a for every `No data` link and its caption. | As P1a (1)-(3), (5), (6); and each caption's text width <= `window`. | no |
| **P1c** Q1 long row label | fr0, sd0, ca0; `/grid-solver`; 390 and 834 | In the form set Row 1 to the question `X+ of a stat in one game, for Y+ clubs (mergers folded)` (`src/search/grid-solver-spec.ts:286`) with valid parameters, press Solve, then measure as P1a. If the form route cannot be driven, fall back to replacing the row-1 pinned cell's text with a 68-character string and label the result **synthetic**. | `window` >= 120 px (one square at its 7.5rem minimum) and P1a (1)-(3), (6). **Grade rule, fixed now:** `window` < 44 px at 390 makes C-012 HIGH; `window` < the widest square makes it MED. | no (not a `/search` URL; the orchestrator confirms against the kit's logging rule) |
| **P2** Q2 labels, captions, controls | fr0, sd0, ca0; routes `grid-default` and `grid-empty-axis`; 390, 834, 1440, the design's sweep widths; 360 as observation | For every `label` in the builder holding text and an `input` or `select`: text box `T`, control box `C`; same line when they overlap vertically by more than half of `T`'s height; `gap` = `C.left - T.right` on one line, else `C.top - T.bottom`. Computed label font size and colour against the effective background. Control and button boxes. `documentElement.scrollWidth` against `innerWidth`. | (a) `gap` >= 0 and `T` does not intersect `C`; (b) `T` lies inside its fieldset's content box and inside the viewport; (c) label font size >= 12 px and contrast >= 4.5:1; (d) every control and button >= 24 x 24 CSS px (under 44 px high is recorded); (e) no page-level horizontal scroll. **Recorded, not a MED rule:** a same-line `gap` under 4 px is a LOW polish item. The provisional MED on V-FR-07 (a) falls only if (a)-(e) pass at every width in both schemes; V-CA-09 is graded by the same rule. | no |
| **P3** Q3 players at 834 | fr0, sd0, ca0; `/players`; 834 and 390 | `R` = region of `[data-ds-table="players"]`; record `scrollWidth`, `client`. If it does not scroll, record that. Else `scrollLeft = max`; for every body row: the player-name text box `N`, `elementFromPoint` at its centre, the pinned cell's computed background alpha; record the text of the leftmost visible cell. | Does not scroll, or for every row: `N.left` >= `R` left and `N.right` <= `regionRight`, `elementFromPoint` is the name link, background alpha = 1. A failing design carries its own MED (V-FR-08 for fr0; a new item for sd0 or ca0). | no |
| **P4** Q4 Club Archive pinned tables | ca0 (fr0 and sd0 recorded with the same measurements); routes `compare-modern`, `compare-pre1965`, `grid-solved`, `players-default`, `match-16726-bv-full`, `ms-example-1`, `qm-rows-geelong`, `venue-mcg-p1`; 390 and 834 | For every scrolling `R`, at `scrollLeft` 0, `max/2` and `max`: pinned cells and their computed background; each column's width; the column index of every sticky body cell and whether the head cell of that column is sticky; the pinned cell's right-edge rule (box-shadow or border colour) against the pinned background and the row background; `elementFromPoint` at the centre of each visible cell's text. | (a) every pinned cell's background alpha = 1; (b) every non-pinned column width <= `window`; (c) at `max` the last column lies between `pinRight` and `regionRight`; (d) the head cell above a sticky body column is sticky, and no sticky body cell has an unpinned cell to its left; (e) the pinned edge rule has contrast >= 3:1 against both backgrounds (WCAG 1.4.11); (f) `elementFromPoint` returns the cell or a descendant. The provisional MED on V-CA-02 falls only if (a)-(f) pass at 390 and 834 in both schemes. | no |
| **P4x** same rule on a P3 page | ca0; one `season-year` instance of the P3 route list (`club-archive.css:2040-2063`); 390 | As P4. | As P4. A failure is a **separate owner item**, never part of V-CA-02. | no |
| **P5** Q5 tie beside not recorded | fr0, sd0, ca0; `/players/compare?a=6244&b=3786` and `/players/compare?a=2604&b=10244`; 390, 834, 1440 | For every row of `[data-ds-table="career"]` and `"statistics"`: the two value cells (text, `data-not-recorded`), the leader text; classify the row as led, tied or not recorded. Collect the visible glyph of a not-recorded cell, the text of `[data-ds-nr-key]`, and any sentence on the page containing "not collected" or "not recorded". At 390 `scrollLeft = max`: which value columns are visible beside a tied row's leader cell. | (a) the tied leader text differs from the design's visible not-recorded glyph; (b) the tied leader text is not a glyph that any visible sentence on the page defines as not collected or not recorded, unless a key in the same table block defines the Leader mark (text matching `level`, `tied` or `equal`); (c) the tied leader text differs from the leader text of a not-recorded row, or a key tells them apart; (d) the tied leader cell carries no `data-not-recorded` and no hidden "not recorded" text. Expected to fail (b) and (c) today in all three designs; it is the acceptance rule for the fix. | no |
| **P6a** Q6 empty | sd0; `/search`; 390 (834 dark as well) | Input `main#main [data-ds-page="search"] form.search-form input[role="combobox"]`: box, computed font size, `::placeholder` font size and colour against the input background; submit button box. | Input font size >= 16 px; placeholder font size >= 12 px; placeholder contrast >= 4.5:1; input and button >= 24 px high (under 44 recorded); button and input boxes do not intersect; no page-level horizontal scroll. | no |
| **P6b** Q6 longest placeholder | as P6a | `readConfiguredPlaceholders` then `measurePlaceholders` (`tests/admin-nav/site-design-capture-p5-tables.ts:265-358`), which set each string synchronously and so are not affected by the typewriter. | Every configured string has `fits` true (`textWidth` <= `contentWidth`). | no |
| **P6c** Q6 typed long question | as P6a | `fill` the input with the `q` of instance `nl-head-to-head`; do not submit. Then move the caret to the end. Record `scrollWidth`, `clientWidth`, `scrollLeft`, `clientHeight`. | Value equals the typed string; at the end `scrollLeft + clientWidth` >= `scrollWidth - 1` (the end of the question can be brought into view); `clientHeight` >= 1.2 x the font size; no page-level horizontal scroll. | **ledgered** (one autocomplete request per run, planned) |
| **P6d** Q6 submitted long question | sd0; `/search?q=<the same q>`; 390 light, 390 dark, 834 dark; cand0 once at 390 light | After load and the state judge: the input's value and box; whether any visible element outside the input shows the whole question (recorded). | Input value equals `q`; the P6c scroll rule holds; no control overlaps the input; no page-level horizontal scroll. | **LOGGING: 4 loads, planned and ledgered** |
| **P7** the four real 834 states | fr0, sd0, ca0; routes `ms-example-1`, `compare-modern`, `match-16726-bv-full`, `grid-solved`; 834 light and dark | Full-page shot. The kit overflow probe. For every `R`: `scrollWidth`, `client`; where it scrolls, set `scrollLeft = max` and measure as P3 and P4 (b), (c). | No page-level horizontal scroll; `escapeCount` and `contentOverflowCount` 0; one page witness and one `h1`; every scrolling region passes P3's rule for its row-identifying column and P4 (b), (c). A failure answers methodology point 4 "the substitution concealed a defect" and is graded on its own impact. | no |

Thirteen probes. One loads `/search?q=` (P6d); one more is ledgered for autocomplete (P6c).

## 7. Spec resolutions and corrected readings (after V2)

Each is decided on geometric or user-behaviour grounds. "As run" is the tool's verdict; "corrected" applies to every build.

| # | Item | Resolution and ground | As run | Corrected |
|---|---|---|---|---|
| 1 | **F-V2-02** P6d caret method | The rule means **a pointer click into the field, then End**. The method run (`focus()`, `setSelectionRange(n, n)`, End) puts the caret at the end before the key is pressed, so End moves nothing and the browser has nothing to scroll into view: it cannot show whether the end is reachable. No user can place a caret by script. | sd0 390 FAIL (scrollLeft 0 of 119) | PASS on the non-logging proxy P6x (119 of 119, light and dark); cand0 199 of 200. V5 runs it on the real page |
| 2 | **F-V2-03** region right edge | **The rule was a geometric error.** A region clips its content at its padding box, whose right edge is `rect.left + clientLeft + clientWidth`; the rule left out `clientLeft`, the left border. Stats Desk and Club Archive regions have a 1 px border; Footy Record and Classic have none. | sd0, ca0: r1 and (c) FAIL by 1 px | sd0 P1a, P1b r1, P1c r1, P4 (c): PASS. ca0 P1a, P4 (c), P7 (c): PASS. ca0 P1b and P1c at 390 still FAIL (window 110.41 and 0.41). fr0, cand0 unchanged |
| 3 | P1b scroll state | Accepted: placing the cell at the window start is the best case for "some scroll position shows it whole". **But step r5 at `scrollLeft` 0 is an artefact** (`vr-probe.cjs:443-444`): the link was already focused, and `focus()` on the active element does nothing and does not scroll. P1a, which focuses after a reload, shows a fresh focus scrolls the link into view. | r5 FAIL on fr0, sd0, ca0 and cand0 (visible width 0 for columns 2 and 3) | **Not measured.** V5 blurs first. No finding rests on it |
| 4 | "Pinned" | Accepted: sticky with a non-auto `left`. A sticky-top-only header covers nothing sideways. | | |
| 5a | P5 (c) | Accepted as N/A where the page has no not-recorded row. Source decides the wording of the fix: `leader()` prints the same glyph for both cases. | N/A | N/A |
| 5b | P5 (b) scan root | **Run narrower than written.** The rule says "any visible sentence on the page"; the tool scanned `main#main` (`vr-probe.cjs:293`) and so missed the footer sentence. Its block-key test also reads only the last 400 characters of a block (`:301`). | PASS | FAIL in all three designs, on the V1b frames and `site-content.ts:740`; not re-measured. V5 scans `document.body` and the whole block |
| 6 | N/A at 834 | Accepted: a region that does not scroll hides nothing by scrolling. | | |
| 7 | P6a dark | Accepted: 390 and 834 in both schemes is a superset. | | |
| 8 | P1a focus step | Accepted: a reload then focus is how Tab arrives. The second focus (at `max`) is a no-op, but the link is in view there. Focus arriving from the right (Shift+Tab) was not measured: V-VR-08. | | |
| 9 | P4x page clip | The image is accepted. **The geometry is not:** the season page's tables sit in `<details>` panels (`club-archive/pages/p3-parts.tsx:93`), the hit test returned `summary` on 60 of 60 cells and the element shot timed out. Only (d) and (e), which come from computed style, stand. | (c) to (f) FAIL | (d), (e) FAIL; (c) PASS corrected but unreliable; (f) not measured |
| 10 | P1c "widest square" | **Tool misapplication.** `vr-probe.cjs:165` excludes only sticky cells, so on builds with no pin the row-label cell was counted as a square (cand0: 461.19 = its row-label width). A square is a body cell other than the row header. | sd0 "MED by rule" (445 > 356) | sd0 widest square about 192 px: no grade by the rule. Rule (6) still fails on the label column (V-VR-05) |
| 11 | Return `70` table against its result files | The table says ca0 P4 fails (d) on every route, and that ca0 P1b and P1c at 834 fail r2. `vr-v2-probe-summary.txt` (ca0 lines 226-231, 276-307) shows **(d) PASS on every ca0 P4 line** and r2 PASS at 834. (d) fails only in P4x. | | |

## 8. New findings the probes surfaced

| ID | Grade | Scope | Finding | Evidence |
|---|---|---|---|---|
| **V-VR-01** | **MED** | **Owner** (O-1) | Stats Desk P5 tables at 390 keep nothing that identifies the row once scrolled. `/players`: 50 of 50 rows show figures only. The same in the compare tables (values with no measure name), the match score table (two score rows, no club) and the grid board (no row question) | P3 sd0 390: pinned 0, scrollWidth 981, client 356, fail 50 of 50. `probe/P3__sd0__390__light.png`, `probe/P4-compare-modern__sd0__390__light.png`, `probe/P4-match-16726-bv-full__sd0__390__light.png`. No `position: sticky` exists in `stats-desk.css` |
| **V-VR-02** | **MED** | Design (FIX-5) | Stats Desk `/search` placeholder 3.55:1 in stored dark. This is the confirmed part of V-SD-06, not a second defect | P6a sd0 dark 390 and 834 |
| **V-VR-03** | **MED** | Design (FIX-3) | Footy Record pinned edge is below 3:1 on every P5 pinned table: 1.6 light, 2.24 dark (1.39 / 1.8 beside the board's open square). A clipped count still reads as a number (`0 eligible` for 960) | P4 fr0 (e): 8 routes at 390, 5 at 834. `footy-record.css:1322` (`--border-strong` on `--bg`). `probe/P4-grid-solved__fr0__390__light.png` |
| **V-VR-04** | **HIGH** | Design (FIX-2) | C-012 holds in Club Archive. Graded under C-012; listed here because V1b recorded Club Archive as passing | section 2 |
| **V-VR-05** | LOW | none | Stats Desk P1c at 390: the row-question column (445 px) is wider than the region (356 px), so the question is read in two takes and no square shares the view with it. Folded into V-VR-01 | P1c sd0 390 r6 |
| **V-VR-06** | **MED** (e); LOW (d) | **Owner** (O-2) | P4x, Club Archive `/seasons/1964` (a P3 page): the same faint edge by the same token pair, 1.66 / 1.36; and in ladder tables the rank cell is left of the pinned club and scrolls under it (12 rows). Never part of V-CA-02 | P4x ca0 390; `club-archive.css:2045-2051`. (c), (f) not reliable (section 7, item 9) |
| **V-VR-07** | LOW | none | A column wider than its window is read in two takes: Footy Record `/players` at 390 (window 210); Club Archive `/players` (367.59 px, wider than the 356 px region) and match-search results at 390 | P4 (b) fr0, ca0 |
| **V-VR-08** | INFO | none | Not measured: focus arriving from the right under a pinned column (WCAG 2.2 SC 2.4.11). Predicted from source only; V5 records it as an observation | section 7, item 8 |

Not findings: P1b on sd0 (border and focus artefacts); P4 and P7 (c) at 834 on ca0 (border); P4 (d) on ca0 (did not fail).
Not measured and outside the seven: P6a on fr0 and ca0. By source the Club Archive search placeholder is 11 px at 549 px
and narrower (`club-archive.css:2765-2768`), below the 12 px rule applied to Stats Desk.

## 9. Fix plan (for the orchestrator; the reviewer edits no code)

`<FR>` = `.site-design.ds-root.ds-footy-record[data-site-design="footy-record"]`; `<CA>`, `<SD>` likewise. Every rule
goes under that design's P5 banner. No fix touches a Classic page, a shared component, a shell, `src/search/` or `src/db/`.

| Fix | Findings | File and place | Change | Must achieve (corrected rules) |
|---|---|---|---|---|
| **FIX-1** | C-012 FR (HIGH), V-FR-07 (b) | `src/styles/designs/footy-record.css`, after `:2831-2836`, in a new `@media (max-width: 999.98px)` | `<FR> .ds-page.ds-fr-p5-page[data-ds-page='grid-solver'] [data-ds-table='board'] .ds-table { min-width: 0; }` and the same selector with ` tbody th[scope='row'] { overflow-wrap: anywhere; }`. **The selector must not contain `.ds-fr-fit`** (`tests/site-design.test.ts:1043-1062` requires every `.ds-fr-fit` rule to sit in `(min-width: 1000px)`) | fr 390: P1a r1 to r6, P1b r1 to r3, r5 (blurred), r6 and caption, P1c window >= 120 with r1 to r3, r6; P4 `grid-solved` (b), (c). 834 stays PASS |
| **FIX-2** | C-012 CA (HIGH) | `src/styles/designs/club-archive.css`, inside the existing `@media (max-width: 899.98px)` block at `:2723-2736` | `<CA> [data-ds-page="grid-solver"] [data-ds-table="board"] .ds-table tbody th[scope="row"] { min-width: 9rem; white-space: normal; overflow-wrap: anywhere; }` | ca 390: P1b r1, r2, r6; P1c window >= 120 with r1 to r3, r6; P1a stays PASS |
| **FIX-3** | V-CA-02, V-VR-03 | `club-archive.css:2734`; `footy-record.css` P5 block (new rule) | CA: `box-shadow: 1px 0 0 var(--border)` becomes `1px 0 0 var(--text-faint)` in the P5 rule only. FR: `<FR> .ds-page.ds-fr-p5-page .ds-pinned-table [data-ds-pin], <FR> .ds-page.ds-fr-p5-page .ds-pinned-table .ds-th-pin { box-shadow: 1px 0 0 var(--text-faint); }` | P4 (e) >= 3:1 against the pinned and the row background, both schemes, 390 and 834, all 8 routes on fr and ca; (a), (d), (f) stay PASS. Reviewer's estimate from the token values, to be confirmed by the probe: CA 4.6 to 5.9, FR 5.4 to 6.7 |
| **FIX-4** | V-CA-04 | `club-archive/pages/p5-compare-parts.tsx:89` (`DsCaptioned`) and `:142` (`HookedTable`); `footy-record/pages/fr-p5-compare.tsx:234-241, :247-254`; `stats-desk/pages/sd-p5-compare.tsx:131-135, :159-163` | Give the career and the statistics table a visible note inside its own table block, through the `caption` every one of these table parts already takes (`FrP5Table`, `P5Table`, `HookedTable`, `DsCaptioned`: a `figcaption` above the table, `primitives/DsStatTable.tsx:96-104`, which is not edited; the not-recorded key stays a separate element below). Text, the same in all three: `— under Leader means neither player leads: the two figures are level, or cannot be compared.` **It must not contain "dash", "shown as —", or "—" together with "not rec"** (`site-design-capture-p4-tables.ts:420-423`) | P5 (a), (d) PASS; (b), (c) PASS through the key exception (`level`), scanning `document.body` and the whole block. Leader cell text unchanged; parity `dash`, `notices`, `texts`, `cells` unchanged |
| **FIX-5** | V-SD-06, V-VR-02 | `src/styles/designs/stats-desk.css`, P5 block, beside `:2692-2710`, outside any media query | `<SD> .ds-page[data-ds-page="search"] .ds-p5-searchbox form input[type="search"]::placeholder { color: var(--text-muted); opacity: 1; }` | P6a placeholder contrast >= 4.5 at 390 and 834, light and dark; P6b, P6c unchanged |

**Risk each change introduces.** FIX-1: board squares and questions wrap below 1000 px, so every Footy Record grid frame at
390 and 834 changes, a long question makes its row tall, and the board stops scrolling at 834 (it scrolled 26 px). Ruling
I-6 holds: the board stays in its scroll region and still scrolls at 390. FIX-2: the Club Archive question column narrows
to 9rem below 900 px and wraps. FIX-3: a darker rule on every pinned P5 table in two designs; every scrolled frame changes.
FIX-4: adds text inside `[data-ds-table]` blocks, so run the static parity harness before any build; page height grows at
390. FIX-5: colour only. All five change design CSS bytes that Classic routes also load: a declared css-bytes delta
(R13-388-08). No parity row and no scoping assertion is loosened; every new selector carries `[data-ds-page` or a P5-only
class, so `tests/site-design.test.ts:2202-2209` passes as written.

**Regression coverage.**
- **Static, `tests/site-design.test.ts`** (beside `:1023-1062`, same `parseCss` helpers): (1) Footy Record has a rule on
  `[data-ds-page='grid-solver']` and `[data-ds-table='board']` ending `.ds-table` with `min-width: 0`, not under
  `.ds-fr-fit`; (2) Club Archive has a `grid-solver` board rule on `tbody th[scope="row"]` with `white-space: normal`;
  (3) the pinned-edge colour of each design's P5 rule has a computed contrast of 3:1 or more against `--bg`, `--bg-raised`,
  `--bg-subtle` and `--bg-hover`, read from the light and the dark token blocks; (4) Stats Desk's P5 search placeholder
  rule declares `color: var(--text-muted)` and `opacity: 1`; (5) the three compare sources carry the one Leader sentence,
  it contains `level`, and none says "dash".
- **Parity harness** (`tests/site-design-parity/p5-spec.ts`): no change. Rows 4.5 (`:95`, `:103`) stay as they are.
- **Capture spec, `tests/admin-nav/site-design-capture-p5.ts`.** In `scrollRegions` (`:437-462`, 390 light), after
  `scrollLeft` is set to its maximum, read in the page: pinned cells (sticky with a non-auto `left`), `pinRight`,
  `regionRight = rect.left + clientLeft + clientWidth`. Assert softly and record: for every wide region with a pinned cell
  the window is at least 120 px; for the board, **every last-column square lies wholly between the pinned column's right
  edge and the region's right edge**. For **"a long row label leaves at least one square visible"**: export a
  `GRID_LONG_ROW` token from `p5/tools/routes.cjs` (`board()` at `:38`, row 1 `single_game_stat_multi_club_min` with the
  parameter keys of `grid-solver-spec.ts:286`), **not** added to the route list, so frame counts, `instances.json` and the
  routes self-test are unchanged; `gridPass` (`:705-726`) opens `/grid-solver?g=<token>` at 390 and 834 after its frame,
  scrolls the board to its end and makes the same two assertions. No frame is saved; it is not a `/search` URL.

**V5 re-runs** (after builds, corrected rules; cand1 as observation). All three designs are affected (FIX-4 touches each),
so each is re-captured in full (R13-388-01). Probes: P1a, P1b, P1c, P2, P3, P4, P5, P7 on fr, sd and ca; P4x on ca with
every disclosure open; P6a to P6d on sd (P6d by click then End: 3 logging loads plus cand once, planned and ledgered).
Expected to stay failing and stay open as owner items: P3 sd 390 (V-VR-01), P4x (e) (V-VR-06). Tool corrections to
`vr-probe.cjs` first, each disclosed: the right edge includes `clientLeft`; blur before the scroll-0 focus in P1b; the
widest square excludes the row header; P5 scans `document.body` and the whole block; P6d clicks before End; P4x opens
`details`; one observation step for focus arriving from the right.

**Order and acceptance.** (1) Probe-tool corrections and the static assertions, which fail before the fixes. (2) FIX-1 to
FIX-5. (3) Proposed commands, for the user or under the run's authorisation (section 9 of `CLAUDE.md`):
`npx vitest run tests/site-design.test.ts`, then the P5 static parity harness. The runner name was not verified by the
reviewer. (4) The local commit, then V5. No migration, no privilege change, no parser change.

## 10. Owner-decision items (not planned as work)

| ID | Grade kept | Proposed change | Classic impact |
|---|---|---|---|
| **O-1** (V-VR-01) | MED | Pin the row header on Stats Desk P5 pages at 760 px and narrower (a P5-page-scoped rule in `stats-desk.css`, as Club Archive's `:2723-2736`, with an edge of 3:1 or more and the board question wrapping as FIX-2). It reverses the owner-accepted V-SD-02 ruling of 12 Dec ("no pin", issue `:106`, `:1034`), so it is the owner's to decide | None from the change. Classic has the same loss at 390 and 834 (cand0 P3, 50 of 50): a Classic item |
| **O-2** (V-VR-06) | MED | The same one-token edge change as FIX-3 in the Club Archive P3 and P4 blocks (`club-archive.css:2050`, `:2062`, `:2077`, `:2197`, `:2207`); optionally pin the ladder's rank cell with its club. Outside P5 page scope | None |
| **O-3** (footer line) | carried (P2 closure F-001, issue `:940`) | The site footer says not-collected statistics are shown as `—` (`src/lib/site-content.ts:740`), while the three designs show `n/r` or `not rec.`. It is what turns the Leader dash into "not collected". Proposed wording: `Statistics not collected in a given era are marked as not recorded, never shown as zero.` | The footer is shared site content: Classic's footer changes too (the wording stays true there). A per-design line would touch the shells |
| **O-4** (V-CA-04 text) | MED if FIX-4 is judged not enough | `leader()` prints `Level` for a tie and keeps `—` only where a side is not recorded (`src/app/players/compare/page.tsx:53-56`). Changes parity rows 4.5 | Classic's compare page prints `Level` for ties |
| **O-5** (Classic items) | observations | `/players` loses the player when scrolled at 390 and 834; 7 of 7 `/search` placeholder strings do not fit at 390; the board's row-question column can exceed the region | Classic only |
| **O-6** | question | Whether 360 px is a supported width. P2 passes at 360 in all three designs | none |

## 11. Draft vs final (what changed after the probes)

| Item | V1b draft | Final | Why |
|---|---|---|---|
| C-012 | Footy Record, "MED at least, HIGH if P1c fails"; Club Archive and Stats Desk "wholly visible in the frames" | HIGH in Footy Record and Club Archive; not confirmed in Stats Desk | P1c window 0 and 0.41. The draft inferred from one frame that Club Archive's row header wraps; it does not (471.59 px) |
| V-FR-07 (a), V-CA-09 | NEEDS PROBE | NOT CONFIRMED above LOW | P2 (a) to (e) pass |
| V-FR-07 (b) | CONFIRMED, MED | unchanged | P1b caption 237 of 128 |
| V-FR-08 | NEEDS PROBE | NOT CONFIRMED | P3 passes |
| V-CA-02 | NEEDS PROBE; root cause noted "head cell only at `nth-child(1)`" | CONFIRMED, MED on the edge and on (b) | (e) 1.66 / 1.36. (d) passes on P5 pages: the row header is always the first column there |
| V-CA-04 | CONFIRMED, MED; (b) and (c) expected to fail | unchanged; (b) PASS as run, FAIL as written; (c) N/A | section 7, items 5a and 5b |
| V-SD-06 | NEEDS PROBE, nothing above LOW in the frames | CONFIRMED, MED in stored dark | P6a 3.55 |
| Evidence gap (SD and CA tiles never cut) | disclosed | closed | the probe shots are native-resolution region shots for all three designs |
| Draft frame evidence kept | C-012: pinned column 167 of 358 px at full scroll, 230 px in the empty-axis frame; counts read `0`, `5` and a part-glyph for 960, 555, 57 | confirmed by P1a and P1b | crops in `reports/ui-evidence/2026-12-13-issue388-p5-visual-review/before/fr/` |

## 12. After the fixes (V5r, 13 Dec 2026)

Inputs: fix commit `01d8677a` (return `74`), builds and Classic E1 (return `77`), re-capture and corrected probes (return
`78`), `p5/results/vr-v5b-probe-summary.txt`, `vr-v5b-probe-compare.txt`, `vr-v5b-probe-results.fr1.json` and `.ca1.json`,
the probe tool, the changed CSS and page sources on disk. `A/` is `reports/ui-evidence/2026-12-13-issue388-p5-visual-review/after/`
and `B/` is `.../before/probe/`. **Eighteen images were read at native resolution** (17 after, 1 before); they are the ones
named below. None of the 2,454 full frames in `reports/ui-evidence/2026-12-13-issue388-p5-r4/` was opened. Numbers are light
and dark alike unless two are given (light / dark). Grades are on user impact as rendered.

### 12.1 Verdict per confirmed finding

| ID | Status | Deciding after numbers (V5b, corrected rules) | After crop | Before crop |
|---|---|---|---|---|
| **C-012** Footy Record (HIGH) | **RESOLVED** | 390: P1a window 238 (was 191), pinRight 136, last cells 254 to 374, r1, r2, r6 PASS; P1b PASS (square 120, caption 94); P1c window 238 (was 0), widest square 120, 0 columns too wide; P4 `grid-solved` (b), (c) PASS; capture long-row check 0 messages. 834 PASS (window 620.7; 501.3 with the long question). The one failing rule, r3, is F-V5b-02 (12.3): not this defect | `A/C-012__fr1__390__light__solved-max-scroll.png` (`960`, `555`, `57 eligible` whole), `A/C-012__fr1__390__light__long-row-label-max-scroll.png` (two squares whole beside a six-line question) | `B/C-012__fr0__390__light__solved-max-scroll.png`, `B/C-012__fr0__390__light__long-row-label-max-scroll.png` |
| **C-012** Club Archive (HIGH) | **RESOLVED** | 390: P1c window 212 (was 0.41), widest square 144, r1 to r3, r6 PASS; P1b PASS (window 212, square 144, caption 105); P1a PASS (cells 229 to 373). 834 PASS (607.7, 515.6). Capture long-row check 0 messages | `A/C-012__ca1__390__light__long-row-label-max-scroll.png`, `A/probe/P1b__ca1__390__light.png`, `A/C-012__ca1__390__light__solved-max-scroll.png` | `B/C-012__ca0__390__light__long-row-label-max-scroll.png`, `B/P1b__ca0__390__light.png` |
| **V-FR-07 (b)** (MED) | **RESOLVED** | P1b fr1 390: caption 94 px in a 238 px window (was 237 in 128), caption PASS, focus visible 50 px | `A/probe/P1b__fr1__390__light.png` (`the row question matches any player here`, whole, three lines) | `B/P1b__fr0__390__light.png` |
| **V-CA-02** (MED) | **NOT RESOLVED** (as rendered) | P4 ca1 (e) PASS **by computed style only**: 5.95 (4.6 / 5.19 beside the board's open square); (a), (c), (d), (f) PASS; (b) still FAIL on `players-default` and `ms-example-1` at 390 (V-VR-07). **No edge is visible in any Club Archive after crop**; see 12.2 | `A/V-CA-02__ca1__390__light__compare-modern-r1-scrollmax.png` (`MEASURE RFIELD LEADER`, no rule), `A/V-CA-02__ca1__390__dark__compare-modern-r1-scrollmax.png`, `A/V-CA-02__ca1__390__light__compare-modern-r3-scrollmid.png` (`IONSHIP`, `nents`, `mates`), `A/V-CA-02__ca1__390__light__players-default-r1-scrollmax.png` (`PLAYER S PREM`), `A/C-012__ca1__390__light__solved-max-scroll.png` and `...__dark__...` (`odd`, `le`, `ornes`) | `B/V-CA-02__ca0__390__light__compare-modern-r1-scrollmax.png` (looks the same as the after crop) |
| **V-VR-03** (MED) | **RESOLVED** | P4 fr1 (e): 6.66 / 6.71 on 8 routes at 390 and 5 at 834 (5.76 / 5.4 beside the board's open square); was 1.6 / 2.24. **Seen:** a dark rule in light and a light rule in dark at the pinned column's right edge | `A/C-012__fr1__390__light__solved-max-scroll.png`, `A/C-012__fr1__390__dark__solved-max-scroll.png`, `A/V-CA-04__fr1__390__light__compare-modern-career.png` (`NGERFIELD` reads as clipped, right of the rule) | `B/P4-grid-solved__fr0__390__light.png` |
| **V-CA-04** (MED, three designs) | **RESOLVED** | P5 (a) to (d) PASS in all three designs at 390, 834, 1440, scanning `document.body` and the whole block: tied Leader `—` (2 rows pre-1965, 1 modern), `keyDefinesLeader` true for every table that is rendered. `statistics: false` on the pre-1965 page is not a gap: that table is not rendered there (`fr-p5-compare.tsx:252`, 0 rows measured), and both tied rows are in the career table. Leader cell text unchanged; E6 parity 0 problems (return `78`) | `A/V-CA-04__ca1__390__light__compare-modern-career.png`, `A/V-CA-04__fr1__390__light__compare-modern-career.png`, `A/V-CA-04__sd1__390__light__compare-modern-career.png` (the sentence whole, two lines, above each table) | `B/V-CA-04__ca0__390__light__compare-modern-career.png` |
| **V-SD-06 / V-VR-02** (MED, stored dark) | **RESOLVED** | P6a sd1: placeholder 7.65 light, **8.84 dark** (was 3.55) at 390 and 834; P6b 0 of 7 not fitting (317 of 330.4); P6c PASS; P6d on the real page by click then End: scrollLeft 119 of 119, light and dark | `A/probe/P6a__sd1__390__dark.png` | `B/P6a__sd0__390__dark.png` |

### 12.2 V-CA-02: why it is not resolved, and the rework (FIX-3b)

**What the user sees.** Scroll any Club Archive P5 table at 390: the pinned column covers its neighbours, and nothing marks
where it ends. `RFIELD`, `IONSHIP`, `nents`, `mates`, `S`, `odd`, `le` and `ornes` still read as content of the table. That is the
V3 finding, unchanged. In the Footy Record crops the rule is plain to see, in the same viewer, at the same size.

**What was measured.** Rule (e) is computed style and nothing else: `edgeOf` (`vr-probe.cjs:183-198`) parses
`getComputedStyle(cell).boxShadow`, and `vr-v5b-probe-results.ca1.json:13546-13560` records `kind: shadow`, `px: 1`, colour
`107, 90, 64`. The declaration is in force (`club-archive.css:2734`). **No rule of the probe, the capture spec or the static
suite reads a pixel**, so none of them can tell a painted edge from a declared one. The static test (3) of section 9 and the
"must achieve" column of FIX-3 were written by this reviewer on that basis; so was the root cause in section 2 (the token),
which is at best half of the cause.

**Mechanism: NOT confirmed from the repository.** Club Archive tables are `border-collapse: collapse` (`club-archive.css:1406`).
Footy Record's pinned tables are set to `border-collapse: separate` (`footy-record.css:1312-1314`) and the same outer shadow
is painted there. Whether Chromium clips or drops a cell's outer `box-shadow` in a collapsed-border table is engine behaviour
the reviewer cannot confirm (no `context7`, and it is not library documentation). **This question goes to the orchestrator.**
The rework below does not depend on the answer, because its acceptance check reads pixels.

**The reading itself is by eye.** A mechanic was dispatched for per-column pixel medians and declined before running anything
(Appendix A, mechanic 3). The verdict rests on six Club Archive crops in two schemes against three Footy Record crops. One
user-run command settles it. Proposed, not run (section 9 of `CLAUDE.md`; `sharp` loading from this worktree was not checked by
the reviewer): print the RGB of columns 130 to 150 on one row between text lines of
`A/V-CA-02__ca1__390__light__compare-modern-r1-scrollmax.png`. Painted: one column near x 138 or 139 at about `107, 90, 64`
(pinRight 154.59 less the region's left edge 16). Not painted: every column about `247, 242, 230`.

**FIX-3b, in order.**

| Step | File | Change | Acceptance |
|---|---|---|---|
| 1 | `p5/tools/vr-probe.cjs`, P4 and P4x (a disclosed correction 8) | Add **(e-paint)**: after the region shot at `max`, decode that shot and look in crop columns `pinRight - regionLeft - 2` to `+1` for a column whose colour is 3:1 or more against the pinned background on at least 90% of the rows covered by pinned body cells. Recorded beside (e), never replacing it | **Before any CSS change it must FAIL on ca1 as built and PASS on fr1 as built**, in both schemes. If it passes on ca1, the reviewer's reading is wrong: stop, V-CA-02 is RESOLVED and steps 2 to 4 are dropped |
| 2 | `src/styles/designs/club-archive.css:2734` (the P5 rule only) | `box-shadow: 1px 0 0 var(--text-faint)` becomes `box-shadow: inset -1px 0 0 var(--text-faint)`: the rule is drawn inside the pinned cell's own box, where its background is already seen to paint. **Fallback if (e-paint) still fails:** drop the shadow and add to the same selector list a `::after` (`content: ""; position: absolute; inset-block: 0; right: 0; width: 1px; background: var(--text-faint)`); the sticky cell is its containing block | (e-paint) PASS on ca at 390 and 834, light and dark, 8 routes; (e) stays 3:1 or more; (a), (c), (d), (f) and P1a to P1c on ca stay PASS |
| 3 | `tests/site-design.test.ts:1146` (the ca case of test (3)) | Also require the edge to be an `inset` shadow with a negative x offset (or the `::after` rule, if the fallback is taken) | fails before step 2, passes after |
| 4 | builds and capture | Club Archive only. Design CSS bytes change on Classic routes again: a declared css-bytes delta (R13-388-08). Re-capture scope is the orchestrator's under R13-388-01 | E1 css-bytes link counts equal; pw-live ca 0 failed |

**Risk.** An inset rule is drawn over the last 1 px of the pinned cell's right padding: no text moves. The board's open-square
marker is an inset shadow on a `td` (`club-archive.css:2680-2683`), a different cell. Footy Record is not touched: its edge
paints. O-2 (section 10) proposed "the same one-token edge change" for the Club Archive P3 and P4 blocks; **that would not
render either**, so O-2's proposed change is now the step 2 form, still an owner item.

### 12.3 F-V5b-02 (Footy Record 390, r3 on the first last-column square): a measurement artefact, LOW

- **Structure.** The square is `span.ds-fr-p5-square` (`display: block`, `footy-record.css:2859-2862`) holding an inline `<a>`
  and a block sub-line (`GridSolver.tsx:57-60`). After FIX-1 the square is 120 px wide (96 px of content), so `SCOTT HARDING`
  wraps to two lines; `REECE CONCA` (94.97 px) and `KANE CORNES` (95.97 px) do not.
- **Arithmetic** (`vr-v5b-probe-results.fr1.json:31-47`): link box 266 to 326.53 by 353.34 to 403.23, height 49.89. A one-line
  link is 22 px high, so the line pitch is 27.89 and the two line boxes are 353.34 to 375.34 and 381.23 to 403.23. The probe
  tests the centre of the union box (`vr-probe.cjs:145`): y 378.29, **inside the 5.89 px strip between the lines**, which
  belongs to the parent span. Nothing covers the link: the pinned column ends at 136 and the link starts at 266.
- **User terms.** Each line of the name is a tap target 22 px high and at least 43 px wide; the dead strip is under 6 px. Every
  one-line square link measured in this run is also 22 px high. Against WCAG 2.2 SC 2.5.8 a 22 px target
  passes by the spacing exception: the nearest other link is the next row's, 42 px below. No tap at a visible part of the
  name misses. FIX-1 changed the square's width, not the link's font or line box.
- **Correction to the brief.** "Click and focus passed" is true of the row-3 link only: the click and focus steps address
  index 2 (`vr-probe.cjs:433`, `:442`), `KANE CORNES`, which does not wrap. **The wrapped link itself was not clicked.** r3
  as written (the link's centre) cannot be met by any wrapped inline link; the corrected reading is the centre of its first
  line box (`getClientRects()[0]`), not measured in this run.
- **Grade LOW: no work.** If the owner wants the strip closed anyway, one declaration does it:
  `<FR> .ds-page.ds-fr-p5-page .ds-fr-p5-square a { display: inline-block; }` (the link becomes one box and its focus ring one
  rectangle). Club Archive's square link is already a block (`club-archive.css:2662-2663`) and passes r3 when wrapped.

### 12.4 The other residual failures

| Item | After numbers | Grade | Why, in user terms |
|---|---|---|---|
| P4 (b), fr `players-default` 390 | one column 323 px, window 210 | **LOW, confirmed** (V-VR-07) | The player's name stays pinned and whole; one wide column is read in two takes. Nothing is unreadable. Unchanged from V2 |
| P4 (b), ca `players-default` and `ms-example-1` 390 | windows 197.41 and 235.41 | **LOW, confirmed** (V-VR-07) | As above. The missing edge beside it is V-CA-02, not a regrade of this |
| SD 390 P1c r6 | row-question column 445 px in a 356 px window | **LOW, confirmed** (V-VR-05, folded into O-1) | The question is read in two takes; every square is whole (192 px). Unchanged |
| P3 sd 390 | pinned 0, scrollWidth 981 in 356, 50 of 50 rows fail | **MED, confirmed, owner** (O-1, V-VR-01) | Scrolled Stats Desk tables still show figures with no player, measure or club. No fix touched it |
| P4x ca `season-1964` 390, every disclosure open | (d) FAIL on ladder tables, (e) 1.66 / 1.36; (c), (f) now PASS (42 regions, 40 scrolling, hit 0 of 60 failing) | **MED (e), LOW (d), confirmed, owner** (O-2, V-VR-06) | The same unmarked pinned edge on a P3 page. Section 7 item 9's doubt about (c) and (f) is closed: they pass with the panels open |

### 12.5 Regressions looked for

None found in the probe compare or in the crops read. The compare has no rule that passed before and fails after, other
than r3 (12.3).

- **Footy Record board at 834 no longer scrolls** (`max` 0; P4 N/A): the question and all three squares are in view, window
  620.7, and 501.3 with the 69-character question (`A/C-012__fr1__834__light__long-row-label-max-scroll.png`). An improvement.
- **Footy Record squares at 390 are 120 px** (were 215): two-word names wrap to two lines and rows are about 92 px tall; the
  long question wraps to six lines in the pinned column. All legible, nothing clipped, counts whole.
- **Club Archive question column at 390** is 144 px and wraps to two to five lines; squares 144 px, whole.
- **FIX-4 caption at 390:** above the table, whole, two lines, and it does not move when the table scrolls, in all three
  designs. INFO: in Footy Record and Stats Desk the sentence starts at the region's left edge while the cells below are inset.
- **FIX-5:** colour only; fit unchanged (317 of 330.4).
- **INFO, not a defect:** row 1 of the long-question crops is shaded because the pointer rests there after Solve (a hover
  state). The Stats Desk compare crop is cut by the fixed bottom navigation; the page scrolls.
- From return `78`, not re-derived here: pw-live 0 failed and 0 soft messages on all three designs, overflow 0 sideways,
  E6 parity 0 problems, E9 0 not fitting.

### 12.6 The owner's six questions and methodology points, after the fixes

1. **Final square at maximum scroll.** Yes in all three designs at 390 and 834, including the empty-axis board and the longest
   row question (windows 238, 212, 356). Stats Desk still shows the squares without their row questions (O-1).
2. **Labels, captions, controls.** As section 4; the one failure, the Footy Record empty-axis caption, is fixed (94 of 238).
3. **Players table at 834.** Unchanged: Footy Record keeps the name on 50 of 50 rows; Stats Desk at 390 does not (O-1).
4. **Club Archive pinned columns.** They no longer prevent reading anything (C-012 resolved). **Their edge is still not
   visible**, so clipped neighbours still read as content (V-CA-02, 12.2). Footy Record's edge is now plain.
5. **Compare `LEADER` tie.** Each table now says what the dash under Leader means. The dash is still the glyph the site
   footer defines as "not collected" (O-3), and still stands for both a tie and "cannot be compared" (O-4): owner items.
6. **Stats Desk search input at 390.** Readable and usable in light and stored dark (7.65 / 8.84). A submitted long question
   still shows only its first 39 characters until the field is scrolled (LOW, unchanged).

Methodology. Points 1 and 4 stand as written in section 5. **Point 2:** the capture spec now asserts, at 390 light, a window
of 120 px or more beside every pinned column, every last-column board square inside it, and the long-row board at 390 and
834 (0 messages on all three designs). Still untested by any automated check: whether a pinned edge is **painted** (12.2),
and focus arriving from the right. **Point 3:** every V5b probe ran in stored dark at 390 and 834; the dark-only placeholder
defect is fixed; the Club Archive edge is missing in dark as in light. **Point 5:** every after frame, sheet and probe shot
comes from builds of `01d8677a` whose BUILD_IDs (fr1 `MLsTpjFq…`, sd1 `mcqql-B4…`, ca1 `YY6GlFKx…`, cand1 `5MExxlrs…`) each
differ from V1a (returns `77` and `78`; read from the returns, not from the host). FIX-4 touched all three designs and all
three were re-captured in full, so the "Footy Record only" argument of section 5 is no longer needed. Caveat F-V5b-01: the
three stage 2 servers' ids were not re-proved by the repaired assertion; `sdcheck` carried `--expect-build` and passed, and
no frame or probe figure comes from stage 2.

### 12.7 Not verified by this review

A pixel read of any crop (12.2). A click on the wrapped Footy Record link (12.3). The 2,454 full frames. The 834 and dark
crops other than those named. Host build records and telemetry (taken from returns `77` and `78`).

### 12.8 End-gate review of PR #69 (V8, 13 Dec 2026)

Read from disk at head `c327d244`: the three design CSS files, the three compare sources, `tests/site-design.test.ts:1064-1203`,
the capture spec, `routes.cjs`, `vr-probe.cjs:183-266`, returns `84`, `86`, `88`, `vr-v5d-{epaint-gate,summary,probe-compare}.txt`,
`vr-v5c-cleanup.txt` and the PR's records; four ca2 crops at native resolution. No command run, no agent dispatched, no code
edited. **Verdict: PASS-WITH-MED** (0 CRIT, 0 HIGH, 1 MED, records only). `A/` as in section 12.

| Question | Ruling |
|---|---|
| **V-CA-02** | **RESOLVED.** (e-paint) on ca2 (`e8ce9d75`, `VSDbltdB…`): 34 PASS, 0 FAIL, 0 N/A over the 8 P5 routes (28 region-states at 390, 6 at 834; half light, half dark), the same under the wide and the spec window; lowest column fraction 0.98; median ratio 5.95 light / 5.76 dark. ca1 failed 114 of 114 by the same rule before the change (return `84`). The ratio is the token pair's own (`#6b5a40` on `#f7f2e6`, `#a89a7c` on `#26211a`; reviewer's arithmetic), so the column is the rule at full strength; the 1 to 2% missed is the 1 px row border crossing it (inferred). **Seen** in `A/V-CA-02__ca2__390__light__compare-modern-r1-scrollmax.png` (the crop 12.2 read as unpainted on ca1), its dark sibling and `A/C-012__ca2__390__{light,dark}__solved-max-scroll.png`: a rule the full height of the pinned column, head cell included; `RFIELD`, `odd` and `ornes` now start at it. (b) on `players-default` and `ms-example-1` at 390 stays LOW (V-VR-07). Not pixel-measured: head cells; 834 on the five routes that do not scroll there |
| Gate reading | **Correct.** 12.2 step 2 names "8 routes": the P4 set. P4x is `/seasons/1964`, a P3 page whose blocks FIX-3b does not touch; 12.2's risk paragraph and 12.4 already place it with the owner (O-2). Its 80 FAIL (fractions 0 to 0.2, ratio 1) are the first pixel proof that the O-2 edge is not painted either. F-3b-01 (scan window one column wider, size tolerance 3 px) is accepted: both windows agree on every region |
| **F-V5d-01** | **LOW** (reviewer's grade: no user impact, false-fail direction). `edgeOf` skips every inset shadow (`vr-probe.cjs:192`, so the open-square marker is not taken for an edge), so (e) reports `kind none` on all 34 regions and `vr-v5d-probe-compare.txt` reads `before PASS, after FAIL [e]` on 9 lines and adds `e` to the 2 lines already failing (b). 12.2 step 2 required "(e) stays 3:1 or more": **that clause is withdrawn as this reviewer's error** (it prescribed an inset form after reading `:183-198`). The withdrawal comes after the result was known; both readings stay on record. (e) measured no edge, not a low ratio; the ratio is held by the pixel reading and by static test (3). Tool fix for the next kit run only (an inset shadow with a negative x offset on a sticky cell is an edge); an unrun tool edit now would be drift |
| 12.1 corrected | The ca1 computed-style (e) figure was 5.95 light / 5.76 dark, not 5.95 in both |
| Code | Each rule does what 12.1 and 12.2 say and starts at its design root plus `.ds-fr-p5-page` (set by eight P5 page files only) or a P5 `data-ds-page`: none can match Classic or a non-P5 page. Looked for, not found: the FR board between 834 and 999 (fits at 834, `max` 0, window 620.7; `.ds-fr-fit` takes over at 1000); the CA 9rem question beside 144 px squares (window 212 at 390; 515.6 at 834 with the long question); the inset edge against the open-square marker (`club-archive.css:2680-2683` is a `td`, the edge a `th`; 4.6 / 5.19 against `--bg-hover` by V5b); the pre-1965 compare branch (the statistics table is not rendered in any design: `PlayersCompare.tsx:47`, `fr-p5-compare.tsx:252`, `sd-p5-compare.tsx:164`; the career table carries the note); `HookedTable`'s new optional `caption` on its P3 callers (undefined renders as before). INFO: below 900 px the Club Archive rule now also shows on a table that does not scroll |
| Tests | All six static cases fail with their rule removed (FIX-1 and FIX-3 FR: no rule found; FIX-2 and FIX-5: count 0, not 1; FIX-3 CA: `--border` is 1.66:1, and return `84` ran the inset case red before the change; FIX-4: sentence count 0). The CA regex pins `inset`, a negative x offset, zero blur and spread and a token colour; it would accept `-0px` (INFO). The standing guard for "painted" is that regex; the pixel rule lives in the kit only, as the owner file says |
| Caption | `DsCaptioned` is a `figcaption` naming its `figure` (`DsStatTable.tsx:96-104`), read once before the region. LOW, no work: a screen reader that drops the leading `—` reads "under Leader means neither player leads", and the cell it explains may be read as nothing; O-4 is the cure. INFO, from the CSS specification and not measured: forced-colours mode removes `box-shadow`, so both designs' edges vanish there, as the old ones did |
| Records | No record claims owner acceptance, E10, P5 exit or P6. Seven figures equal their result files: 34/0/0 with 5.95 / 5.76 (`vr-v5d-epaint-gate.txt:44-57`); css-bytes +3752 / +47647 and 38 of 177 HTML routes different (`vr-v5d-summary.txt:12-14`); 868 deleted, recount 0, log 3162 to 2294 (`vr-v5c-cleanup.txt:10-20`); ca board window 212, pinRight 161 (`vr-v5d-probe-compare.txt:19`); FR dark edge 6.71 (`vr-v5b-probe-summary.txt:51`); V-CA-02 before 1.66 / 1.36 (`vr-v2-probe-summary.txt:277-285`). One figure is wrong (R14-388-02). `EYEBALL-20261213.md` answers the six questions and five points as sections 4, 5 and 12.6 do and lists O-1 to O-6 with Classic impact. Two glosses there are not the reviewer's: "INFO" on C-012 Stats Desk and on V-FR-08, which were NOT CONFIRMED with no grade (INFO) |
| Boundaries | By closure's diff (return `88`, checks 1 to 3; no Git here): nothing under `src/search/`, `src/db/`, `src/app/`, `src/lib/` or middleware; no shared component, shell or `club-archive/nav.ts`; four deleted `src/` lines, all design-scoped. The three compare sources and the three CSS rule sets read here agree with that |

| ID | Grade | Finding | Fix plan (records only: no `src/` change, V5 not reopened) |
|---|---|---|---|
| **R14-388-01** | **MED** | **The owner file omits the Footy Record twin of O-2.** FIX-3's FR rule is `.ds-fr-p5-page` only (`footy-record.css:2854-2857`). Every other FR pinned table (P2 to P4: `ProfileTables.tsx`, `fr-p3-parts.tsx`, `fr-p4-parts.tsx:98` and the pages that use them) keeps the base rule `footy-record.css:1322`, `--border-strong` on `--bg`: the pair measured 1.6 / 2.24 on the fr0 P5 tables (V-VR-03, MED), 1.6 light by the reviewer's token arithmetic. Scenario: a Footy Record records ledger or profile table scrolled at 390 shows the same faint edge the owner is told is fixed. **By source: no probe ran on an FR non-P5 page.** Section 10 (this reviewer's) listed Club Archive only. `CHANGELOG.md:32` says "tables" without the P5 pages | (1) `p5/EYEBALL-20261213.md` owner table and the 7j owner-items row: add the item (MED, "by source, not probed"; proposal: `:1322` takes the `:2856` colour; outside P5 page scope; Classic impact none beyond a declared css-bytes delta). (2) `CHANGELOG.md:32`: add "on the search and tool pages". (3) Regenerate the `EYEBALL-20261213.md` line of `p5/SHA256SUMS`. Acceptance: both records carry the item with its "by source" caveat, and the hash line verifies |
| R14-388-02 | LOW | `issues/open/AFLDB-ISSUE-388.md:1116` gives the before edge as "1.66 light / 1.28 dark". The result files give 1.66 / 1.36; 1.28 is the light figure beside the board's open square | `1.36 dark` |
| R14-388-03 | LOW | `EYEBALL-20261213.md` carries none of 12.7: question 1 says the link "is hit-tested and opens the drill-down", and the wrapped FR link was not clicked (12.3) | One "not verified" line when the file is next edited |

Not verified here: the diff itself, the `SHA256SUMS` lines and any test run (no commands); the PR body; crops other than the four named.

## Appendix A. Sub-agent returns

V5r dispatched one mechanic (mechanic 3, below) and ran no command. V3 dispatched no sub-agent and ran no command. V1b
dispatched two mechanics:

**Mechanic 1, Footy Record tiles (completed).** `git check-ignore -v` returned `.gitignore:52:/reports/ui-evidence/`.
Node v26.13.1; sharp 0.35.3 through the worktree's `node_modules` junction to `D:\dev\afldb\node_modules\sharp`. 23 jobs,
no missing file, 94 PNGs. It wrote only `tile-fr.cjs` and `jobs-fr.json` in
`C:\Users\stuar\AppData\Local\Temp\claude\s\596652621996\scratchpad\visual-p5-review\` and the PNGs and `fr-manifest.json`
under `reports/ui-evidence/2026-12-13-issue388-p5-visual-review/before/`. Commands: the one `git check-ignore` and
`node tile-fr.cjs`. No tracked file edited. It could not check the sharp option `kernel: 'nearest'` against documentation.

**Mechanic 2, Stats Desk and Club Archive tiles (declined, nothing run, nothing written).** "STOPPED at first check: the
dispatched task requires authored code (tile-sdca.cjs) and a node run." Its reasons: a mechanic may not author a script,
and section 9 needs the user's authorisation for the `node` run. The reviewer did not re-dispatch; the two mechanics read
the same limits differently, which is for the orchestrator and the owner to settle.

**Mechanic 3, V5r pixel column profiles and zoom crops (declined, nothing run, nothing written).** Asked for per-column RGB
medians of twelve named crops and 5x zooms of the pinned boundary, under the limits of brief `79`. Its return, verbatim:

```json
{"role":"mechanic","summary":"STOPPED before any pixel work: the V5r task needs authored code (a pixel-analysis script) and command execution (node, git check-ignore) that has no user authorisation. Nothing was run or written beyond one Glob listing.","edits_made":[],"findings":[{"id":"F-001","grade":"LOW","file":"CLAUDE.md:section 9 and section 12 (Git policy); DEVIATION 2026-09-19 on §9/§12","summary":"The dispatch cites 'the orchestrator's brief 79' as the authorisation for running node and one git check-ignore. Under §9 and the system rule that no agent message is user consent, this does not authorise execution. Only the user can grant it, per task. I did not run either command."},{"id":"F-002","grade":"INFO","file":"reports/ui-evidence/2026-12-13-issue388-p5-visual-review/ (Glob listing)","summary":"A Glob of the review folder returned 939 PNG paths (100 shown, 839 not listed). I did not confirm the 13 named inputs individually, so their MISSING status is unknown from my side."}],"escalated_to":"orchestrator (the spawner) — LOW per F-001, escalated immediately; no further work done","self_check":"Confirmed the task is non-code: it is not. Running a helper script is writing code, which a mechanic may not do. Running node or git check-ignore needs the user's authorisation, not an agent brief. Glob was the only tool used; it lists filenames and reads no pixels. No file written, no command run, no tracked file touched."}
```

Its stop reasons, in its words: "A mechanic never writes code, not even a throwaway script"; "Running `node` on that script, and
the one `git check-ignore` ... both need the user's per-task authorisation under §9 and §12. The orchestrator's brief is not
that authorisation"; "`after\zoom\` was not created, and no output was written under `reports\`." The reviewer did not
re-dispatch and did not use its second mechanic: the refusal is a reading of section 9 that an agent cannot overrule, and
whether the owner's authorisation for this run covers a workstation pixel read is for the orchestrator and the owner.
