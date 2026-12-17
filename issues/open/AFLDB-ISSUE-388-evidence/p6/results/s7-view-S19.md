# S7 sweep viewer S19 (ISSUE-388 P6)

- Viewer: S19. Folder: `ca-390` (Club Archive, 390 wide). Sheets: `ca-390-s035` .. `ca-390-s068` (34).
- Viewed: 34 of 34. Routes covered: club-fitzroy dark (tail), clubs-index L/D, coach-compare-compared L/D, coach-dan-minogue L/D,
  coaches-index L/D, compare-modern L/D, draft L/D, draft-1986 L/D, grid-solved L/D, hall-of-fame L/D, home L/D,
  honour-team-afl-vfl-c~ L/D, match-16726-bv-full L/D, matches-jack-dyer L/D, ms-filtered L/D, player-jack-dyer L (first 4 strips).
- All findings are SWEEP (one instance, no states); P1-P5 routes measured, not fixed. No page-level sideways scroll seen in any design tile.

| id | grade | design | route | width | scheme | sheet#tile | what | classic-equal? |
|---|---|---|---|---|---|---|---|---|
| F-S7V-S19-1 | MED | CA | /awards/hall-of-fame ("All inductees" table) | 390 | light and dark | ca-390-s053#53 [5-6/34], s058#54 [3-6/34] | The "All inductees" table shows only INDUCTED / NAME / STATUS. The Category column (Player, Coach, Umpire, Pioneer, Media, Administrator) is not visible at first view, and the REMOVED badge is clipped by the table edge (right border missing), so a hidden column sits past the edge with no visible scroll cue. A reader cannot tell a player from an umpire or media person. Classic shows its category column (partly) in view at 390. Native crop: `C:/Users/stuar/AppData/Local/Temp/claude/s/111845478551/scratchpad/s7-S19/c3.png` (frame `sweep/ca/sweep__club-archive__hall-of-fame__390__light.png`, top 2500). | no (Classic shows Category in view; REMOVED clip not in Classic) |
| F-S7V-S19-2 | LOW | CA | /coaches/compare (Career table) | 390 | light and dark | ca-390-s044#39 [2/9], s045#40 [2/9] | Career table: Win %, Finals, Premierships VALUES are off the right edge at 390 (only labels show; "Premierships" touches the edge). Scroll shadow is present. Crop `.../s7-S19/c2.png`. | yes (Classic Win % / Finals columns cut the same way) |
| F-S7V-S19-3 | LOW | CA | /compare (compare-modern) | 390 | light and dark | ca-390-s052#45 [2-4/12], s053#46 [2-4/12] | Career and Statistics tables: second player's column header ("PATRICK D...") and values clipped at the right edge; scrolls. | yes |
| F-S7V-S19-4 | LOW | CA | /clubs/fitzroy, /matches/search results, /coaches/[slug] | 390 | light and dark | ca-390-s042#36 [156-181/184], s043#41-42 [2-4/6], s064#63, s068#64 | Wide tables (Premiership players FINALS, Coaches GAMES / W-L-D, Honours, Match Search AWAY/SCORE) have the last column cut at the right edge, with first column pinned and readable; they scroll. | yes |
| F-S7V-S19-5 | INFO | CA | /clubs/fitzroy (Season history cards) | 390 | dark | ca-390-s037#36 [44/184] | 1916 card prints "Premiers" and a boxed "WOODEN SPOON" stacked in the one Result cell (2 wins, position 4). No overlap (crop `.../s7-S19/c1.png`). Whether both labels are correct for 1916 was not verified here; Classic table shows the same two markers. | yes (assumed; Classic markers seen for other spoon years) |
| F-S7V-S19-6 | INFO | n/a | /clubs, /draft, /grid-solved, /matches/search, / (home) | 390 | dark | s044 #c38, s055 #c48, s058 #c52, s068 #c64, s065 #c56 | Classic REF tiles in dark show white cards/inputs with pale text; the CA design tiles are dark and readable. Not a design finding. | classic-only |

Checked and found clean in CA at 390 (light and dark): clubs-index, coaches-index (386 rows, pinned/legible), coach-dan-minogue,
draft and draft-1986 (lineage boxes, pick tables with pinned first column), grid-solved board and eligible list, home (cards, vault),
Team of the Century, match-16726 (scores, quarter table, player tables), Jack Dyer match log (pinned `#` column), Match Search form
and results, player-jack-dyer top. not-recorded shown as `not rec.` or dash; no 0 for missing seen. Dark text readable (crop `c4.png`).

VIEWED: ca-390-s035.png, ca-390-s036.png, ca-390-s037.png, ca-390-s038.png, ca-390-s039.png, ca-390-s040.png, ca-390-s041.png,
ca-390-s042.png, ca-390-s043.png, ca-390-s044.png, ca-390-s045.png, ca-390-s046.png, ca-390-s047.png, ca-390-s048.png,
ca-390-s049.png, ca-390-s050.png, ca-390-s051.png, ca-390-s052.png, ca-390-s053.png, ca-390-s054.png, ca-390-s055.png,
ca-390-s056.png, ca-390-s057.png, ca-390-s058.png, ca-390-s059.png, ca-390-s060.png, ca-390-s061.png, ca-390-s062.png,
ca-390-s063.png, ca-390-s064.png, ca-390-s065.png, ca-390-s066.png, ca-390-s067.png, ca-390-s068.png

Unviewed: none.
Crops made (scratch `C:/Users/stuar/AppData/Local/Temp/claude/s/111845478551/scratchpad/s7-S19/`): c1.png (fitzroy 1916 card), c2.png (coach-compare career),
c3.png (hall-of-fame inductees), c4.png (fitzroy dark roster contrast).
