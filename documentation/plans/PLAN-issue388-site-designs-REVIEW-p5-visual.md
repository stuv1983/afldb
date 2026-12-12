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

## 0. Flagged at the top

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

## Appendix A. Sub-agent returns

V3 dispatched no sub-agent and ran no command. V1b dispatched two mechanics:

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
