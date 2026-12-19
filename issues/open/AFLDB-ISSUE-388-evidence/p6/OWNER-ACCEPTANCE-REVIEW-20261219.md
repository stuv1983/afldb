<!-- DOC: ISSUE-388 P6 reviewer check of the two conditional owner acceptances of 19 Dec 2026 (54 LOW/INFO; SD faint-shade set) -->
<!-- UPDATED: 2026-12-19 -->
# ISSUE-388 P6: review of the owner's two conditional acceptances (19 December 2026)

Reviewer: `afldb-reviewer`, dispatched by the main session (completion run, orchestrator 11). Read-only: no command, build or
test was run, and no file other than this one was written. Authority: `OWNER-DECISIONS-20261219-COMPLETION.md` section 4.
Each item was judged afresh; the "ACCEPTED" marks in `DISPOSITIONS-20261217.md` were treated as a list, not as a decision.

Basis and limits of this review:

- Finding text: `OWNER-CHECKPOINT-S7b-20261217.md` section 4. Viewer evidence was opened for the items that carry a possible
  data, contrast or pinned-cell risk (`results/s7-view-S20.md`, `s4v-v09.md`, `s4v-v08.md`, `s4v-v24.md`, `s4v-v31.md`,
  `s4v-fr-390.md`, `s4v-sd-360.md`, `s4v-r1-v37.md`, `r3-view-136.md`, `r3-view-143.md`, `r3-chunk-gate.txt`). The purely
  cosmetic rows were judged from the checkpoint text. No screenshot was opened.
- Current code read: `src/components/SiteFrame.tsx`, `src/components/site-design/primitives/PinnedFocusReveal.tsx`, the cue rule
  in the three design stylesheets (`stats-desk.css:2925-2926`, `footy-record.css:3054-3055`, `club-archive.css:2908-2918`),
  `src/app/seasons/page.tsx`, `src/db/queries/seasons.ts`, the Club Archive AFLW clubs, players and seasons pages, and the
  colour tokens of Footy Record and Club Archive.
- "Still accurate for the current code" rests on the statement that the code differs from `11eabb7a` only by the three cue
  rules and the new focus component (`results/ra01-applicability.txt` for the range to `82694f32`; the brief for the rest).
  I could not run a diff. If any other `src/` file changed, verdict (a) must be re-checked for the rows on that page.
- Contrast figures below are computed from the colour tokens in the stylesheets, not measured in a browser.

## 1. Verdict summary

| Acceptance | Items | Condition met | Condition not met |
|---|---|---|---|
| 1. The 50 LOW and 4 INFO, as a group | 54 | (a) description accurate: **53**; (b) severity appropriate: **54**; (c) no content loss, broken function, data integrity, security or material accessibility impairment: **54** | (a): **1** (DECL-01, altered by the F-002 change; A1-01 below) |
| 2. Stats Desk: five faint-shade measurements, four padding-only tables, L-C1-02 | 10 | **10** (L-C1-02 with a wording correction and a stated measurement limit; A2-01) | 0 |

- No accepted item is the F-002 defect (keyboard focus under a pinned cell), and none is a focus, contrast or target-size
  impairment. The three contrast-related rows (F-R3v-y-05, F-S4v-fr-390-02, F-S4v-fr-wide-v24-2) compute at 4.3:1 or better
  in the worst case and about 6:1 or better against the field or page background.
- Counts agree with `DISPOSITIONS-20261217.md:6-12`: Footy Record 11 LOW + 1 INFO, Stats Desk 12 LOW, Club Archive 25 LOW +
  2 INFO, every design 2 LOW + 1 INFO.
- The group acceptance can stand for all 54 once DECL-01 is re-described and the Classic chunk gate is re-run at the F-002
  head (section 4).

## 2. The 54 findings (enumeration for the owner decision record)

Verdicts: (a) description still accurate for the current code; (b) severity appropriate; (c) none of content loss, broken
functionality, data integrity, security, material accessibility impairment. Y = met, **N** = not met. Notes are in section 5
where a wording correction is given.

### Footy Record (11 LOW, 1 INFO)

| # | Identifier | Grade | Description | (a) | (b) | (c) | Note |
|---|---|---|---|---|---|---|---|
| 1 | F-R3v-fr-02 | LOW | /coaches/compare, 360-761: the Career Record value wraps over two lines; all of it is shown | Y | Y | Y | |
| 2 | F-R3v-fr-05 | LOW | /coaches/compare, 760-1440: two section headings touch the border of the block above | Y | Y | Y | |
| 3 | F-R3v-y-05 | LOW | /coaches: the note explains an n/r mark that no cell on the page uses; the mark is faint in dark mode | Y | Y | Y | Mark 4.3:1 over the hatch line, 6.7:1 over the page (tokens). Related to ISSUE-395 |
| 4 | F-R3v-y-06 | LOW | /coaches footer, 360: two short texts leave one character alone on the last line | Y | Y | Y | |
| 5 | F-S7V-S03-2d | LOW | /clubs/compare, 390: the By decade heading sits tight against the table above | Y | Y | Y | |
| 6 | F-S7V-S07-4 | LOW | /matches/[id], 1440: the rule under the second fact row stops half way across | Y | Y | Y | |
| 7 | F-S4v-fr-390-01 | LOW | /aflw/players, 390: zero premierships print as a dash, which can read as not recorded | Y | Y | Y | C-1 |
| 8 | F-S4v-fr-390-02 | LOW | /aflw hero search, 390: the prompt is smaller and paler than the header prompt; readable | Y | Y | Y | Prompt colour about 6:1 dark, 7:1 light (tokens) |
| 9 | F-S4v-fr-76x-v12-1 | LOW | /aflw/seasons, 760-761: row rules missing or doubled in the pinned season cell | Y | Y | Y | |
| 10 | F-S4v-fr-wide-v21-3 | LOW | /aflw/clubs, 834 and 1440: zero premierships print as a dash | Y | Y | Y | C-1 |
| 11 | F-S4v-fr-wide-v24-2 | LOW | header and page search prompts, dark: paler on the dark field; readable | Y | Y | Y | About 6:1 (tokens) |
| 12 | F-R3v-fr-07 | INFO | /draft/[year], 760-834: the filter boxes leave an empty place in the last row; nothing is cut | Y | Y | Y | |

### Stats Desk (12 LOW)

| # | Identifier | Grade | Description | (a) | (b) | (c) | Note |
|---|---|---|---|---|---|---|---|
| 13 | F-R3v-sd-02 | LOW | /coaches/compare: large empty gaps between the sections at the top | Y | Y | Y | |
| 14 | F-R3v-sd-04 | LOW | /draft/[year], 761-1440: the "no selections" message touches the filter box above it | Y | Y | Y | |
| 15 | F-S7V-S09-1 | LOW | /aflw/venues, 360: the Seasons text wraps over two or three lines | Y | Y | Y | |
| 16 | F-S7V-S12-2 | LOW | /records/first-kick-goal, 390: the By club heading wraps onto two lines beside its hint | Y | Y | Y | |
| 17 | F-S4v-sd-360-01 | LOW | /aflw/matches/[key], 360: the team-sheet heading and its count wrap onto two lines | Y | Y | Y | |
| 18 | F-S4v-sd-360-02 | LOW | /aflw, 360: the search field is a little wider than the text column; the prompt is 12 px | Y | Y | Y | Field stays about 6 px inside the screen; no page overflow recorded |
| 19 | F-S4v-sd-390-s014s033-v05-3 | LOW | /aflw/players, 390: zero premierships print as a dash | Y | Y | Y | C-1 |
| 20 | F-S4v-sd-wide-v29-3 | LOW | /aflw/venues, 834 and 1440: a wide gap between a venue and its counts, no row rule to follow | Y | Y | Y | |
| 21 | F-S4v-sd-r1-v37-1 | LOW | /aflw/venues, 360: a Seasons label can break inside "2022 (Season 6)"; readable | Y | Y | Y | |
| 22 | F-S4v-sd-r1-v37-2 | LOW | /aflw/venues, 360: scrolled fully right, the first letter touches the pinned column edge; nothing cut | Y | Y | Y | Plain text, not a focus stop |
| 23 | F-S4v-sd-r1-v38-1 | LOW | /aflw/venues, 390: the same season label break | Y | Y | Y | |
| 24 | F-S4r-04 | LOW | /aflw/players, 761: the pinned name column leaves a 552 px window for the other columns | Y | Y | Y | |

### Club Archive (25 LOW, 2 INFO)

| # | Identifier | Grade | Description | (a) | (b) | (c) | Note |
|---|---|---|---|---|---|---|---|
| 25 | F-R3v-ca-05 | LOW | /, 360-390: "From the vault" places the score in the middle on some cards, at the right on others | Y | Y | Y | |
| 26 | F-R3v-ca-06 | LOW | /venues/[slug], 760: record board values touch the column edge; they are whole | Y | Y | Y | |
| 27 | F-R3v-cah-01 | LOW | AFL pages, 761: the menu wraps to a second line; header about 43 px taller than on AFLW pages | Y | Y | Y | |
| 28 | F-R3v-x-03 | LOW | /venues/[slug]: the explanation of the player leader tables stands above their heading | Y | Y | Y | |
| 29 | F-R3v-w-01 | LOW | /hall-of-fame, 834: a thin vertical line between Name and Status in every row but not in the head | Y | Y | Y | |
| 30 | F-R3v-z-02 | LOW | /hall-of-fame, 760: All inductees is tight (3 to 5 px gaps); nothing is cut | Y | Y | Y | |
| 31 | F-R3v-y-01 | LOW | /hall-of-fame, 360-390: long names end against the column line; nothing is cut | Y | Y | Y | |
| 32 | F-R3v-y-02 | LOW | /hall-of-fame, 360-390: some rows are twice as tall and look empty because a hidden column wraps | Y | Y | Y | |
| 33 | F-R3v-y-03 | LOW | /hall-of-fame, 360-390: "Administrator" ends at the shade on the right edge; every letter readable | Y | Y | Y | RA-01 cover change does not alter it (over 27 px hidden: shade unchanged) |
| 34 | F-S7V-S16-1 | LOW | /hall-of-fame Legends, 360: row rules missing under some pinned cells | Y | Y | Y | |
| 35 | F-S7V-S20-5 | LOW | /seasons, 390: 129 of 130 season cards read "not rec." for Matches and Clubs | Y | Y | Y | C-2. Stored summary columns are null; nothing is coerced |
| 36 | F-S7V-S21-1 | LOW | /clubs/[slug], 1440: the full player list (1,157 rows for Fitzroy) is open; page about three times longer | Y | Y | Y | |
| 37 | F-S4v-ca-360-01 | LOW | /aflw club and player pages, 360: the fifth statistic tile shares a row with an empty block | Y | Y | Y | |
| 38 | F-S4v-ca-390-v06-3 | LOW | Tools drawer open in some frames: a capture artefact, not a product fault | Y | Y | Y | C-5 |
| 39 | F-S4v-ca-390-v06-5 | LOW | /aflw/clubs/[code], 390: the Premierships tile is a single wide tile | Y | Y | Y | |
| 40 | F-S4v-ca-390-v08-3 | LOW | /aflw leaders, 390: the pinned player column takes about half of the table | Y | Y | Y | Layout only; the focus consequence is F-002, handled separately |
| 41 | F-S4v-ca-390-v09-2 | LOW | /aflw/venues, 390: at the end of the scroll the start of the season range sits under the pinned venue | Y | Y | Y | C-3. Shown whole at rest and mid scroll; plain text, not a focus stop |
| 42 | F-S4v-ca-76x-v16-1 | LOW | /aflw/clubs, 760-761: zero premierships print as a dash | Y | Y | Y | C-1 |
| 43 | F-S4v-ca-76x-v16-2 | LOW | /aflw/clubs/[code], 760-761: the Premierships tile is one wide tile beside an empty block | Y | Y | Y | |
| 44 | F-S4v-ca-76x-v18-1 | LOW | /aflw/players/[slug], 760-761: the Premierships tile stands alone on a second row | Y | Y | Y | |
| 45 | F-S4v-ca-76x-v19-1 | LOW | /aflw season leaders and players, 760-761: while scrolled, first letters of the next column are clipped at the pinned edge | Y | Y | Y | Normal pinned-column scrolling; a link there now scrolls clear on keyboard focus |
| 46 | F-S4v-ca-wide-v31-2 | LOW | /aflw/players/[slug], 834: while scrolled, match-log rows are named by date only | Y | Y | Y | |
| 47 | F-S4v-ca-wide-v31-cited | LOW | /aflw/players, 834 and 1440: zero finals or premierships print as a dash | Y | Y | Y | C-1 |
| 48 | F-S4v-ca-wide-v32-3 | LOW | pinned first cell, 834 and 1440: the edge of the pinned column is a thin line | Y | Y | Y | |
| 49 | F-S4v-gap01-ca-01 | LOW | /aflw/clubs versus /aflw/clubs/[code], 360-760: two breadcrumb styles | Y | Y | Y | |
| 50 | F-R3v-ca-07 | INFO | /hall-of-fame: the REMOVED badge text is small but whole | Y | Y | Y | C-4 |
| 51 | S6X-05 | INFO | /aflw, 360: in "From the vault" a long club pairing pushes the score onto its own line | Y | Y | Y | |

### Every design (2 LOW, 1 INFO)

| # | Identifier | Grade | Description | (a) | (b) | (c) | Note |
|---|---|---|---|---|---|---|---|
| 52 | ISSUE-398-limit-b | LOW | /aflw/<address that does not exist>: with JavaScript off, the header search on this one page is an AFL search | Y | Y | Y | Declared limit; one 404 page, no-JavaScript only |
| 53 | F-HE-01 | LOW | Six health events written by a test run stay in the DEV health table (not reader-visible) | Y | Y | Y | DEV only; kept by the owner's decision of 17 Dec. Not a design finding |
| 54 | DECL-01 | INFO | Declared Classic difference: the layout script file Classic also loads holds the code of the three design headers and the module header-search-scope | **N** | Y | Y | A1-01, C-6 |

Items the three changes since `11eabb7a` touch: DECL-01 (description no longer complete, A1-01). F-R3v-y-03, F-S4v-ca-76x-v19-1,
F-S4v-ca-390-v08-3 and F-S4v-ca-390-v09-2 sit on tables the changes affect, and their descriptions stay accurate. No Stats Desk
row is altered by C1.

## 3. Acceptance 2: Stats Desk, five + four + one

The records hold two different "fives" (`READINESS-ASSESSMENT-20261219.md` RA-06). The owner's five are five **measurements**
on three tables (`OWNER-DECISIONS-20261219-READINESS.md:59-61`). The four are the other tables of the audit's `PADONLY` list.
Together: seven tables. All at commit `a557e41b`; the stylesheet rule is unchanged since (`stats-desk.css:2925-2926`).

| # | Case | Width, scheme | Hidden | Text cut | Right shade (of 255) | Evidence | Only shading or padding affected | No loss of information, function, accessibility |
|---|---|---|---|---|---|---|---|---|
| 1 | L-C1-01: `/seasons/2010` Elimination Final | 1024 light | 3 px | 0 | 25 | `results/c1-probe-after.json:1355-1370` | Y | Y |
| 2 | L-C1-01: `/seasons/2010` Elimination Final | 1024 dark | 3 px | 0 | 23 | `c1-probe-after.json:3139-3154` | Y | Y |
| 3 | L-C1-01: `/matches/16491` periods | 1024 light | 2 px | 0 | 8 | `c1-probe-after.json:1710-1725` | Y | Y |
| 4 | L-C1-01: `/matches/16491` periods | 1024 dark | 2 px | 0 | 8 | `c1-probe-after.json:3494-3509` | Y | Y |
| 5 | L-C1-01: `/records/most-goals-in-a-season` season leaders | 1024 dark | 4 px | 0 | 39 (light 42) | `c1-probe-after.json:3542-3557`, `:1758-1773`; `c1-audit-x1024-after.txt:39` | Y | Y |
| 6 | RA-06: `/clubs/fitzroy` players | 360 light, dark | 3 px | none (class `PADONLY`) | below the audit's 25 % line | `c1-audit-std-after.txt:4` | Y | Y |
| 7 | RA-06: `/grid-solver` drill-down | 390 light, dark | 5 px | none (`PADONLY`) | below 25 % | `c1-audit-std-after.txt:20` | Y | Y |
| 8 | RA-06: `/clubs/kangaroos` coach records | 1024 light, dark | 5 px | none (`PADONLY`) | below 25 % | `c1-audit-x1024-after.txt:8` | Y | Y |
| 9 | RA-06: `/matches/2762` Carlton squad | 1024 light, dark | 2 px | none (`PADONLY`) | below 25 % | `c1-audit-x1024-after.txt:48` | Y | Y |
| 10 | L-C1-02: the head row's opaque background covers the shade in the head row | every scrolling table | n/a | n/a | n/a | `SD-TARGETED-INVESTIGATION-20261218.md:68`; `results/c1-summary-20261218.md:134` | Y (the shade shows in every body row) | Y, with the limit in A2-01 |

Notes:

- Rows 1 to 5: `cut` is 0 and the left shade at scroll 0 and the right shade at maximum scroll are 0 in the probe file. What is
  hidden is 2 to 4 px of the last cell's end padding (6 or 10 px, investigation sections 3 to 5).
- Rows 6 to 9: the committed audit text gives the class, not the pixels. `PADONLY` can only be printed when the text cut is at
  most 0.5 px and the hidden width is at most the end padding plus 2 px (`tools/region-audit.cjs:50`); a cut glyph would print
  `TEXTCUT`, and both runs report `TEXTCUT` 0. The hidden pixel values come from `c1-summary-20261218.md:77-80`; the raw audit
  JSON is not in the worktree (A2-02).
- Nothing in rows 1 to 9 is a control, and no reading or keyboard path is lost: there is nothing behind the edge to reach.
- **The 2026 Semi Final at 1024 is not part of this acceptance.** It still cuts 2 px of "CROWD", "59,725" and "36,026" at scroll 0
  and is cued (107 light, 103 dark; `c1-summary-20261218.md:39,135-136`). No record read for this review folds it into L-C1-01
  or RA-06. One sentence invites the misreading: the owner message quoted in `OWNER-DECISIONS-20261219-READINESS.md:14`, "No text
  cut-off under weak shading", is true as written (the shade there is no longer weak) but does not mean that no text is cut.
  The readiness packet should list the Semi Final as its own row.

## 4. Items that fail a condition, and other findings

| ID | Grade | Where | Finding | What resolves it |
|---|---|---|---|---|
| A1-01 | **MED** | `src/components/SiteFrame.tsx:3,8,86`; `src/components/site-design/primitives/PinnedFocusReveal.tsx:52-53`; `src/app/layout.tsx:7` | **DECL-01's description is no longer complete.** `SiteFrame` is a client module imported by the root layout, and it now imports `PinnedFocusReveal`. The declared difference names only the three design headers and `header-search-scope` (`results/r3-chunk-gate.txt:7-14`). A Classic reader's layout script file will therefore carry one more module that the owner's decision 5 does not name. Behaviour is unchanged: the component is rendered only in the design branch (`SiteFrame.tsx:78-88`), so Classic and staff pages never register the listener. The source comment "Classic and staff pages never load it" is right about running and wrong about bytes. Chunk placement is bundler behaviour I cannot confirm from the repository; the gate below settles it | (1) Re-run the Classic comparison at the F-002 head: the chunk gate (`html-compare --chunk-files`) and the normalised HTML compare, against the `a557e41b` Classic build. Expected: HTML equal; `/layout.js` differs by the `SiteFrame` body and one new module. (2) Record DECL-01 with the wording in C-6. (3) Correct the source comment (C-6). If the gate shows no new module in a file Classic loads, DECL-01 stands as written and this finding closes |
| A2-01 | LOW | `results/c1-summary-20261218.md:134`; `results/ra01-summary-20261219.md:47-49` | L-C1-02's wording does not say what happens when the head row is the whole table. In a table with no body row (an empty filter result) nothing shows the shade. This was measured in Club Archive (`/records/first-kick-goal?q=zzzzqx`, 360 and 390: head text cut 39.6 to 69.6 px, shade 0). Stats Desk was audited for every route instance at 1024 only (`c1-audit-x1024-after.txt:58`), so the same state at 360 and 390 is unmeasured there. What is at stake is the column labels of an empty table, reachable by scrolling; the heading-only table itself is tracked as ISSUE-403 | Use the wording in C-7. No code change is proposed |
| A2-02 | INFO | `results/c1-audit-std-after.txt`, `c1-audit-x1024-after.txt` | The hidden pixel values of the four RA-06 tables are not in a committed file; only the class is | None needed; if wanted, add the four `regs` rows of the raw audit JSON to `results/` |
| A1-02 | INFO | `results/r8-summary-gen.txt:1-21`; `tools/region-audit.cjs:48` | Outside both acceptances, stated so that the packets do not imply cover: the audits print `NOTAB` (an overflowing table region without `tabindex="0"`) 42 to 110 times per design run, and no P6 record read here gives it an identifier or a disposition (`c1-summary-20261218.md:72` calls it pre-existing). I could not make a failure concrete from the repository (the regions flagged are Classic `.table-wrap` blocks reused on design pages; whether any holds no link and hides content was not measured), so it is INFO | Orchestrator's call whether the packets' "remaining findings by identifier" needs a row for it |

No CRIT or HIGH. No accepted item is content loss, broken functionality, a data-integrity or security matter, or a material
accessibility impairment.

## 5. Descriptions that need correcting (corrected wording)

The finding texts of the checkpoint are accurate except where stated. Most corrections are to the **reason** written beside
"ACCEPTED" in `DISPOSITIONS-20261217.md`, which the owner decision record should not copy as it stands.

| Ref | Applies to | Problem | Corrected wording |
|---|---|---|---|
| C-1 | F-S4v-fr-390-01, F-S4v-fr-wide-v21-3, F-S4v-sd-390-s014s033-v05-3, F-S4v-ca-76x-v16-1, F-S4v-ca-wide-v31-cited | "missing and zero are not changed" does not say what is displayed. Source: `club-archive/pages/AflwClubs.tsx:41`, `AflwPlayers.tsx:28` (a count of 0 renders the dash) | "A count of zero premierships (or finals) is shown as a dash, as in Classic. No stored value is altered and a value that was not recorded uses the separate n/r mark. While the footer says that a dash means not recorded (ISSUE-395, open), a reader can take a zero for a missing value." |
| C-2 | F-S7V-S20-5 | "because the source has no value" can be read as "the matches are not on record" | "The stored season summary columns (`seasons.match_count`, `seasons.club_count`) are empty on DEV for every season but 2026, so the design prints 'not rec.' where Classic prints a dash for the same columns (`src/app/seasons/page.tsx:144-145`). The matches of those seasons are on record and are listed on each season page. Nothing is coerced to zero. Whether production has the same empty columns was not checked." |
| C-3 | F-S4v-ca-390-v09-2 | The reason "The same display as Classic; missing and zero are not changed" belongs to another finding. Also the checkpoint marks Classic "yes" here while F-S4v-sd-r1-v37-2 says Classic has no pinned column on the same page; I did not resolve which is right | "Normal pinned-column scrolling: at the end of the scroll the start of a long Seasons range lies under the pinned venue cell. The range is shown whole at rest and at mid scroll, and the venue name stays in view. Comparison with Classic not settled." |
| C-4 | F-R3v-ca-07 | Width "360-390" does not match the cited frame (1440, light); "about 10 px" is an estimate | "The REMOVED badge is small mono capitals (the badge class is 11 px, `club-archive.css:1373`; the viewer estimated 9 to 10 px on a 1440 frame). Whole and readable. Its colour contrast was not measured." |
| C-5 | F-S4v-ca-390-v06-3 | Carried as LOW though it is not a product fault | Keep the identifier; record it as "capture artefact, no product fault (graded LOW at source, no reader effect)". |
| C-6 | DECL-01 (after A1-01's gate run) | Names two additions only | "Declared Classic difference: the layout script file that Classic also loads holds the code of the three design headers, the module header-search-scope and, from the F-002 change, the keyboard-focus module `PinnedFocusReveal`. Classic never renders or runs that module. Classic HTML, styles, fonts and behaviour are equal." Source comment at `PinnedFocusReveal.tsx:52-53`: "... so Classic and staff pages never render or run it (its code ships in the shared layout chunk)." |
| C-7 | L-C1-02 | Silent on a table with no body rows | "The head row's opaque background covers the shade in the head row; every body row shows it. In a table with no body row (an empty filter result) no shade shows at all: measured in Club Archive at 360 and 390, not measured in Stats Desk below 1024. Only the column labels of an empty table are behind the edge, and they are reached by scrolling." |
| C-8 | F-R3v-y-05 | Reason "Cosmetic; all text is shown" misses the point of the finding | "A legend for a mark the table does not use; no value is hidden or changed. The mark's contrast is 4.3:1 over the hatch line and 6.7:1 over the page in the dark theme (from the colour tokens). Related to ISSUE-395." |
