<!-- DOC: ISSUE-388 P6 R3v frame view ledger -->
<!-- UPDATED: 2026-12-17 -->
# ISSUE-388 P6 R3v: who viewed the new frames, and the result

Code head `1c01a541`. Frames (gitignored): `reports/ui-evidence/2026-12-17-issue388-p6-r3/`. Returns: `.phaneslight/returns/issue388-p6-20261215/` 133, 135, 136, 138, 141, 142, 143.
"Viewed" means that every part of the frame was opened at a readable size. A frame that an earlier viewer saw only in part was given to another viewer.

| Frame group | Frames | Viewed by | Result |
|---|---|---|---|
| Header strips FR (`scope-fr`) | 288 (204 different pictures) | orchestrator 9 | Pass. No finding |
| Header strips SD (`scope-sd`) | 288 (211 different) | worker, 135 | Pass. No finding |
| Header strips CA (`scope-ca`, strips run 2) | 288 | worker, 136 | Pass. 1 LOW (F-R3v-cah-01) |
| Approved pages FR (`remed-fr`) | 84 | worker, 133 | Approved items pass. 1 MED not in scope (draft table without a scroll cue), 4 LOW, INFO |
| Approved pages SD (`remed-sd`) | 132 | worker, 135 | Approved items pass. 1 MED not in scope (draft table), 4 LOW, INFO |
| Approved pages CA (`remed-ca`), first part | all except the list below | worker, 136 | Approved items pass. 2 MED not in scope (venue page and draft tables without a fade), LOW, INFO |
| CA `venues-index`, `venue-records`, `ph-*`; changed sweep frames FR, SD, CA | 43 | worker, 138 | Approved items pass. 1 MED not in scope (Legends table without a fade), 3 LOW, INFO |
| CA `hof-inductees` 360, 390; FR `coaches-index` 360 dark, 390, 1440 | 9 (45 sheets) | worker, 143 | Pass. LOW and INFO |
| CA `hof-inductees` 760, 761 | 4 (40 sheets) | worker, 141 | Pass. LOW and INFO |
| CA `hof-inductees` 834, 1440 | 4 (44 sheets) | worker, 142 | Pass. LOW and INFO |
| CA `hall-of-fame` sweep 360 | 2 | orchestrator 9 | Same picture as `hof-inductees` 360 (text smoothing differs); 390 is byte-equal |

## Frames that did not change (not viewed again)

The masked compare (`tools/masked-compare.cjs`) compares each new frame with the retained frame of the readiness capture.

| Set | Frames | Result |
|---|---|---|
| Counted FR, SD, CA | 1611, 1452, 1664 | Equal, or only the header search box, or the random home block |
| Sweeps FR, SD, CA | 294 each | Equal, or only the header search box, the random home block, or an approved page (viewed above) |
| Classic sweep | 294 | Equal, except the random block on `/` and `/aflw` |
| P5 states | all | Typing animation on one search frame; 1 px rounding on one brownlow frame; the approved `hall-of-fame-empty` change |
| Four FR 360 dark frames (`brownlow-2003`, `matches-jack-dyer`, `player-jack-dyer`, `season-1964`) | 4 | 1 px rounding of a row line in the pinned column; viewed |

The counts per frame are in `r3-visual-coverage-manifest.md`.
