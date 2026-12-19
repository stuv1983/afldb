# S7 sweep viewer S10 (ISSUE-388 P6, brief 126)

- Viewer: S10 (Sonnet 5.5, worker)
- Folder: `reports/ui-evidence/2026-12-16-issue388-p6-s7/review/sd-360/` (Stats Desk, 360 px)
- Sheets: sd-360-s039 .. sd-360-s075 (first route draft-1986 360 dark, last venues-index 360 dark)
- Count viewed: 37 of 37 (each opened with Read at the 1500x770 sheet scale; no native crop was needed, no scratch folder used)
- Routes covered (design vs Classic REF, light and dark where present): draft-1986 (dark tail), grid-solved, hall-of-fame, home,
  honour-team-afl-vfl, match-16726-bv-full, matches-jack-dyer, ms-filtered (match search), player-jack-dyer, players-default, privacy,
  qm-rows-geelong, record-most-goals, records-after-siren, records-coaches, records-family, records-father-son, records-first-kick-goal,
  records-index, search-none, season-1964, seasons-index, venue-mcg, venue-mcg-p1, venues-index.

Result: no MED or above. At 0.45x sheet scale no design tile shows page-level sideways scroll, clipped headings, overlap, unreadable
dark text, an empty region where Classic has content, a missing n/r marker or a not-recorded value shown as 0. Wide tables scroll inside
their own region with the identity column pinned, exactly as Classic does. Observations below are INFO/LOW only.

| id | grade | design | route | width | scheme | sheet#tile | what | classic-equal? |
|---|---|---|---|---|---|---|---|---|
| F-S7V-S10-1 | LOW | sd | home | 360 | light, dark | s045#55, s045#56 [1/5], [1/6] | Hero search placeholder "Search or ask a quest" is cut at the input edge (known F-S7-02; Classic worse, its placeholder is also cut in the chip row). Cited, not re-raised. | no (Classic worse) |
| F-S7V-S10-2 | INFO | sd | hall-of-fame, grid-solved, qm-rows-geelong, record-most-goals, records-first-kick-goal, venue-mcg, venues-index | 360 | light, dark | s040#53, s039#51, s054#71, s054#73, s066#83, s072#93, s075#97 | Wide data tables (club, category, score, matches columns) extend past the 360 px region and scroll horizontally inside a pinned-first-column container; the right-hand columns are cut at the region edge in the static frame. No page-level scroll. | yes |
| F-S7V-S10-3 | INFO | sd | all with bottom tab bar | 360 | light, dark | s042#53/#54, s052#68, s054#72, s062#80 and others | Fixed bottom nav bar painted mid-page in full-page captures (capture artefact, F-S4v-sd-360-03). | yes (artefact) |
| F-S7V-S10-4 | INFO | sd (Classic REF defect) | records-index | 360 | dark | s069#86 | Classic REF tile shows white cards with near-invisible text in dark mode; the SD tile is readable dark cards. Not a design finding (design is better than Classic). | no (SD fixes it) |
| F-S7V-S10-5 | INFO | sd | seasons-index | 360 | light, dark | s070#91, s071#92 | Matches column shows hatched "n/r" for seasons with no recorded match count, and "—" for unrecorded premiers (1897, 1924), matching Classic: not-recorded meaning preserved, no zeros. | yes |
| F-S7V-S10-6 | INFO | sd | privacy | 360 | light, dark | s052#69, s053#70 | Cookie table scrolls within its region (known F-S4r-02 / ISSUE-389 class); heading, text and links readable. | yes |

Automated-sweep items not seen on these sheets: F-S7-01 (draft filter placeholder, 760-834 only), F-S7-03 (SD 1440 only).
SWEEP (one instance, no states): all routes here are P1-P5 routes except privacy (P6, accepted in S4v); none fixed.

VIEWED: sd-360-s039.png, sd-360-s040.png, sd-360-s041.png, sd-360-s042.png, sd-360-s043.png, sd-360-s044.png, sd-360-s045.png,
sd-360-s046.png, sd-360-s047.png, sd-360-s048.png, sd-360-s049.png, sd-360-s050.png, sd-360-s051.png, sd-360-s052.png, sd-360-s053.png,
sd-360-s054.png, sd-360-s055.png, sd-360-s056.png, sd-360-s057.png, sd-360-s058.png, sd-360-s059.png, sd-360-s060.png, sd-360-s061.png,
sd-360-s062.png, sd-360-s063.png, sd-360-s064.png, sd-360-s065.png, sd-360-s066.png, sd-360-s067.png, sd-360-s068.png, sd-360-s069.png,
sd-360-s070.png, sd-360-s071.png, sd-360-s072.png, sd-360-s073.png, sd-360-s074.png, sd-360-s075.png

Unviewed: none.
