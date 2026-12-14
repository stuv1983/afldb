<!-- DOC | Independent reviewer verdict on the P5 O-1, O-6, Item N, Item P and F-V5b-02 after-evidence at Y prime -->
<!-- DOC DISCIPLINE | Soft ceiling: 500 lines. One topic per file; structure under ## headings.
     The DOC line above feeds `phaneslight doc-index`, keep it accurate; it is this file's line in _index.md.
     If this file exceeds the ceiling: split it into a same-named folder of focused topic files;
     carry both header lines into every part; update every inbound reference in the same change set;
     finish by running `phaneslight doc-index`.
     Consumers: NEVER bulk-read documentation folders, read _index.md first, load only what you need.
     Audit: `phaneslight doc-check`. -->

## 1. Scope, builds and method (M7, 14 Dec 2026)

Independent verdict on the after-evidence of run 15.13 (brief `123`, contract `PLAN-issue388-p5-amendments-o1.md` 15.13 to
15.13h). Grades are on user impact in the design as rendered (R13-388-03).

- Stats Desk at Y' `67f42a15` (build `DsZL9HXMljE5PXN8geKGD`), frames `reports/ui-evidence/2026-12-14-issue388-p5-r7/`.
- Footy Record and Club Archive at Y `45a026e4` (`4E0esa6zyocaK3B8-Fu99`, `Tf-nymggS8WMpziwLKSN2`), frames
  `reports/ui-evidence/2026-12-13-issue388-p5-r6/`, admissible at Y' (only `stats-desk.css` changed).
- Read: returns `120` and `122`; `m4p-placeholder-summary.txt`, `m4-placeholder-summary.txt`; the 11 contact sheets; and the
  deciding frames at native resolution (listed per section). Sheets were read as overviews only (they are downscaled when
  read); every verdict below rests on a native frame or is marked measured-only.
- I ran no command and wrote no code. I attempted one `afldb-mechanic` dispatch (8x nearest-neighbour crops and ink-column
  reads of the placeholder ends, and r6/r7 diff crops for F-M4p-04); the permission system **denied** it, so no pixel-count
  evidence exists for section 4 or section 8, and nothing was written under `review/`. No sub-agent return exists.

## 2. O-1 (Stats Desk pinned row identity, 760 px and narrower)

**Verdict: RESOLVED.** No C-012 regression.

| Width | Light | Dark | Deciding evidence |
|---|---|---|---|
| 360 | PASS (seen) | PASS (seen) | board window 166, square column 144, 72 of 72 last-column squares inside; pins 156 of 156, problems 0 |
| 390 | PASS (seen in crop sheet) | PASS (seen) | window 196, column 144; o1-pin 0 problems |
| 760 | PASS (seen) | PASS (seen) | empty-axis board no longer scrolls (cell 188.66); players pin opaque with the club column sliding under it |
| 761 | PASS (seen, boards and P1a) | measured only | 170 regions, 0 sticky-left cells |
| 834 | measured + sheet | measured + sheet | 0 sticky cells, long-row problems [] |
| 1440 | measured + sheet | measured + sheet | 190 of 193 frames byte-identical to r6 (section 8) |

What the native frames show:

- **Empty-axis board, the (B) fix.** `live/sd/.../grid-empty-axis__360x780__light__scrolled-board-0.png`,
  `probe/sdYp/P1b__sdYp__360__light.png`, `P1b__sdYp__390__dark.png`: the row question is pinned, opaque and edged; the
  last-column square ("No data" plus its note, now wrapped to three lines) is wholly visible beside the pin; at 390 the
  previous column is partly visible between pin and last column, cut cleanly at the pin edge, not bleeding through.
  `P1b__sdYp__760__dark.png`: all three squares visible, note on two lines, no scroll.
- **Long question.** `probe/sdYp/C-012__sdYp__360__light__long-row-label-max-scroll.png`: the 69-character label wraps to
  four lines in the pin; the square beside it is whole. This is the P1c form-mode board, a labelled substitute: **no image
  exists of `grid-long-row` or `grid-long-col` at 360/390** (F-M6p-01). Those two instances are measured-only (P9: window
  166/196, 3 squares inside, problems []); I accept the substitute as visual proof of the wrap behaviour and record the two
  catalogue instances as `VISUAL: UNVERIFIED` (INFO, no work).
- **Solved board (C-012).** `C-012__sdYp__360__dark__solved-max-scroll.png`: pin and last column whole, links underlined
  and legible.
- **Non-board tables.** `P4-players-default__sdYp__360__light.png`, `P4-ms-example-1__sdYp__360__light.png`,
  `P4-compare-modern__sdYp__360__dark.png`, `P4-players-default__sdYp__760__light.png`: identity column pinned, opaque, a
  visible 1 px edge in both schemes; neighbour columns disappear under the pin without show-through.
- **Edge paint.** Visible in every native frame read, both schemes (measured ePaint minimum fraction 0.91, threshold 0.90).
- **Desktop.** `P1a__sdYp__761__light.png`: no pin, three columns as before.

Not shown on DEV: DEV serves Classic, so O-1 is loopback evidence only (section 9).

## 3. Item N and the "What happened" wrap (after-siren table)

**Item N: RESOLVED at 360/390 (seen); 760/761 measured-only. Wrap: RESOLVED at 360/390 (seen); 760/761 measured-only.**

- `probe/sdYp/P9siren__sdYp__360__light__s-Nplus1.png`: the player column is pinned as soon as it would scroll away;
  "Nasiah Wanganeen-Milera" wraps to two lines inside the pin; club and opponent pass under it cleanly.
- `P9siren__sdYp__360__light__s-star.png`: with the column in view, every "Goal after the siren to win" cell is complete
  on two lines beside the pinned player; no ellipsis, no inner scroll, no truncation. Owner requirement 15.13f ("complete
  cell can be read without additional horizontal scrolling once that column is in view") is met.
- `live/sd/.../nl-after-siren-event__360x780__dark__scrolled-nl-answer-0.png` (full height, dark): at maximum scroll the
  column is partly under the pin and the match date is whole; rows are uniform; the longer cell ("...siren in ... to win",
  Luke Shuey row) wraps and stays inside its row. Date and identity formatting unchanged.
- Numbers: N 241.02; column 6 = 160 px; windows 184 (360) and 214 (390); 62 cells wholly inside; controls behave
  (rule deleted FAIL, restored PASS); wrap isolation 8 of 8.
- **No frame of this table exists at 760 or 761** in r7 (P9 reads only; at 760 max scroll 193 < N so the pin verdicts are
  N/A by design and identityVisible PASS). Those two widths are `VISUAL: UNVERIFIED`, measured PASS. INFO: the risk is low
  because at 760 the pin never engages and 761 is outside the media block.

## 4. Item P (placeholder fit at 360 and 390)

**Stats Desk: NOT RESOLVED at 360 (390 RESOLVED). Club Archive: NOT RESOLVED at 360 (390 RESOLVED). Footy Record page
field: RESOLVED by sight at 360 and 390, but the >= 4 px clearance is not confirmed.** New finding **F-M7-01 (MED)**.

The widest AFL string is `Try “Scott Pendlebury”, “Dustin Martin”, “Lance Franklin”…` (`src/lib/site-settings.ts:523`); its
last character is one ellipsis glyph (three dots).

| Frame (widest-at-rest, AFL) | What the image shows | Probe margin |
|---|---|---|
| SD 360 light, `r7/placeholder/sd/i1__stats-desk__afl__360__light__widest-at-rest.png` | ends `”.` (one dot) with blank field after it | 9 |
| SD 360 dark, same folder | ends `”.` (one dot) | 9 |
| SD 390 light | ends `”…` (three dots) | 39 |
| CA 360 light, `r6/placeholder/ca/i1__club-archive__afl__360__light__widest-at-rest.png` | ends `”..` (two dots) | 11.92 |
| CA 360 dark | ends `”..` (two dots) | 11.92 |
| CA 390 light | ends `”…` (three dots) | 41.92 |
| FR 360 light, `r6/placeholder/fr/i1__footy-record__afl__360__light__widest-at-rest.png` | ends `”…` (three dots) | 21 |
| FR header field at 360, `r6/live/fr/.../search-none__360x780__light.png` | reads "Find a player or ask a questio" (final "n" missing) with blank field after it | 8 |

**F-M7-01 (MED, design; three designs).** At 360 the placeholder is clipped short of the field's content edge in spite of
a positive measured margin, and the amount lost tracks the margin: 9 loses two dots, 11.92 loses one, 21 loses none, and
the Footy Record header at 8 loses a whole letter. In every clipped frame there is unused field to the right of the cut.
That pattern says the text's real box is roughly 15 to 20 px narrower than the box `i1-probe.cjs` measures against
(`textWidth 317 in 326`, where 326 is the input's content width).

- **Probable cause (not confirmed; I hold no browser-documentation tool).** The fields are `input[type="search"]`
  (`stats-desk.css:2707`). Chromium lays out the native clear button (`::-webkit-search-cancel-button`) even while the field
  is empty and merely hides it, so the inner text box is narrower than the content box by the button's width. No rule in
  `src/` styles that pseudo-element (Grep: 0 hits). The typed-page frames show the button occupying that strip. The
  orchestrator must confirm this against the browser before acting on it.
- **Failure, concretely.** Viewport 360, Stats Desk or Club Archive `/search`, empty field, rotation reaches the Pendlebury
  example: the trailing ellipsis shows one or two dots. Footy Record header at 360 on every page: "questio".
- **What it invalidates.** Every margin in `m4p-placeholder-summary.txt` and `m4-placeholder-summary.txt` is overstated by
  the same amount, so "strings under 8 px: 0" and the owner's "at least 4px clearance" (15.13f) are **not** shown. Rows whose
  measured margin is under about 20 are suspect: SD 360 (9) and 501 (13.4); CA 360 (11.92), 550 (8), 681 (9); FR header 360
  (8), FR page 481 (20) and 360 (21, real clearance likely 1 to 5 px). No frame exists at 480/481, 500/501, 549/550 or
  680/681, so "no clipping immediately above or below the breakpoint" is `VISUAL: UNVERIFIED`; the 501, 550 and 681 rows are
  unchanged from before this run (pre-existing if clipped).
- **User impact.** Names stay readable; what is lost is part of a trailing ellipsis on one of six rotating examples at 360,
  and one letter of the Footy Record header prompt. On impact alone this is LOW. It is graded MED because an explicit owner
  acceptance criterion is recorded as met on a measurement the images contradict, and because my reading is by eye at native
  resolution (the pixel-read dispatch was denied).
- **Smallest plan (orchestrator executes; owner chooses fix-now or accept-and-track).**
  1. Confirm: on a loopback build, read the placeholder's rendered right edge against the inner text box (or an 8x crop of
     the four 360 frames above). Acceptance: three dots countable in SD and CA at 360, light and dark; "question" complete in
     the Footy Record header.
  2. If confirmed, either (a) accept as LOW and track with the measured evidence, correcting the recorded margins; or
     (b) one design-scoped rule per design inside the existing narrow block that removes the hidden clear button's layout
     space while the field is empty (for example on `:placeholder-shown`), typed state untouched; then re-run the placeholder
     matrix with the probe measuring against the real text box. (b) is a CSS change to all three designs and reopens capture.
  3. Risk of (b): the clear button's appearance on first keystroke shifts nothing visible if scoped to the empty state, but
     this turns on browser behaviour I could not verify; check Classic is untouched (E1).

Other Item P requirements, from the frames:

- **Readability, font, contrast.** 12 px placeholder legible in all three designs, both schemes (frames above plus the
  dark variants); measured contrast 7.65 / 5.96 / 6.19.
- **Typed text (R17-388-01).** `…__typed-page.png` in each design: user text at full size, caret at the end, clear button
  visible, letter-spacing normal. PASS. Both R17-388-01 frame kinds exist for all three designs.
- **CA letter-spacing.** -0.24 px on the placeholder only; typed text normal; no visible crowding at 12 px. PASS.
- **Populated / today-empty.** Frames show mid-typewriter states ("Sea", "Search players, clubs"), as expected.
- **CA card flush at 549 and narrower (R17-388-08, INFO).** `r6/live/ca/.../search-none__360x780__light.png`: the enquiry
  card runs edge to edge with its dark spine on the left viewport edge; field and button keep about 10 px from the edges.
  It reads as deliberate and nothing is cut. INFO; owner eyeball if wanted.

## 5. F-V5b-02 (Footy Record wrapped square link, P8)

**Verdict: RESOLVED.** `r6/probe/frY/P8__frY__360__dark__lines.png` (and the 390 and light variants in the crop sheet,
section E): "SCOTT / HARDING" wraps to two lines in the last column; both line boxes are outlined to the right of the pin
edge and inside the region; the drill-down frames for line 1 and line 2 both show "X+ CAREER GAMES (50) x PLAYED IN A
DECADE (2010)". Rects 209..290 and 209..296 at 360, 239..320 and 239..326 at 390, inside pinRight..regionRight. This is a
real wrapped link in Footy Record. (The Stats Desk P8 is SYNTHETIC, since no Stats Desk square link wraps; not part of
this finding.)

## 6. O-6 (360 coverage)

**Verdict: P5 is verified at 360 in all three designs for layout, overflow, pins and boards, with the residuals below.**
The three 360 supplements (83 instances by two schemes each) show no blank, broken or sideways-scrolling page at overview;
measured page overflow 0 on 183 Stats Desk loads; Footy Record and Club Archive as return `114`.

Residuals at 360 (every one):

1. F-M7-01: placeholder clipped in Stats Desk and Club Archive page fields and the Footy Record header field (MED).
2. Decision-1 over-wide columns in all three designs (LOW, section 7).
3. Club Archive St Kilda squad window 119.4 px (LOW, decision 2, tracked with O-2).
4. Footy Record P1a/P1c r3 at 360/390: recorded since 13 Dec as a method limit of the box-centre hit on a wrapped link;
   P8 per-line hits decide and pass. Not deciding, no grade change.
5. Stats Desk `grid-long-row` / `grid-long-col` at 360/390 and the after-siren table at 760/761: measured PASS, no frame.
6. P1 to P4 pages are **not** claimed at 360.

## 7. Decision-1 LOW register and decision 2

**D-1: LOW, confirmed.** In the frames the over-wide columns are reachable and their links usable:

- SD `P4-ms-example-1__sdYp__360__light.png` (venue column 204 px in a 182 px window at max scroll): venue names complete
  at the right edge, date links whole in the pin. The (c) FAIL here is `cLow` (last column over-wide, right edge inside the
  region); 0 `cSTOP`.
- SD `P4-players-default__sdYp__360__light.png` (clubs column 333 px): end state shows PREM and BROWNLOW whole beside the
  pin; the clubs column is read in two takes while scrolling.
- SD compare match-by-match (col 2, 186 px), `nl-coach-record` (238), `aflw-results-players` (221): same class, listed in
  `m4p-low-overwide.txt` (176 per-scheme entries, 123 grouped rows).
- CA `P4-players-default__caY__360__light.png` (col 1 367.59 px): same picture; FR players col 1 323 px; CA compare col 2
  204.59 and ms-example col 4 255.59 (`m4p-fr-ca-p4.txt`, 0 FAIL).

Nothing in the images is worse than "read in two takes": no cell is unreachable and no link is covered at every scroll
position. LOW stands per design and width as registered.

**D-2: LOW, confirmed.** `r6/live/ca/.../match-16726-bv-full__360x780__light__scrolled-squad-st-kilda-2.png`: the pin is
wide because "Nasiah Wanganeen-Milera" stays on one line; T, HO and BV are whole beside it; 0.6 px under the 120 px guide
is not perceptible. Tracked with O-2.

## 8. Residuals and regressions

**F-M4p-04 (r6 vs r7 non-board Stats Desk frame differences): INFO, cause probable, not pixel-confirmed.**

- `search-none` at 1440/834/390/360 (8 to 73 px, inside the page search field): the empty-field placeholder is a
  typewriter animation; the Club Archive and Footy Record `search-none` frames in this evidence are visibly caught
  mid-word. Same class as the six typewriter-timing pairs recorded at Y. Not a layout change.
- `nl-coach-record` 1440 dark (6 px at x910-911, 1 level) and the four scrolled-squad frames (3 to 5 px, 1 level): a
  one-level difference in one to three channels is below anything a person can see; consistent with anti-aliasing noise at
  an edge. Cause not established; no user impact.
- I could not view r6/r7 crops side by side (dispatch denied). If the owner wants the cause closed, one 4x crop pair of
  `search-none__1440x900__dark.png` settles the first bullet.
- The 12 `grid-empty-axis` frames at 360/390 (+51 px) are the intended (B) change.

**Nothing else new** in the sheets or native frames beyond F-M7-01. Sheet substitutions at 834 (F-M6p-02) are labelled and
do not bear on any verdict here.

## 9. Final answer for the owner

- **Verified in images:** O-1 on Stats Desk at 360, 390 and 760 in both schemes (pinned identity visible, opaque, edged;
  board squares whole beside the pin, including the empty-axis board; long question wraps); desktop unchanged at 761 and
  wider; the after-siren player pin and "What happened" wrap at 360 and 390; the Footy Record wrapped square link
  (F-V5b-02); P5 layout at 360 in all three designs.
- **Not resolved:** the 360 placeholder fit in Stats Desk and Club Archive (the trailing ellipsis is cut), and the Footy
  Record header prompt at 360 loses its last letter. The recorded clearances (9, 11.92, 8 px) do not match the pictures
  (F-M7-01, MED). Small visual loss; the decision is fix now (reopens capture) or accept as LOW and track.
- **LOW, accepted by decision:** over-wide columns read in two takes (all three designs, 360/390); Club Archive St Kilda
  squad window 119.4 px at 360.
- **`VISUAL: UNVERIFIED`:** DEV (it serves Classic, so none of this is viewed there); after-siren at 760/761 and Stats Desk
  `grid-long-row`/`grid-long-col` at 360/390 (measured PASS, no frame); placeholder clipping at the breakpoint pairs
  (480/481, 500/501, 549/550, 680/681: no frames, and the measured margins are not reliable); the cause of the 1-level
  frame differences.

## 10. End gate (N9), 14 Dec 2026 (brief `143`; the brief's "section 8", numbered 10 because 8 and 9 exist)

**Verdict: PASS. No CRIT, HIGH or MED. Merge-ready on the owner's condition "no unresolved in-scope HIGH or MED".**
Scope: commits `eebdd132`, `45a026e4`, `67f42a15`, `fe553e80`, `c362c19b` over PR #69 head `2fba395a`, read from the working
tree at `c362c19b`. I ran no command, wrote no code and spawned no agent. Sections 4 and 9 above describe Y' and are superseded
for F-M7-01 by the Y'' evidence below; they are left as written.

**Method and limits.** I read the rules and static cases on disk, not a diff (no Git). What I did not re-derive and rely on
others for: the changed-file list and "forbidden zones empty" (closure `142`; `results/n3-summary.txt` item 0 for Y' to Y'');
test, typecheck and lint results (closure `142`); every image (`124`, `140`, `142`); the `SHA256SUMS` digests (the entries
exist; not re-hashed). A Grep of `src/` for the run's markers finds them only in the three design stylesheets.

### 10.1 Code

- **Scope of every rule.** Each selector starts at its design wrapper (`.site-design.ds-root.ds-<design>[data-site-design=…]`),
  so no Classic page can match. Stats Desk O-1 (`stats-desk.css:2781-2871`) is inside `@media (max-width: 760px)` and names the
  eight P5 page ids or `/search` `.ds-p5-nl .table-wrap`. I2 rungs: SD `:2716-2728` (500 px), CA `club-archive.css:2798-2812`
  (549 px), FR `footy-record.css:2983-2996` (480 px), each on the P5 `/search` block only. F-M7-01: SD `:2742`, CA `:2286`
  (`/search` only), FR `footy-record.css:570` (header field, every Footy Record page, as approved).
- **O-1 on a table that does not scroll.** A sticky cell with no overflow is static; the only effect is the 9rem / 10rem floor
  and wrapping. The eight P5 pages use single-row heads (`sd-p3-parts.tsx:89-95`, `sd-parts.tsx:66-68`, `sd-p5-parts.tsx:104`);
  none uses `DsStatTable`'s two-row grouped head, where `thead tr > :first-child` would pin a sub-head. `SdTable`'s empty row
  keeps its first cell and spans the rest (`sd-p3-parts.tsx:103-108`), so the pin still lands on the identity. No regression.
- **NL pin and `:has()`.** The sticky rule is one selector list (`:2828-2830`); a browser without `:has()` drops the whole
  list, so body and head lose the pin together and the table falls back to its pre-O-1 state. No half-pinned state.
- **I2 negative margins.** SD -6 inside 16 px of main padding; FR -12; CA -16, which makes the card exactly viewport-wide.
  Measured overflow 0 at 360, 390 and the bounds (`results/n4-summary.txt` items 5 and 1; `n5s-summary.txt` section 4).
- **Cancel-button rule, value set without an input event.** `:placeholder-shown` follows the field's value, not events, so a
  scripted or server-rendered value restores the button; `n4-summary.txt` item 3 (populated on load, 12 loads) agrees. While
  the typewriter holds an empty placeholder the button may re-enter layout, with nothing to clip.
- **Static cases fail without their fix.** F-M7-01 (`tests/site-design.test.ts:1670-1735`): exactly one rule per design, right
  selector, no media, placed after the colour rule, no other stylesheet; `placeholderFit(317, 311, 326)` is -6 and fails, NaN
  fails closed. O-1 (a)-(h), (g2), the wrap and P-bounds each assert a count or exact value that is 0 or absent without the
  rule. The capture spec gates on the text area (`site-design-capture-p5.ts:486-489, 663-665, 723-724`).
- **Boundaries.** No P5 `/search` placeholder under 12 px (P-floor case); one letter-spacing, CA `-0.02em` on `::placeholder`
  only; the full-recapture waiver is used for the Y'' change alone and the admissibility table (plan 15.13q) names the three
  groups carried by scope or re-take without an A/B test.

### 10.2 Records (commit `c362c19b`)

Spot checks against `p5/results/`, all equal unless marked:

1. SD page 360 -6 to 9, 501 -1.59 to 13.41 (`n4-fail-before-pass-after.txt:9,15`).
2. CA page 360 -4.08 to 11.92, 550 -8 to 8, 681 -6.87 to 9.13 (`:139,145,149`).
3. FR header 360 -8.11 to 7.89, 761 1.94 to 17.94 (`:91,105`); Home SD -21, FR -8.11 unchanged (`:47,114`).
4. pw-live sd 38/0, fr 37/0, ca 35/2 (`n4-pw-live-*.txt:3`).
5. Deletions 1269 (`m6-cleanup.txt:17`) and 580 (`n5-cleanup.txt:79`); 1849 in `IssuesIndex.md` is their sum.
6. Build ids at Y'' (`n3-h-build-records.txt`) and the N5s ids (`n5s-builds.txt`), with both host cleanups.
7. Crop sheet 3200 x 4694, `522585c6…0d98`, 12 NO FRAME cells (`n5s-summary.txt:214-216`; `n5-cleanup.txt:70` holds the
   superseded first build).
8. Masked comparison SD 1074/1085, FR 784/1049 with 259 inside-only (`n4-masked-comparison.txt:10-13, 27-30`).
9. E1: 139 + 38, styles 798/798, +26 B, pw-classic 6/6/4 (`n3-summary.txt:19-23`).
10. **Not equal (LOW):** "button visible once typed (36/36)" (`EYEBALL-20261214.md:33`, plan 15.13p). `n5s-summary.txt` lists
    16 loads with the button in layout in the typed, hover and typed-again frames: 32 or 48, never 36. The figure comes from
    return `139`. Every listed frame passes, so the conclusion stands.

No record claims owner acceptance of E10 or the evidence, a P5 exit, P6, acceptance of the Home clipping, or P1-P4 at 360:
`README.md` E10 says "NOT yet satisfied"; `IssuesIndex.md` row 388 and `issues.md:56933-56939` say "not merged, not exited";
the owner file opens with "nothing here is accepted on your behalf". The open Home clipping (R20-388-05) is visible to the
owner in `EYEBALL-20261214.md:73-78`, `CHANGELOG.md:41`, `IssuesIndex.md` row 388, `issues.md:56938` and `README.md:194-196`.

### 10.3 Findings

| Id | Grade | Where | Finding |
|---|---|---|---|
| R21-388-01 | LOW | `EYEBALL-20261214.md:33`, plan 15.13p | "36/36" typed frames is not derivable from `n5s-summary.txt` (32 or 48). No work. |
| R21-388-02 | INFO | `CHANGELOG.md:39` | "header search boxes … in every design": the Club Archive header placeholder is hidden by design at phone widths. |
| R21-388-03 | INFO | `footy-record.css:2983-2996` | FR `/search` page field at 481 keeps exactly 4.00 px (not covered by the rule; at the gate, not under it). |
| R21-388-04 | INFO | this review | Digests, the diff file list and test results were not re-derived here (no commands). |
