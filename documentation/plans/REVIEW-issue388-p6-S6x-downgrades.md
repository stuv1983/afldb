<!-- DOC | Supplementary review S6x for AFLDB-ISSUE-388 phase P6: independent CONFIRM or REVERSE on three severity downgrades, against original frames and fresh measurements -->
<!-- DOC DISCIPLINE | Soft ceiling: 500 lines. One topic per file; structure under ## headings.
     The DOC line above feeds `phaneslight doc-index`, keep it accurate; it is this file's line in _index.md.
     If this file exceeds the ceiling: split it into a same-named folder of focused topic files;
     carry both header lines into every part; update every inbound reference in the same change set;
     finish by running `phaneslight doc-index`.
     Consumers: NEVER bulk-read documentation folders, read _index.md first, load only what you need.
     Audit: `phaneslight doc-check`. -->
# AFLDB-ISSUE-388 P6: S6x supplementary verdict on three severity downgrades (16 Dec 2026)

Reviewer: `afldb-reviewer` (brief 112). Fresh pass; the S6a item 9 dispositions were not relied on.
Inputs read from disk: `s4v-findings-index.md` rows 130, 171, 181, 182; `AFLDB-ISSUE-388.md` 7k row
"F-S4v rulings (orchestrator 6)"; plan E9 (`PLAN-issue388-p6-execution.md:164`); `src/components/SearchBox.tsx:57-114`;
`s6x-downgrade-measurements.md`, `s6x-controls.txt`, return 107. No shell, no sub-agent, no code edit.

## Verdicts

| | Downgrade | Verdict | Grade that stands |
|---|---|---|---|
| a | F-S4v-e5-01 / -02 MED to LOW | **CONFIRM** | LOW |
| b | F-S4v-fr-wide-v24-1 MED to INFO | **CONFIRM** | INFO |
| c | F-S4v-ca-wide-v33-1 HIGH to INFO | **CONFIRM** | INFO |

## (a) Stats Desk 1440 tables: CONFIRM LOW

What the frames show. Original `aflw-players__1440x900__light.png` (SD): table cut inside its region at a
half-visible TACKLES, PREM out of view, Compare tray in its own column at the right, no overlap. Original
`aflw-ms-results__1440x900__light.png`: VENUE text cut at the region edge ("Coffs Harb", "Alberton O").
Fresh `sd1440` frames, all 6 overflowing routes, light and dark, start and max (24 frames): at start the last
columns are out of view; at max PREM and full venue names ("Coffs Harbour International") are wholly inside the
region; the pinned PLAYER / DATE cell is whole and opaque at both positions in both schemes.

Why LOW is right. Plan E9 fixes the standard: "reachable and clickable = pass, over-wide recorded LOW". The fresh
measurements prove each limb rather than assert it: named focusable region 12/12, ArrowRight / wheel / Shift+wheel
reach max 12/12, last head and body cell wholly in view at max 12/12, identity 108/108 hit-testable, tray overlap 0
with a 40 px gap. No value is unreachable by pointer or keyboard and nothing is covered. MED would need a failed
limb; none failed. The range to scroll is 67 to 120 px.

Not covered by the fresh measurements (stated; neither reverses the verdict):
- The sorted states (`Sort by` Tackles / Premierships on `/aflw/players`) were not captured at 1440. See S6X-01.
- Whether a horizontal scrollbar is painted, and where, was not measured (headless frames show none; on a 50-row
  page it would sit below the fold). Shift+wheel and keyboard are proven, so pointer reach does not depend on it.

## (b), (c) `/aflw` placeholder "cut" at 834: CONFIRM INFO

Original frames viewed, all four: FR 834 light and dark both stop at "Search AFLW players and"; CA 834 light stops
at "...and cl", CA 834 dark at "...and clu". Each has several hundred px of empty field to the right of the last
glyph, and the two CA schemes stop at different characters on the same build and width. A clipped string cannot
end short of its box, and cannot end at a different character when only the colour scheme changes. A string
caught mid-animation does both.

Code read: `SearchBox.tsx:78-103` types one character per 40 ms from `charIdx = 1` after hydration, holds the full
string for `max(1200, intervalSeconds * 1000)` ms, then deletes. `animation = 'typewriter'` is the default (line 34).
The component is shared with Classic.

Fresh evidence: 180/180 completed strings pass (min margin FR 43, SD 48, CA 35.76 px; min font 12 px). I viewed
the field crop for every 834 and 360 case, 5 strings x 2 schemes x 3 designs x 2 widths = 60 crops: every string
is whole, closing quote and ellipsis included, with visible spare width; the tightest (360, s2 "Adelaide Crows
AFLW", "Brisbane Lions AFLW") still clears. Corrected `before__` frames at 834 (FR light, CA light) show the full
string. The negative controls show the corrected probe can fail: churn gives 4/4 frames refused and exit 4; a 96 px
field gives clearance -102 / -148 and exit 4.

Why INFO is right for both, including the HIGH. The original grades described a defect in the page: text cut with
room to spare. No such defect exists in either design; the frame was taken during the typing phase. E9's
placeholder criteria (font >= 12 px, clearance >= 4 px against the rendered text area) are met on every configured
string at every declared width. There is no user-facing failure to grade, so the capture artefact is INFO.
Nothing in the uncovered set would change this: the strings are fixed configuration and all five were measured.

## Facts from return 107 that bear on severity

| Id | Grade | Disposition |
|---|---|---|
| F-S6x-01 pixel check passes a clipped completed string | INFO, agreed | The clearance measure is the gate and it failed the control. Do not cite the pixel step alone as proof of fit. |
| F-S6x-02 End key does not scroll the region | INFO, agreed | A region with horizontal-only overflow; ArrowRight reaches max in 2-3 presses. E9 asks for keyboard reach, which is met. |
| F-S6x-03 `data-theme` null on SD 404 / unmatched | INFO, agreed | ISSUE-401 class, already tracked. |

## Findings of this pass

| Id | Grade | Where | Finding |
|---|---|---|---|
| S6X-01 | LOW | `sd1440__aflw-players__r0__{light,dark}__start.png` | On the current SD build the players table at rest ends cleanly after MARKS (no half column, unlike the original frame's half TACKLES), so nothing in the table signals two more columns. A reader who picks `Sort by` Tackles or Premierships gets rows ordered by a column that is off-screen until they scroll 120 px. All data is reachable; recorded for the readiness packet. No work. |
| S6X-02 | INFO | `SearchBox.tsx:65-114` | The typewriter has no `prefers-reduced-motion` branch. Shared with Classic and older than P6; outside this phase. Owner's call whether to track. |
| S6X-03 | INFO | `ph-r4/controls/narrow/before__footy-record___aflw__834__light.png` | The narrow control's `before__` frame shows a full-width field, so the frame does not illustrate control (ii). The control rests on its numbers (`s6x-controls.txt:30-36`), which are sufficient. |
| S6X-04 | INFO | `s6x-downgrade-measurements.md:35` | Section 3 lists shortened strings ("Try Daisy Pearce..."); the rendered and measured strings are longer (`Try "Daisy Pearce", "Erin Phillips", "Monique Conti"...`). The recorded widths (408 / 422 / 395 px) match the long strings. Wording only. |
| S6X-05 | INFO | `ph-r4/ca/before__club-archive___aflw__360__dark.png` | Out of scope, seen in passing: CA 360 "From the vault", the Brisbane v North Melbourne row drops its score onto its own line. Check it against the existing S4v LOW rows before recording anything. |

## Frames viewed (101, each opened directly)

- Original S4v (6): `raw/out/ph-fr/shots/before__footy-record___aflw__834__{light,dark}.png`;
  `raw/out/ph-ca/shots/before__club-archive___aflw__834__{light,dark}.png`;
  `raw/out/pw-live-p6-sd/images/p6/stats-desk/aflw-players__1440x900__light.png`, `aflw-ms-results__1440x900__light.png`.
- S6x `completed/{fr,sd,ca}/` (64): every `cmp__<design>___aflw__{834,360}__{light,dark}__page1__s{0..4}__served.png`
  (60); samples at 390 (CA light s2), 760 (SD light s2), 761 (FR dark s2), 1440 (CA dark s2).
- S6x `ph-r4/` (5): FR `before__...__834__light`, `...__360__light`; CA `before__...__834__light`, `...__360__dark`;
  `controls/narrow/before__footy-record___aflw__834__light.png`.
- S6x `sd1440/p6/` (26): `sd1440__{aflw-players,aflw-players-filtered,aflw-players-error,aflw-ms-default,aflw-ms-results,aflw-ms-error}__r0__{light,dark}__{start,max}.png`
  (24); `sd1440__aflw-players__r0__light__mid.png`; `sd1440__aflw-players__light__tray-open.png`.

Not viewed: the other 8 `ph-r4` `before__` frames at 834 and 360 (the same field and strings are covered by the 60
crops); the P5 tray frames; `completed` viewport shots (crops viewed instead). SD measurements other than the
frames were taken from `s6x-downgrade-measurements.md` and return 107, not re-derived.

## Housekeeping

This file was written directly (the reviewer runs no shell). For the orchestrator to run, subject to CLAUDE.md
section 9: `node .phaneslight/scripts/cli.js doc-index`.
