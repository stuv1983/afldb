# S7 sweep viewer S06 (ISSUE-388 P6)

- Viewer: S06 (afldb-worker, Sonnet)
- Folder: `reports/ui-evidence/2026-12-16-issue388-p6-s7/review/fr-1440/` (Footy Record, 1440, light and dark)
- Sheets: fr-1440-s001 .. fr-1440-s034 (34); routes about 1440 light .. coaches-index 1440 light
- Count viewed: 34 of 34. No native crops were cut (nothing at doubt level on any tile).
- Scope note: P6 routes (`/aflw*`, `/about`) were accepted in S4v; P1-P5 routes are measured only, labelled SWEEP (one instance, no states).

Judged on every tile: page-level sideways scroll, clipped or overlapping text or controls, unreadable dark text, wrong or missing data
meaning versus Classic, empty regions where Classic has content, broken images/fonts, visibly broken nav. Sheet scale is 0.22x, so only
layout-level defects are visible. No design-only defect was seen; the automated sweep items (F-S7-01..03) are not on 1440 FR tiles in this slice.

| id | grade | design | route | width | scheme | sheet#tile | what | classic-equal? |
|---|---|---|---|---|---|---|---|---|
| F-S7V-S06-1 | INFO | Classic REF (not FR) | `/awards`, `/clubs` | 1440 | dark | s015#c28, s031#c38 | Classic dark reference renders the club/award index entries as white filled tiles (light cards in a dark page); the FR dark tile shows the dark list correctly. Reference-only observation | n/a (Classic only; FR is better) |
| F-S7V-S06-2 | INFO | Classic REF (not FR) | `/clubs/compare`, `/coaches/compare`, `/coaches/[slug]` | 1440 | dark | s023#c34, s032#c40, s033#c42 | Classic dark reference shows white form inputs / select boxes; FR dark tile shows dark-styled selects with readable labels. Reference-only observation | n/a (Classic only; FR is better) |
| F-S7V-S06-3 | INFO | FR | `/clubs/fitzroy` | 1440 | light, dark | s023-s031 (#35, #36) | 21-strip full-page frame; layout consistent with Classic section order (Premierships, Club records, Record crowds, Games leaders, Goalkicking, Premiership players, Captains, Awards, Coaches, Season history). Long pinned-free tables fit the column; no sideways scroll. Length only, not a defect | yes |

No findings of grade LOW, MED, HIGH or CRIT. Counts: CRIT 0, HIGH 0, MED 0, LOW 0, INFO 3.

Tiles checked with specific attention:
- `/about` L/D (s001): headings, lead copy and Get in touch intact; footer wraps; no clip.
- `/aflw/clubs/mel`, `/aflw/clubs`, `/aflw` home, match 2017 gf, match search, player Ally Anderson, players, season 2017, seasons, venues (s001-s011): tables fit the 1440 column, season labels (`2022 (Season 7)`) present, no men's AFL primitive in bodies, no scorer-column or `0` for not-recorded observed; the `/aflw` home Browse card "AFL" is Classic navigation.
- `/awards/rising-star`, `/awards/rising-star/2013`, `/awards`, `/brownlow/2003`, `/brownlow`: tied ranks, "Winner" status flags, dash for missing votes and footnotes present and matching Classic; dark text readable.
- `/clubs/compare` compared, `/clubs/fitzroy`, `/clubs`, `/coaches/compare` compared, `/coaches/dan-minogue`, `/coaches`: layout equals Classic; dash glyph for unrecorded coach seasons matches Classic.

VIEWED: fr-1440-s001.png, fr-1440-s002.png, fr-1440-s003.png, fr-1440-s004.png, fr-1440-s005.png, fr-1440-s006.png, fr-1440-s007.png, fr-1440-s008.png, fr-1440-s009.png, fr-1440-s010.png, fr-1440-s011.png, fr-1440-s012.png, fr-1440-s013.png, fr-1440-s014.png, fr-1440-s015.png, fr-1440-s016.png, fr-1440-s017.png, fr-1440-s018.png, fr-1440-s019.png, fr-1440-s020.png, fr-1440-s021.png, fr-1440-s022.png, fr-1440-s023.png, fr-1440-s024.png, fr-1440-s025.png, fr-1440-s026.png, fr-1440-s027.png, fr-1440-s028.png, fr-1440-s029.png, fr-1440-s030.png, fr-1440-s031.png, fr-1440-s032.png, fr-1440-s033.png, fr-1440-s034.png

Unviewed: none.
