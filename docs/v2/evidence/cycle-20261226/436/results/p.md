# P: N = 7 blocks [2, 3, 4, 5, 6, 7, 8]; load per item: median 5.7, max 11.2


## warm: median (min-max) of per-block values, ms

| item | PA | PB | PC | PD |
|---|---|---|---|---|
| admin.accounts | 14.9 (14.7-15.4) | 15.1 (14.9-18.5) | 15.4 (14.5-15.9) | 14.9 (14.6-16.4) |
| admin.coaches | 33.7 (33.1-39.3) | 34.6 (33.2-40.5) | 34.2 (32.6-36.4) | 33.8 (32.1-38.3) |
| admin.matches | 85.1 (82.0-98.1) | 33.5 (31.4-37.3) | 33.1 (30.2-37.6) | 30.9 (28.8-38.3) |
| admin.unresolved_links | 222 (219-225) | 226 (220-230) | 224 (220-248) | 226 (221-248) |
| advanced_search | 6.5 (5.8-7.5) | 7.0 (6.7-8.1) | 7.4 (7.1-8.9) | 9.7 (7.8-11.6) |
| club.crowds | 16.7 (15.7-26.9) | 19.1 (15.9-25.6) | 19.0 (16.2-20.3) | 16.8 (15.2-19.0) |
| club.leaders | 7.7 (7.1-9.1) | 7.9 (7.2-11.2) | 7.7 (7.3-8.1) | 7.9 (7.2-8.9) |
| club.match_records | 23.9 (21.6-26.9) | 23.2 (21.3-28.1) | 22.6 (20.6-28.7) | 22.3 (20.4-26.0) |
| club.players | 12.5 (12.1-15.2) | 11.9 (11.6-14.6) | 14.4 (11.6-17.9) | 12.2 (11.2-14.5) |
| club.seasons | 3.7 (3.6-4.7) | 4.0 (3.7-4.6) | 3.9 (3.5-5.6) | 3.9 (3.8-4.1) |
| compare.averages | 95.8 (89.3-102) | 104 (100-113) | 105 (103-111) | 104 (99.3-112) **1 timeouts in 1 blocks** |
| compare.leaders | 50.1 (46.4-59.8) | 56.1 (53.0-82.0) | 59.6 (53.2-74.1) | 59.9 (52.5-69.8) |
| compare.summary | 8.3 (7.1-10.5) | 11.1 (10.7-15.9) | 11.7 (10.3-14.2) | 11.6 (10.3-14.3) |
| grid.club_x_games | 85.3 (82.9-99.8) | 90.6 (83.4-96.9) | 87.9 (82.1-92.2) | 82.1 (81.0-87.9) |
| grid.stat_x_finals | 227 (219-249) | 185 (174-241) | 186 (169-208) | 174 (171-189) **1 timeouts in 1 blocks** |
| grid.teammate_x_premier | 9.2 (8.2-11.6) | 49.1 (46.1-55.4) | 46.7 (45.3-52.3) | 48.5 (44.9-52.5) |
| match.batch24 | 1,073 (1,056-1,129) | 56.3 (55.1-56.9) | 55.0 (53.5-57.3) | 55.0 (53.1-59.8) |
| match.one | 19.7 (18.0-21.7) | 12.6 (9.9-15.8) | 12.2 (10.9-16.0) | 11.6 (10.1-13.8) |
| match_search | 12.2 (9.8-14.8) | 12.2 (11.7-13.5) | 12.6 (10.0-14.1) | 11.5 (9.6-11.9) |
| nl.career | 9.7 (6.8-29.2) | 12.5 (9.6-15.6) | 10.5 (8.9-17.4) | 10.9 (9.3-37.4) |
| nl.context | 12.2 (11.1-15.6) | 10.0 (8.5-11.9) | 9.8 (9.1-13.0) | 9.4 (8.3-10.0) |
| nl.game | 1,001 (930-1,149) | 1,008 (947-1,176) | 975 (944-2,175) | 988 (936-1,278) **1 timeouts in 1 blocks** |
| nl.h2h | 13.4 (10.1-29.7) | 16.3 (13.3-62.7) | 32.7 (15.8-62.1) | 15.5 (12.6-29.4) |
| nl.season | 126 (108-191) | 135 (111-164) | 115 (108-163) | 129 (114-164) |
| nl.team | 98.3 (83.4-128) | 102 (85.7-147) | 124 (83.6-134) | 103 (89.9-127) |
| player.clubs | 1.7 (1.6-2.6) | 1.7 (1.7-2.2) | 2.1 (1.4-2.7) | 1.9 (1.6-3.2) |
| player.matches | 43.5 (42.1-47.7) | 14.5 (14.0-18.5) | 14.4 (13.1-17.7) | 15.6 (13.6-18.0) |
| player.seasons | 2.7 (2.6-3.1) | 3.3 (2.9-4.4) | 3.3 (3.0-4.3) | 3.2 (2.9-4.2) |
| records.career | 22.8 (20.0-24.3) | 23.4 (21.7-25.4) | 24.9 (21.4-26.0) | 23.9 (21.5-28.3) |
| records.match | 5.2 (4.3-6.1) | 7.9 (6.2-10.4) | 6.5 (5.7-8.7) | 9.2 (5.4-10.4) |
| records.season | 71.9 (68.9-72.7) | 72.8 (71.9-95.7) | 72.0 (71.0-74.7) | 72.4 (69.6-80.6) |
| search.autocomplete | 135 (130-148) | 88.7 (85.6-94.6) | 86.8 (82.2-94.2) | 86.0 (80.0-87.2) |
| search.player.full | 10.8 (9.1-14.0) | 11.1 (10.0-15.2) | 11.2 (9.1-12.5) | 11.6 (9.8-14.8) |
| search.player.short | 76.8 (75.0-81.8) | 81.8 (74.4-83.0) | 81.1 (75.1-83.5) | 78.7 (74.4-86.4) |
| search.player.surname | 12.3 (10.7-16.5) | 13.9 (12.2-21.8) | 14.7 (13.0-17.5) | 12.5 (11.4-15.9) |
| season.ladder | 2.1 (2.1-2.2) | 2.4 (2.2-3.4) | 2.5 (2.1-3.6) | 2.3 (2.0-2.7) |
| season.matches | 4.7 (3.7-5.9) | 5.5 (3.9-6.5) | 4.7 (3.8-5.2) | 4.0 (3.5-5.3) |
| season.round_ladder | 12.2 (10.4-13.9) | 14.2 (13.3-15.3) | 14.5 (13.5-15.8) | 13.8 (12.6-16.5) |
| season.top_stats | 6.2 (5.4-8.3) | 6.6 (6.5-7.7) | 6.1 (6.0-7.4) | 6.2 (5.8-7.2) |
| TOTAL | 3,702 (3,580-4,050) | 2,598 (2,489-2,982) | 2,578 (2,466-3,839) | 2,549 (2,470-2,916) |

## cold: median (min-max) of per-block values, ms

| item | PA | PB | PC | PD |
|---|---|---|---|---|
| admin.accounts | 15.8 (13.6-53.2) | 15.6 (15.0-879) | 15.9 (15.0-1,217) | 15.6 (14.8-339) |
| admin.coaches | 44.0 (39.7-1,126) | 47.9 (43.5-59.8) | 43.8 (41.5-2,439) | 46.9 (42.4-3,183) |
| admin.matches | 89.2 (65.0-775) | 54.6 (34.1-66.6) | 32.6 (30.1-1,230) | 31.5 (30.4-881) |
| admin.unresolved_links | 268 (253-5,000) **1 timeouts in 1 blocks** | 277 (249-2,887) | 300 (265-5,000) **1 timeouts in 1 blocks** | 335 (248-5,000) **1 timeouts in 1 blocks** |
| advanced_search | 7.8 (5.3-67.1) | 11.0 (7.6-1,157) | 8.8 (7.3-257) | 22.8 (7.0-5,000) **1 timeouts in 1 blocks** |
| club.crowds | 16.8 (16.1-27.7) | 16.2 (15.7-26.6) | 27.3 (14.9-29.1) | 18.2 (15.3-26.2) |
| club.leaders | 7.4 (6.9-14.5) | 7.7 (6.8-17.3) | 7.3 (6.4-826) | 13.2 (7.0-806) |
| club.match_records | 26.0 (21.7-163) | 22.8 (22.0-37.6) | 21.7 (20.5-27.7) | 22.8 (20.3-3,730) |
| club.players | 13.1 (10.6-703) | 19.8 (11.4-355) | 15.0 (10.7-22.5) | 12.1 (11.0-19.1) |
| club.seasons | 6.3 (4.6-5,000) **1 timeouts in 1 blocks** | 7.4 (4.9-98.1) | 6.0 (5.4-1,787) | 6.8 (5.6-662) |
| compare.averages | 219 (91.2-4,028) | 99.2 (92.8-303) | 136 (96.6-5,000) **1 timeouts in 1 blocks** | 155 (95.3-5,000) **2 timeouts in 2 blocks** |
| compare.leaders | 58.3 (43.5-3,605) | 151 (54.2-5,000) **1 timeouts in 1 blocks** | 77.5 (48.8-5,000) **1 timeouts in 1 blocks** | 88.9 (51.7-5,000) **1 timeouts in 1 blocks** |
| compare.summary | 7.0 (6.2-12.3) | 12.5 (10.0-15.6) | 13.5 (10.4-24.8) | 12.2 (10.8-19.5) |
| grid.club_x_games | 83.2 (79.4-96.2) | 109 (81.4-126) | 88.7 (80.3-492) | 83.0 (80.0-3,730) |
| grid.stat_x_finals | 269 (218-3,557) | 223 (173-645) | 198 (173-359) | 188 (168-5,000) **1 timeouts in 1 blocks** |
| grid.teammate_x_premier | 36.6 (31.3-5,498) | 74.3 (68.4-5,000) **1 timeouts in 1 blocks** | 90.1 (69.7-5,000) **1 timeouts in 1 blocks** | 80.8 (71.1-5,000) **1 timeouts in 1 blocks** |
| match.batch24 | 1,110 (1,080-5,000) **1 timeouts in 1 blocks** | 75.1 (63.4-5,983) | 94.2 (57.2-5,000) **1 timeouts in 1 blocks** | 80.9 (61.4-5,000) **1 timeouts in 1 blocks** |
| match.one | 18.0 (16.0-5,000) **1 timeouts in 1 blocks** | 12.6 (9.6-18.5) | 11.9 (8.0-418) | 22.7 (10.8-3,451) |
| match_search | 10.0 (9.8-32.2) | 12.3 (10.1-19.4) | 11.2 (9.6-33.4) | 11.5 (9.0-457) |
| nl.career | 55.5 (6.9-104) | 12.0 (9.5-65.3) | 32.5 (10.6-1,241) | 28.1 (9.1-385) |
| nl.context | 12.5 (11.9-13.8) | 9.2 (8.2-15.9) | 9.4 (7.7-15.3) | 11.3 (8.0-12.7) |
| nl.game | 1,080 (954-1,358) | 1,089 (1,001-1,500) | 1,061 (952-1,470) | 1,053 (949-5,000) **1 timeouts in 1 blocks** |
| nl.h2h | 13.0 (9.2-576) | 14.5 (13.1-697) | 14.9 (11.7-37.2) | 30.6 (12.9-298) |
| nl.season | 127 (108-219) | 142 (109-185) | 127 (106-5,000) **1 timeouts in 1 blocks** | 126 (107-2,212) |
| nl.team | 86.8 (76.1-194) | 107 (83.7-151) | 120 (88.5-1,269) | 88.8 (82.7-297) |
| player.clubs | 1.9 (1.5-2.4) | 2.0 (1.5-4.9) | 1.7 (1.3-4.8) | 1.9 (1.5-121) |
| player.matches | 85.4 (53.1-5,000) **1 timeouts in 1 blocks** | 22.3 (18.9-124) | 22.3 (16.4-107) | 41.7 (17.7-5,000) **1 timeouts in 1 blocks** |
| player.seasons | 3.7 (3.1-1,641) | 7.4 (4.0-10.4) | 8.1 (3.4-265) | 5.4 (3.3-1,331) |
| records.career | 29.5 (20.6-994) | 21.9 (19.6-40.8) | 25.1 (21.3-339) | 23.2 (21.3-506) |
| records.match | 11.7 (5.8-3,027) | 16.3 (8.4-27.5) | 29.9 (6.9-64.9) | 25.7 (6.0-4,509) |
| records.season | 84.7 (64.8-1,270) | 80.6 (69.4-285) | 84.8 (70.7-420) | 71.5 (67.0-2,630) |
| search.autocomplete | 144 (130-5,000) **1 timeouts in 1 blocks** | 90.6 (87.1-132) | 88.6 (81.8-4,536) | 105 (87.1-3,772) |
| search.player.full | 11.6 (6.5-47.9) | 12.0 (7.2-44.0) | 11.2 (6.8-94.4) | 12.5 (6.9-3,722) |
| search.player.short | 106 (75.6-585) | 78.1 (72.4-3,797) | 87.8 (81.5-1,656) | 81.9 (73.6-786) |
| search.player.surname | 14.0 (8.2-5,000) **1 timeouts in 1 blocks** | 18.6 (8.2-25.5) | 14.2 (10.5-5,000) **1 timeouts in 1 blocks** | 50.6 (11.2-5,000) **1 timeouts in 1 blocks** |
| season.ladder | 3.8 (2.2-16.4) | 2.4 (2.1-4.2) | 4.0 (2.0-105) | 3.1 (1.9-380) |
| season.matches | 5.1 (4.4-76.6) | 5.3 (4.6-6.4) | 5.7 (4.3-409) | 5.3 (3.6-51.4) |
| season.round_ladder | 14.1 (11.2-112) | 14.1 (12.6-27.7) | 15.6 (12.7-401) | 22.9 (14.5-657) |
| season.top_stats | 6.5 (5.3-128) | 7.0 (5.8-44.9) | 5.6 (5.1-5,000) **1 timeouts in 1 blocks** | 48.7 (8.7-573) |
| TOTAL | 4,819 (3,957-60,500) | 3,303 (2,913-28,849) | 3,264 (2,865-60,891) | 6,780 (2,822-82,776) |

## Pre-registered thresholds

- PB materially better than PA: warm:match.batch24, cold:match.batch24
  - after A6 (warm, or cold and corroborated by blocks touched): warm:match.batch24, cold:match.batch24
- PC materially better than PA: warm:match.batch24, cold:match.batch24
  - after A6 (warm, or cold and corroborated by blocks touched): warm:match.batch24, cold:match.batch24
- PD materially better than PA: warm:match.batch24
  - after A6 (warm, or cold and corroborated by blocks touched): warm:match.batch24
- PA materially better than PD: cold:compare.averages
  - after A6 (warm, or cold and corroborated by blocks touched): none
- PB materially better than PD: cold:compare.averages
  - after A6 (warm, or cold and corroborated by blocks touched): none

## Blocks touched (hit + read) per item, EXPLAIN, median (min-max)

| item | PA | PB | PC | PD |
|---|---|---|---|---|
| admin.matches | 1,307 (1,304-1,307) | 1,025 (1,025-1,031) | 781 (781-784) | 781 (781-784) |
| advanced_search | 1,838 (1,838-1,841) | 1,647 (1,647-1,653) | 621 (621-621) | 621 (621-624) |
| compare.summary | 862 (862-862) | 455 (455-469) | 455 (455-466) | 455 (455-455) |
| grid.stat_x_finals | 36,271 (36,271-36,271) | 10,845 (10,845-10,848) | 9,964 (9,964-9,964) | 9,964 (9,964-9,967) |
| grid.teammate_x_premier | 2,438 (2,438-2,444) | 8,757 (8,757-8,757) | 8,095 (8,095-8,104) | 8,095 (8,095-8,098) |
| match.batch24 | 11,377 (11,374-11,377) | 3,880 (3,877-3,883) | 3,803 (3,800-3,806) | 3,800 (3,800-3,803) |
| match.one | 654 (654-657) | 291 (291-294) | 291 (291-294) | 294 (291-297) |
| nl.career | 282 (282-282) | 551 (551-551) | 457 (457-463) | 457 (457-457) |
| nl.h2h | 864 (864-874) | 454 (454-468) | 454 (454-464) | 454 (454-468) |
| player.matches | 54,476 (54,476-54,485) | 2,505 (1,619-2,505) | 2,505 (2,505-2,505) | 2,505 (1,619-2,511) |
| records.match | 926 (926-929) | 549 (549-549) | 549 (549-555) | 549 (549-549) |
| search.autocomplete | 1,754 (1,754-1,774) | 1,145 (1,145-1,165) | 1,014 (1,014-1,019) | 1,027 (1,027-1,038) |
| season.matches | 158 (158-158) | 14.0 (14.0-14.0) | 14.0 (14.0-14.0) | 14.0 (14.0-14.0) |

## Restore, step, settle, validation

- restore PD: 63,321 (27,416-307,565) ms, privileges 1,002 (895-2,768) ms, rc [1]
- restore PX: 53,688 (25,562-386,313) ms, privileges 982 (897-4,677) ms, rc [1]
- step PB ANALYZE: 4,253 (3,683-48,468) ms, leader CPU 3.4 (2.9-3.5) s, WAL 1.4 (1.4-1.8) MB, size change 0.9 (0.9-1.0) MB, reads 20,858 (18,081-22,157), writes 1,853 (1,661-3,423)
- step PC VACUUM (ANALYZE): 5,221 (4,134-88,593) ms, leader CPU 3.9 (3.0-4.1) s, WAL 4.3 (4.3-5.5) MB, size change -2.4 (-2.4--2.3) MB, reads 43,039 (38,778-45,622), writes 22,885 (21,244-24,471)
- settle block 2: settled=True 12.1 s, first table 0 s, tables touched 57
- settle block 3: settled=True 10.1 s, first table 0 s, tables touched 57
- settle block 4: settled=True 26.1 s, first table 0 s, tables touched 57
- settle block 5: settled=True 30.1 s, first table 0 s, tables touched 57
- settle block 6: settled=True 34.1 s, first table 0 s, tables touched 57
- settle block 7: settled=True 19.1 s, first table 8.1 s, tables touched 57
- settle block 8: settled=True 14.1 s, first table 1 s, tables touched 57
- validation PA: 122,267 (104,945-137,967) ms; passed/failed/skipped per block [(89, 9, 0), (89, 9, 0), (90, 8, 0), (88, 10, 0), (91, 7, 0), (89, 9, 0), (89, 9, 0)]
  - club-comparison.test.ts: 85,150 (68,467-92,295) ms
  - player-matching.test.ts: 34,241 (33,187-48,350) ms
  - FAILED in 7 of 7: club-comparison.test.ts | keeps each independent parallel query group under the group ceiling | statement timeout=False | 20,130 (16,291-21,585) ms
  - FAILED in 7 of 7: club-comparison.test.ts | keeps every warm H2H query under the query ceiling for both rivalry scales | statement timeout=False | 21,536 (17,566-23,594) ms
  - FAILED in 7 of 7: club-comparison.test.ts | keeps the route-equivalent composed data load under the route ceiling | statement timeout=False | 21,697 (17,476-22,498) ms
  - FAILED in 7 of 7: player-matching.test.ts | carries the lineage on every source row and candidate club | statement timeout=True | 5,002 (5,002-5,002) ms
  - FAILED in 5 of 7: player-matching.test.ts | gates lineage-aware club matching to the authorised sources | statement timeout=True | 5,002 (5,002-5,003) ms
  - FAILED in 7 of 7: player-matching.test.ts | keeps the known player id out of the evidence the scorer sees | statement timeout=True | 5,003 (5,003-5,010) ms
  - FAILED in 1 of 7: player-matching.test.ts | matches across punctuation, because both sides are normalised in SQL | statement timeout=True | 11,075 (11,075-11,075) ms
  - FAILED in 7 of 7: player-matching.test.ts | raises no contradiction against links AFLDB already confirmed (empirical corpus) | statement timeout=True | 5,002 (5,002-5,003) ms
  - FAILED in 6 of 7: player-matching.test.ts | reads draft picks at draft_person grain, never per pick | statement timeout=True | 5,031 (5,029-5,033) ms
  - FAILED in 7 of 7: player-matching.test.ts | recalls the true player for confirmed links (empirical corpus) | statement timeout=True | 5,002 (5,002-5,004) ms
- validation PB: 27,326 (25,587-60,657) ms; passed/failed/skipped per block [(98, 0, 0), (98, 0, 0), (98, 0, 0), (98, 0, 0), (97, 1, 0), (98, 0, 0), (98, 0, 0)]
  - club-comparison.test.ts: 21,012 (19,128-41,358) ms
  - player-matching.test.ts: 3,545 (3,363-16,444) ms
  - FAILED in 1 of 7: player-matching.test.ts | matches across punctuation, because both sides are normalised in SQL | statement timeout=True | 6,252 (6,252-6,252) ms
- validation PC: 25,564 (25,264-63,782) ms; passed/failed/skipped per block [(98, 0, 0), (98, 0, 0), (98, 0, 0), (98, 0, 0), (96, 2, 0), (98, 0, 0), (98, 0, 0)]
  - club-comparison.test.ts: 19,451 (19,162-40,744) ms
  - player-matching.test.ts: 3,385 (3,335-19,114) ms
  - FAILED in 1 of 7: club-comparison.test.ts | exposes pair-level period-score coverage for both witness rivalries | statement timeout=True | 5,022 (5,022-5,022) ms
  - FAILED in 1 of 7: player-matching.test.ts | matches across punctuation, because both sides are normalised in SQL | statement timeout=True | 6,495 (6,495-6,495) ms
- validation PD: 37,724 (25,942-69,349) ms; passed/failed/skipped per block [(98, 0, 0), (98, 0, 0), (97, 1, 0), (96, 2, 0), (98, 0, 0), (98, 0, 0), (97, 1, 0)]
  - club-comparison.test.ts: 24,240 (19,154-48,500) ms
  - player-matching.test.ts: 4,162 (3,398-34,097) ms
  - FAILED in 2 of 7: club-comparison.test.ts | exposes pair-level period-score coverage for both witness rivalries | statement timeout=True | 5,018 (5,015-5,021) ms
  - FAILED in 2 of 7: player-matching.test.ts | matches across punctuation, because both sides are normalised in SQL | statement timeout=True | 7,976 (7,655-8,296) ms

## State

- PA: size 443 (443-443) MB; non-empty tables with statistics 0.0 (0.0-0.0) of 85.0 (85.0-85.0); reltuples unknown 21.0 (21.0-21.0); relallvisible/relpages 0.0 (0.0-0.0) %; last_analyze 0.0 (0.0-0.0), last_autoanalyze 0.0 (0.0-0.0), last_vacuum 0.0 (0.0-0.0), last_autovacuum 0.0 (0.0-0.0); GIN pending []
- PB: size 444 (444-444) MB; non-empty tables with statistics 85.0 (85.0-85.0) of 85.0 (85.0-85.0); reltuples unknown 0.0 (0.0-0.0); relallvisible/relpages 0.0 (0.0-0.0) %; last_analyze 106 (106-106), last_autoanalyze 0.0 (0.0-0.0), last_vacuum 0.0 (0.0-0.0), last_autovacuum 0.0 (0.0-0.0); GIN pending []
- PC: size 440 (440-440) MB; non-empty tables with statistics 85.0 (85.0-85.0) of 85.0 (85.0-85.0); reltuples unknown 0.0 (0.0-0.0); relallvisible/relpages 99.2 (99.2-99.2) %; last_analyze 106 (106-106), last_autoanalyze 0.0 (0.0-0.0), last_vacuum 106 (106-106), last_autovacuum 0.0 (0.0-0.0); GIN pending []
- PD: size 439 (439-439) MB; non-empty tables with statistics 57.0 (57.0-57.0) of 85.0 (85.0-85.0); reltuples unknown 21.0 (21.0-21.0); relallvisible/relpages 98.1 (88.6-98.1) %; last_analyze 0.0 (0.0-0.0), last_autoanalyze 57.0 (57.0-57.0), last_vacuum 0.0 (0.0-0.0), last_autovacuum 36.0 (36.0-36.0); GIN pending []

## Restore or rebuild + step + validation per block, seconds

```
2 {'PA': {'load': 89.9, 'step': 0.0, 'wait': 0, 'val': 122.3, 'total': 212.2}, 'PB': {'load': 89.9, 'step': 48.5, 'wait': 0, 'val': 27.1, 'total': 165.5}, 'PC': {'load': 89.9, 'step': 4.5, 'wait': 0, 'val': 25.3, 'total': 119.7}, 'PD': {'load': 28.7, 'step': 0.0, 'wait': 12.1, 'val': 28.6, 'total': 69.4}}
3 {'PA': {'load': 251.5, 'step': 0.0, 'wait': 0, 'val': 128.7, 'total': 380.2}, 'PB': {'load': 251.5, 'step': 46.9, 'wait': 0, 'val': 27.3, 'total': 325.6}, 'PC': {'load': 251.5, 'step': 5.2, 'wait': 0, 'val': 26.4, 'total': 283.1}, 'PD': {'load': 86.7, 'step': 0.0, 'wait': 10.1, 'val': 37.7, 'total': 134.5}}
4 {'PA': {'load': 53.7, 'step': 0.0, 'wait': 0, 'val': 128.3, 'total': 182.0}, 'PB': {'load': 53.7, 'step': 3.7, 'wait': 0, 'val': 35.7, 'total': 93.0}, 'PC': {'load': 53.7, 'step': 6.0, 'wait': 0, 'val': 25.6, 'total': 85.3}, 'PD': {'load': 31.0, 'step': 0.0, 'wait': 26.1, 'val': 58.4, 'total': 115.5}}
5 {'PA': {'load': 47.1, 'step': 0.0, 'wait': 0, 'val': 138.0, 'total': 185.1}, 'PB': {'load': 47.1, 'step': 17.0, 'wait': 0, 'val': 28.4, 'total': 92.5}, 'PC': {'load': 47.1, 'step': 4.7, 'wait': 0, 'val': 28.0, 'total': 79.8}, 'PD': {'load': 307.6, 'step': 0.0, 'wait': 30.1, 'val': 69.3, 'total': 407.0}}
6 {'PA': {'load': 386.3, 'step': 0.0, 'wait': 0, 'val': 113.8, 'total': 500.1}, 'PB': {'load': 386.3, 'step': 4.3, 'wait': 0, 'val': 60.7, 'total': 451.2}, 'PC': {'load': 386.3, 'step': 88.6, 'wait': 0, 'val': 63.8, 'total': 538.7}, 'PD': {'load': 237.9, 'step': 0.0, 'wait': 34.1, 'val': 31.2, 'total': 303.2}}
7 {'PA': {'load': 25.6, 'step': 0.0, 'wait': 0, 'val': 122.1, 'total': 147.7}, 'PB': {'load': 25.6, 'step': 3.8, 'wait': 0, 'val': 26.2, 'total': 55.6}, 'PC': {'load': 25.6, 'step': 37.1, 'wait': 0, 'val': 25.3, 'total': 87.9}, 'PD': {'load': 63.3, 'step': 0.0, 'wait': 19.1, 'val': 25.9, 'total': 108.4}}
8 {'PA': {'load': 50.6, 'step': 0.0, 'wait': 0, 'val': 104.9, 'total': 155.6}, 'PB': {'load': 50.6, 'step': 3.7, 'wait': 0, 'val': 25.6, 'total': 79.9}, 'PC': {'load': 50.6, 'step': 4.1, 'wait': 0, 'val': 25.5, 'total': 80.2}, 'PD': {'load': 27.4, 'step': 0.0, 'wait': 14.1, 'val': 40.1, 'total': 81.7}}
PB: total >= 10 % shorter than PA in 6 of 7; saving % [22.0, 14.3, 48.9, 50.0, 9.8, 62.3, 48.6] ; step+wait+validation only: median 67 %
PC: total >= 10 % shorter than PA in 6 of 7; saving % [43.6, 25.5, 53.1, 56.9, -7.7, 40.5, 48.4] ; step+wait+validation only: median 75 %
PD: total >= 10 % shorter than PA in 6 of 7; saving % [67.3, 64.6, 36.5, -119.9, 39.4, 26.6, 47.5] ; step+wait+validation only: median 48 %
```
