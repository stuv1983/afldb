# ISSUE-388 P6: Stats Desk targeted investigation (18 Dec 2026)

Owner brief: third owner checkpoint decision of 18 Dec 2026 (FR READY, CA READY, Stats Desk HOLD, Classic stays live). This is
an investigation only. No source, CSS, test, build, DEV state, database or production change was made. Stats Desk stays HOLD.

## 1. What was run, and against what

- Build measured: the kept loopback Stats Desk build `/mnt/ssd/afldb-i388-p6-sd-20261217T1340Z` (11eabb7a, design stats-desk,
  BUILD_ID fKDTng1jnC4-W50TPw4_H) on 127.0.0.1:3893 against afldb_dev. It was started with the kit's `serve.sh` (slot budget
  6 of 30) and stopped afterwards. No 389x listener remains.
- **Same release as DEV:** the five compiled CSS files the DEV release `3208d9297130-xT7plZUB6SQmhSgDQYl_E` serves
  (474ede02…, 681b6dcf…, a0bf9893…, afb92ad5…, d759cfba…) are byte-identical (sha256) to the five the measured build serves.
  `git diff 11eabb7a 3208d929 -- src/` changes 5 lines of comments in `stats-desk.css` and nothing else. Same database
  (afldb_dev), same Chromium (151.0.7922.34, the host's Playwright).
- DEV can only show Stats Desk through a signed-in Draft Mode preview. Admin 21 is disabled, so DEV's own preview was not used.
  Under the rules above, the measured build renders exactly as a DEV preview would.
- Three read-only probes (page loads only, run tag `afldb-issue388-p6`, no `/search` page, report: 0 logging, 0 beacons):
  `sf-diag.cjs` (geometry), `sf-diag2.cjs` (/draft/2024 rows, shell widths), `sf-diag3.cjs` (candidate corrections tried
  as TEMPORARY in-page style overrides, never saved).
- Evidence: host `/mnt/ssd/afldb-i388-p6-vrpack-20261218T0623Z/sfdiag-20261218/`; local copy (gitignored)
  `reports/ui-evidence/2026-12-18-issue388-p6-sd-targeted-investigation/`. The 18 Dec visual review pack is untouched.

## 2. Semi Final 2026 at 1024 px: reproduced

| Measure | Value |
|---|---|
| Scroll window (`clientWidth`) | 420 px |
| Table width = its min-content width | 428 px (max-content 482) |
| Hidden at scroll 0 | 8 px |
| Last cell inline-end padding | 6 px |
| Glyph cut of "CROWD", "59,725", "36,026" | **2 px each** (text right 710, visible right 708) |
| Right shade at scroll 0, current build | max darkness 8/255 (a full shade is 123/255) |

Reproduced exactly as the review pack reported. Frames: `out/sf-1024-start-region.png`, `out3/cue-compare-zoom-right-edge.png`.

## 3. Root cause (three facts together)

1. **The column is narrow at 1024 px.** The shell is 232 px left rail + 532 px `main` + 260 px Compare tray
   (`aside.ds-sd-tray`). `main` has 40 px inline padding, which leaves 452 px. A round card (`.ds-round`, `stats-desk.css:1971`,
   `padding: 6px 14px` + 1 px border) leaves 422 px, and the region's 1 px borders leave a 420 px window.
2. **The table cannot be narrower.** `width: 100%` gives the table the larger of the window and its min-content width. Every
   column is already at its minimum: date fixed at 5rem (80), home `min-width: 5.5rem` (88), score nowrap "120–106" (68),
   away and venue at their longest word ("Adelaide" 68, "Stadium" 64), crowd nowrap "59,725" (60). They total 428 px.
   The match-list block (`stats-desk.css:3062-3065`, ≤1599.98 px) sets `padding-inline: 6px`, so only 6 px of padding guards
   the last glyph. The cut is (min-content − window) − end padding = 2 px. It depends on the data: QF has 6 px hidden
   (flush, no cut), EF 15 (9 px cut), GF 17 (11.4 px cut), PF 33 (27 px cut).
3. **The scroll cue cannot show a small overflow** (`stats-desk.css:2920-2928`). Two paper-coloured covers, 1.75rem
   (28 px) wide with `background-attachment: local`, 40 % solid then fading, move with the content. They sit above two
   0.5rem shades fixed to the window. At scroll 0, the right cover sits only `overflow` px beyond the window edge, so it
   hides the shade until about 27 px are hidden. The measured right-shade darkness at scroll 0 is: 2 px hidden 0, 6 px 4,
   8 px 8, 10 px 15, 15 px 40, 17 px 54, ≥ 27 px 123 (full). Dark theme behaves the same way (8 px: 8; 6 px: 3; 10 px: 14).

So the clipping is not a stray rule. Hiding part of a table that is wider than its window is the scroll region working as
designed. **The defect is that 1 to about 26 px of hidden content gets a faint shade or none at all**, so the reader has no
sign that anything is hidden, and when the overflow is larger than the end padding, glyphs are visibly cut.

**Why the audit missed it:** `tools/region-audit.cjs` classes a weak right cue as `PADONLY` when `hidden ≤ pad + 2`. For the
Semi Final, 8 ≤ 6 + 2, so the 2 px glyph cut was recorded as padding only (`results/r8-audit-finx-sd.txt`).

## 4. Missing edge shades, QF 2026 and match 4866: same cause

| Table (1024 px) | Hidden | End padding | Glyph cut | Right shade now |
|---|---|---|---|---|
| Qualifying Final 2026 | 6 px | 6 px | 0 (flush) | 4/255 |
| Match 4866 periods | 10 px | 10 px | 0 (flush) | 15/255 |

Both are at min-content (426, 460 px) in 420 and 450 px windows. The shade is suppressed by the 28 px local cover (fact 3).
Head-row cells have an opaque `--bg-subtle` background, which covers the shade in the head row with or without a fix. On
these tables the left shade is always covered by the pinned first cell's opaque `--bg` (by design).

## 5. Remaining 2-10 px table-width differences: same cause, no text cut

Every one is at its min-content width in a 450 px window with 10 px end padding: Seasons 456.56 (7 hidden), Family
leaderboard 455.78 (6), season leaders 454.3 (4), full vote count 456.14 (6), match 16491 periods 452 (2), match 4866 460 (10).
No glyph is cut. The hidden strip is padding, and its shade is invisible for the reason in fact 3.

**Scope is wider than the six tables.** At 1024 px, /seasons/2026 has 31 match tables. All 31 scroll and 30 cut a glyph at
scroll 0 (largest 52 px, Round 1 and Round 24). /seasons/2010 has 26 of 27 cutting, 1990 has 25 of 27, 1925 has 20 of 20. Tables that hide
27 px or more show the full shade, which is the accepted scroll behaviour (ruling I-6). Tables that hide less show a weak
shade or none (SF, QF, EF, GF, and others). The final audit already lists `CUE-R` at 1024 on /seasons/1964 PF, /seasons/1983
QF and PF, and two venue tables.

## 6. /draft/2024: excessive empty vertical space

| Width | Window | Table (min-content) | Rows: median / max height | Table height |
|---|---|---|---|---|
| 1024 | 450 | 843 (393 hidden) | 120 / 162 px | 5,542 px |
| 1280 | 706 | 843 (137 hidden) | 120 / 162 px | 5,542 px |
| 1440 | 866 | 866 (fits) | 99 / 141 px | 4,660 px |

Cause: in every row the tallest cell is "Drafted from" (`origin`); at 1440, 49 of 50. Above 761 px, `stats-desk.css:1520-1527`
lets `player`, `club`, `origin` and `signing` wrap "so a wide text table fits its region" (P2-F001). At 1024 and 1280 the table
cannot fit, so it is laid out at min-content. That squeezes `origin` to 115.8 px, the width of its "DRAFTED FROM" header, and the
`/`-separated origins wrap to 6 or 7 lines (for example "South Melbourne Districts/Caulfield Grammar/Sandringham U18"). That
column is off-screen (393 px hidden), so the reader sees rows 6 or 7 lines tall with one-line cells. The pinned Selection cell
is nowrap and 224 px wide, half of the 450 px window. Frames: `out2/draft-2024-1024-rows.png`, `out3/draft-2024-1024-now.png`.

## 7. Candidate corrections tried in-page (temporary overrides; measured, not implemented)

**C1. Scroll cue (recommended; it addresses §2, §4 and §5 as one cause).** In the one rule at `stats-desk.css:2920-2928`,
replace the two 1.75rem faded `local` covers with solid covers `calc(0.5rem + 2px)` wide. Measured right-shade darkness at scroll 0
(light): SF 8 → 107, QF 4 → 73, EF 40 → 123, 4866 15 → 123, Seasons 6 → 90, 16491 (2 px of padding) 0 → 8.
Dark: SF 8 → 102, QF 3 → 71, 4866 14 → 119. These were unchanged at 0: a table that fits (SF at 1100, light and dark;
season leaders at 834), the right edge at maximum scroll, and the left edge at scroll 0. Zoom: `out3/cue-compare-zoom-right-edge.png`.
C1 does not remove the 2 px glyph cut. It turns it into a cued scroll, the same accepted state as the PF and round tables.

**C2. Make the match lists fit at 1024 (tried, not recommended).** Date column 4.25rem plus round-card inline padding 6 px,
761-1599.98 px only. On /seasons/2026 cutting tables go from 30 to 20 of 31; 2010 from 26 to 16; 1990 from 25 to 18; 1925 from 20 to 8.
It does not remove the class and its result depends on the data. Making every table fit would need a shell change at
1024 px (the Compare tray), which is broad.

**C3. /draft/2024 (draft-year page only).** (a) `origin` min-width 14rem: at 1024 the median row goes from 120 to 57 px and
the table from 5,542 to 3,001 px, but at 1440 the table starts to scroll (85 px). (b) Selection may wrap, 9rem: the pin
goes from 224 to 144 px, and at 1440 the median row goes from 99 to 78. (a)+(b): 1024 median 57, 3,001 px; 1440 hides 5 px (padding
only, a new small overflow). A final value for (a) near 13rem would need its own measurement so that 1440 still fits.

## 8. Proposed regression tests (with any approved correction)

- `tests/site-design.test.ts:3643` (the static cue assertion, `no-repeat local` x2): assert the cover size equals
  `calc(0.5rem + 2px)` and that the cover gradient is solid (no transparent stop), so a cover wider than the shade cannot
  come back.
- Measured check (kit `region-audit.cjs`): add a glyph test. Text right edge beyond the visible window at scroll 0 with
  right-shade < 25 % is a failure regardless of the `pad + 2` tolerance. That closes the gap that classed SF as PADONLY.
  Re-run Stats Desk at 1024 l/d plus 360/390/760/834/1440 on the route set.
- C3 if approved: a static selector test scoped to `[data-ds-page="draft-year"]`, plus a measured row-height and
  overflow check at 1024, 1280 and 1440.

Prepared by the main session, 18 Dec 2026. Nothing implemented; awaiting the owner.
