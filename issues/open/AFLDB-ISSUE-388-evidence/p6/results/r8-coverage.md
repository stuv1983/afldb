# ISSUE-388 P6: frame coverage after the consolidated remediation (18 December 2026)

Every frame of the retained run (builds of `1c01a541`, 16 December, `2215Z`) was compared pixel by pixel with the frame of the same name from the final run by `tools/frames-compare.cjs`. Data: `r8-frames-compare.json.gz`.

**Which builds the new frames come from.** The browser-test sets (`pw-live-*`) and the placeholder sets (`ph-*`) come from the final builds of `11eabb7a` (`1340Z`). The sweep sets come from the builds of `ecb77fa4` (`1101Z`), one commit earlier. A rule-by-rule comparison of the built stylesheets shows that the last commit changed only rules that name the search page (plus one Club Archive underline rule that gained a selector), so the sweep frames of every other page still show the final state (`r8-css-rules-1101Z-1340Z.txt`).

- **Retained:** the two frames are equal, so the earlier direct view still holds.
- **Superseded, new frame current:** the picture changed. The new frame replaces the old one.
- **No longer produced:** a frame of a scrolled table (mid or far end) at a width where the table now fits, so there is nothing to scroll.
- **New:** no earlier frame of that name.

| Set | Retained | Superseded | No longer produced | New |
|---|---|---|---|---|
| pw-live-p6-fr | 209 | 1342 | 60 | 0 |
| pw-live-p6-sd | 187 | 1201 | 64 | 0 |
| pw-live-p6-ca | 207 | 1377 | 80 | 0 |
| pw-live-fr | 288 | 737 | 24 | 0 |
| pw-live-sd | 235 | 826 | 24 | 3 |
| pw-live-ca | 220 | 805 | 20 | 0 |
| sweep-fr | 38 | 256 | 0 | 0 |
| sweep-sd | 30 | 264 | 0 | 0 |
| sweep-ca | 42 | 252 | 0 | 0 |
| ph-fr | 84 | 84 | 0 | 0 |
| ph-sd | 80 | 88 | 0 | 0 |
| ph-ca | 32 | 88 | 0 | 0 |
| **All** | 1652 | 7320 | 272 | 3 |

**Gaps: 0.** Every route, width and scheme of the retained run has a frame, except the 272 scrolled positions that no longer exist.

## What was measured, and what was looked at

- **Measured, every route:** `tools/region-audit.cjs` on the `1101Z` builds: 82 routes at 13 widths (360 to 1440, both sides of each breakpoint) in light and dark, 2,132 page loads for each design, and 148 further routes at three widths, 888 loads for each design. It reads the scroll cue at the start, middle and end, the naming cell, the readable window, cut text, plain links and page overflow.
- **Measured, search answers:** 22 search questions at 13 widths in light and dark on the final builds. The first whole-site run had left these out, because each load writes a search log row. The check found that the naming cell scrolled away in every design (N-09 in the disposition register); it now stays.
- **Looked at:** the changed frames of the 49 sweep routes of each design, on contact sheets cropped to the first change: 360 px dark and 390 px light and 1440 px dark; the far-end positions of the AFLW and cookie tables at 834 px light; and the club comparison, honours, captains, premiership and award tables at 360 px and 834 px, and Stats Desk at 1200 px.
  The 1440 px dark, 360 px dark and 834 px sheets came from `1101Z`; the 390 px light sheets came in part from `7a9a035d` (`0953Z`) and the tables at 360 px and 834 px and Stats Desk at 1200 px from `0953Z`, one CSS commit earlier. That commit changed the award winners and premiership players tables below 761 px and the home team column of Footy Record match lists.
- **Looked at, search answers:** the start and far-end positions at 360 px light, 390 px light, 834 px and 1024 px dark, and every frame that differed between the trial and the final builds in Footy Record and Stats Desk.
- **Not looked at one by one:** the other changed frames (the other scheme of the same page and width, and the remaining states of the live sets). They are covered by the measurement above and by the capture tests, which read the same pages.
