# T: N = 5 blocks [1, 2, 3, 4, 5]; load per item: median 6.5, max 14.3


## warm: median (min-max) of per-block values, ms

| item | TA0 | TA | TC | TD |
|---|---|---|---|---|
| admin.accounts | 15.8 (12.6-16.8) | 15.1 (14.2-15.4) | 15.3 (15.1-15.6) | 15.4 (14.8-16.1) |
| admin.coaches | 33.1 (27.3-35.9) | 33.9 (33.7-36.2) | 34.4 (32.4-37.2) | 37.5 (32.6-41.3) |
| admin.matches | 31.9 (25.9-33.6) | 32.7 (31.3-34.1) | 33.8 (29.4-35.7) | 38.1 (31.9-46.5) |
| admin.unresolved_links | 174 (135-187) | 159 (157-167) | 162 (157-172) | 168 (162-186) |
| advanced_search | 7.9 (6.2-9.6) | 7.8 (6.8-8.7) | 6.9 (6.8-10.7) | 9.0 (7.8-13.6) |
| club.crowds | 18.6 (14.9-22.9) | 18.3 (16.2-19.8) | 16.6 (15.9-27.5) | 17.9 (15.4-20.9) |
| club.leaders | 9.9 (6.6-11.1) | 8.0 (7.6-10.8) | 7.9 (7.3-9.1) | 8.9 (7.6-14.8) |
| club.match_records | 23.2 (16.7-25.6) | 22.5 (21.6-23.7) | 21.9 (20.9-26.8) | 23.4 (22.3-26.3) |
| club.players | 12.9 (9.9-15.5) | 13.3 (12.4-14.7) | 12.7 (12.1-16.8) | 13.1 (11.9-16.6) |
| club.seasons | 3.9 (3.8-5.3) | 4.5 (3.8-5.4) | 4.4 (3.7-5.9) | 4.1 (3.9-4.9) |
| compare.averages | 98.0 (75.9-106) | 98.6 (96.5-100) **1 timeouts in 1 blocks** | 96.3 (94.1-109) | 98.8 (95.8-120) |
| compare.leaders | 44.4 (25.9-59.9) | 37.4 (34.1-41.8) **1 timeouts in 1 blocks** | 33.0 (30.5-40.3) | 43.8 (33.4-48.3) |
| compare.summary | 12.3 (11.0-13.5) | 11.6 (11.2-13.7) | 13.4 (10.4-15.4) | 12.1 (10.2-16.1) |
| grid.club_x_games | 91.3 (68.5-96.9) | 90.7 (83.6-92.6) | 86.6 (82.6-93.3) | 84.7 (83.4-99.9) |
| grid.stat_x_finals | 172 (139-190) | 159 (148-1,218) **2 timeouts in 1 blocks** | 166 (163-197) | 170 (164-185) |
| grid.teammate_x_premier | 56.5 (43.3-61.8) | 51.6 (47.3-52.8) | 48.5 (46.2-51.9) | 51.5 (45.9-62.6) |
| match.batch24 | 816 (55.7-869) | 807 (58.7-814) | 56.9 (52.9-64.1) | 60.8 (57.0-69.1) |
| match.one | 41.3 (11.6-42.6) | 41.4 (10.6-43.7) | 12.1 (11.7-14.1) | 12.3 (9.3-12.8) |
| match_search | 11.9 (8.3-15.3) | 12.0 (10.0-12.6) | 12.2 (10.2-12.3) | 11.9 (11.3-12.4) |
| nl.career | 10.4 (5.7-31.3) | 24.4 (11.0-29.6) | 9.2 (7.9-23.5) | 25.9 (9.7-57.1) |
| nl.context | 9.9 (7.7-11.6) | 12.1 (9.1-13.5) | 11.0 (10.1-11.5) | 10.9 (10.0-12.0) |
| nl.game | 764 (585-780) | 740 (728-770) **2 timeouts in 1 blocks** | 727 (723-802) | 746 (734-841) |
| nl.h2h | 16.3 (13.1-28.7) | 16.0 (13.6-65.6) | 29.8 (14.8-31.9) | 15.2 (13.8-24.7) |
| nl.season | 108 (78.5-155) | 120 (103-125) | 104 (101-123) | 142 (98.9-151) |
| nl.team | 93.8 (62.5-98.7) | 94.4 (78.3-128) | 91.6 (78.5-124) | 96.6 (77.9-129) |
| player.clubs | 1.7 (1.4-2.4) | 1.8 (1.6-2.5) | 1.6 (1.3-2.1) | 1.9 (1.9-2.4) |
| player.matches | 15.5 (11.9-17.4) | 17.1 (15.9-18.0) | 18.2 (14.1-18.9) | 18.1 (14.6-27.2) |
| player.seasons | 3.2 (2.4-3.8) | 3.2 (3.0-4.1) | 3.3 (2.9-3.3) | 3.4 (3.2-4.4) |
| records.career | 22.2 (18.3-25.9) | 23.2 (21.3-26.6) | 22.8 (21.0-23.7) | 24.6 (23.0-25.7) |
| records.match | 7.9 (5.6-10.6) | 7.8 (7.4-9.1) | 7.6 (6.0-7.8) | 8.3 (6.8-11.4) |
| records.season | 64.4 (48.4-67.4) | 63.1 (60.8-66.0) | 65.3 (62.3-65.9) | 62.1 (60.9-77.3) |
| search.autocomplete | 41.5 (14.8-44.1) | 42.4 (14.3-43.9) | 14.6 (14.2-17.1) | 20.0 (12.8-22.2) |
| search.player.full | 47.4 (15.8-51.6) | 48.3 (16.0-49.9) | 14.1 (12.5-15.1) | 16.3 (12.7-18.6) |
| search.player.short | 79.1 (59.4-84.7) | 76.1 (73.8-82.2) | 82.9 (80.0-91.4) | 85.5 (80.8-90.3) |
| search.player.surname | 43.6 (15.0-49.7) | 45.1 (17.6-47.4) | 17.9 (15.0-18.9) | 17.3 (14.2-20.2) |
| season.ladder | 2.3 (1.8-3.0) | 2.4 (2.2-2.5) | 2.3 (2.1-2.9) | 2.4 (2.3-3.5) |
| season.matches | 4.2 (3.4-5.5) | 5.1 (3.8-6.6) | 4.7 (4.0-5.5) | 4.9 (4.3-6.1) |
| season.round_ladder | 13.2 (9.9-13.8) | 14.4 (12.2-15.4) | 12.5 (12.1-14.0) | 14.4 (12.1-15.8) |
| season.top_stats | 7.3 (6.2-8.0) | 8.7 (7.1-10.1) | 7.3 (6.8-7.5) | 7.3 (7.0-12.6) |
| TOTAL | 3,040 (2,176-3,193) | 2,994 (2,158-4,084) | 2,128 (2,064-2,288) | 2,175 (2,094-2,452) |

## cold: median (min-max) of per-block values, ms

| item | TA0 | TA | TC | TD |
|---|---|---|---|---|
| admin.accounts | 16.6 (13.8-19.8) | 57.7 (15.4-1,200) | 16.6 (15.2-18.7) | 16.6 (15.7-19.3) |
| admin.coaches | 43.5 (36.0-59.8) | 47.4 (43.7-1,315) | 45.4 (41.4-50.4) | 45.7 (43.6-169) |
| admin.matches | 32.5 (24.2-50.5) | 441 (30.3-1,652) | 38.6 (30.8-44.5) | 32.9 (30.3-243) |
| admin.unresolved_links | 237 (176-3,430) | 268 (211-5,000) **1 timeouts in 1 blocks** | 213 (208-267) | 230 (212-1,840) |
| advanced_search | 6.9 (5.8-12.3) | 16.2 (6.8-112) | 10.1 (6.6-14.2) | 14.0 (7.8-106) |
| club.crowds | 20.2 (12.4-86.6) | 21.9 (16.1-40.2) | 16.3 (15.3-18.8) | 21.0 (15.5-32.4) |
| club.leaders | 11.2 (7.9-24.0) | 8.2 (7.8-8.4) | 8.1 (6.5-12.5) | 14.7 (9.2-18.3) |
| club.match_records | 21.9 (18.8-26.4) | 27.3 (21.5-211) | 31.7 (20.9-45.2) | 25.5 (23.6-30.1) |
| club.players | 13.2 (9.6-24.7) | 15.7 (12.5-19.5) | 19.0 (11.6-23.7) | 16.1 (11.3-23.5) |
| club.seasons | 8.3 (7.3-179) | 7.9 (4.6-2,420) | 7.8 (5.2-10.9) | 7.9 (5.0-11.7) |
| compare.averages | 98.2 (91.2-176) | 236 (107-5,000) **2 timeouts in 2 blocks** | 118 (92.6-180) | 125 (98.4-2,056) |
| compare.leaders | 44.8 (25.1-138) | 161 (31.7-5,000) **2 timeouts in 2 blocks** | 49.2 (32.5-116) | 55.6 (29.3-122) |
| compare.summary | 11.0 (10.3-11.5) | 11.1 (10.5-23.0) | 14.3 (11.3-26.4) | 12.4 (11.9-14.1) |
| grid.club_x_games | 96.3 (68.1-130) | 91.7 (83.9-6,006) | 90.5 (84.0-100) | 98.1 (86.5-126) |
| grid.stat_x_finals | 376 (161-399) | 360 (152-5,000) **1 timeouts in 1 blocks** | 169 (164-422) | 367 (161-437) |
| grid.teammate_x_premier | 112 (94.1-277) | 161 (112-806) | 127 (108-320) | 123 (109-1,048) |
| match.batch24 | 830 (58.5-1,972) | 851 (789-2,061) | 85.5 (62.4-147) | 113 (62.7-1,013) |
| match.one | 41.0 (18.7-80.9) | 39.0 (36.4-768) | 12.0 (7.0-14.4) | 27.3 (14.0-57.7) |
| match_search | 11.8 (9.2-21.0) | 12.0 (11.7-38.4) | 12.1 (11.3-20.8) | 16.6 (10.3-30.2) |
| nl.career | 26.8 (9.4-67.8) | 42.1 (9.4-196) | 31.9 (9.0-87.0) | 11.0 (8.8-34.5) |
| nl.context | 13.0 (7.4-14.1) | 10.7 (9.8-21.2) | 12.8 (9.1-15.2) | 10.6 (9.8-12.4) |
| nl.game | 786 (580-842) | 1,367 (768-5,000) **2 timeouts in 2 blocks** | 854 (713-1,821) | 790 (723-3,192) |
| nl.h2h | 30.9 (13.9-376) | 30.3 (12.7-398) | 13.5 (13.1-33.2) | 35.7 (12.3-87.7) |
| nl.season | 103 (101-131) | 133 (102-5,000) **1 timeouts in 1 blocks** | 121 (101-167) | 131 (111-1,644) |
| nl.team | 79.0 (62.7-90.0) | 86.1 (79.3-874) | 111 (76.6-133) | 84.6 (80.0-184) |
| player.clubs | 2.0 (1.3-4.0) | 2.1 (1.4-4.2) | 1.6 (1.3-3.2) | 2.0 (1.4-2.2) |
| player.matches | 27.4 (15.1-108) | 85.6 (17.8-5,000) **1 timeouts in 1 blocks** | 20.4 (14.5-21.7) | 86.2 (15.5-1,866) |
| player.seasons | 4.0 (3.2-6.5) | 4.0 (3.8-36.9) | 8.0 (3.6-12.6) | 7.9 (4.3-1,075) |
| records.career | 21.8 (15.4-41.2) | 22.3 (21.0-280) | 22.3 (19.6-26.6) | 28.1 (21.5-33.5) |
| records.match | 22.6 (8.3-30.3) | 31.6 (6.4-5,000) **1 timeouts in 1 blocks** | 28.0 (9.3-60.9) | 29.7 (6.4-448) |
| records.season | 77.7 (47.7-888) | 68.4 (55.7-1,586) | 74.3 (64.3-77.9) | 63.5 (60.1-171) |
| search.autocomplete | 44.2 (17.0-488) | 55.5 (36.2-5,000) **1 timeouts in 1 blocks** | 16.5 (12.2-20.8) | 20.2 (10.8-35.2) |
| search.player.full | 67.8 (26.9-69.7) | 59.2 (48.0-2,666) | 13.8 (8.5-33.9) | 13.3 (10.0-25.2) |
| search.player.short | 87.9 (59.1-117) | 132 (92.5-913) | 108 (84.4-123) | 98.1 (79.1-315) |
| search.player.surname | 39.3 (33.6-64.6) | 52.2 (19.3-65.4) | 15.9 (14.0-27.5) | 31.4 (12.6-1,003) |
| season.ladder | 2.6 (2.2-377) | 2.6 (2.4-6.2) | 2.5 (1.9-9.8) | 3.2 (2.3-5.4) |
| season.matches | 5.1 (4.1-9.0) | 4.7 (3.7-5.0) | 5.6 (5.4-8.5) | 4.6 (3.5-8.8) |
| season.round_ladder | 13.7 (10.7-325) | 20.0 (12.9-1,251) | 13.3 (11.5-18.4) | 20.4 (14.5-444) |
| season.top_stats | 37.4 (6.9-59.7) | 56.0 (7.8-4,757) | 7.3 (6.2-52.9) | 17.7 (8.0-108) |
| TOTAL | 3,940 (2,666-9,623) | 4,735 (4,129-64,286) | 2,649 (2,568-3,703) | 3,827 (2,701-15,418) |

## Pre-registered thresholds

- TC materially better than TA0: warm:match.batch24, cold:match.batch24
  - after A6 (warm, or cold and corroborated by blocks touched): warm:match.batch24, cold:match.batch24
- TD materially better than TA0: warm:match.batch24
  - after A6 (warm, or cold and corroborated by blocks touched): warm:match.batch24
- TA0 materially better than TA: cold:compare.averages, cold:compare.leaders, cold:nl.game
  - after A6 (warm, or cold and corroborated by blocks touched): none
- TC materially better than TA: warm:match.batch24, cold:compare.averages, cold:compare.leaders, cold:match.batch24, cold:nl.game
  - after A6 (warm, or cold and corroborated by blocks touched): warm:match.batch24, cold:match.batch24
- TD materially better than TA: warm:match.batch24, cold:compare.averages, cold:compare.leaders, cold:match.batch24, cold:nl.game
  - after A6 (warm, or cold and corroborated by blocks touched): warm:match.batch24, cold:match.batch24

## Blocks touched (hit + read) per item, EXPLAIN, median (min-max)

| item | TA0 | TA | TC | TD |
|---|---|---|---|---|
| admin.unresolved_links | 5,407 (1,163-5,422) | 1,700 (1,165-1,722) | 1,169 (1,165-1,185) | 1,169 (1,165-1,169) |
| grid.club_x_games | 32,141 (15,784-32,141) | 17,569 (15,784-17,569) | 15,785 (15,784-15,785) | 15,785 (15,784-15,788) |
| grid.stat_x_finals | 51,805 (10,365-51,813) | 11,729 (10,365-11,729) | 10,451 (10,355-10,452) | 10,462 (10,365-10,465) |
| grid.teammate_x_premier | 23,819 (8,293-23,839) | 9,247 (8,293-9,267) | 8,273 (8,273-8,282) | 8,273 (8,273-8,273) |
| match.batch24 | 17,454 (4,213-17,454) | 17,454 (4,213-17,454) | 4,404 (4,216-4,407) | 4,401 (4,213-4,404) |
| match.one | 822 (313-825) | 822 (313-825) | 316 (310-319) | 319 (313-322) |
| search.autocomplete | 1,409 (725-1,409) | 1,414 (725-1,423) | 822 (725-822) | 822 (725-833) |
| search.player.full | 1,435 (781-1,440) | 1,432 (786-1,444) | 879 (781-887) | 879 (781-879) |

## Restore, step, settle, validation

- rebuild: 771,269 (607,291-940,808) ms
- step TA ANALYZE: 28,534 (2,228-53,500) ms, leader CPU 2.4 (2.0-2.6) s, WAL 0.8 (0.8-0.8) MB, size change 0.4 (0.4-0.4) MB, reads 9,771 (9,771-9,771), writes 0.0 (0.0-0.0)
- step TC VACUUM (ANALYZE): 2,530 (2,426-41,253) ms, leader CPU 2.2 (2.2-2.5) s, WAL 3.7 (2.0-3.8) MB, size change 0.8 (0.7-0.8) MB, reads 9,773 (9,771-9,773), writes 0.0 (0.0-0.0)
- step TD ANALYZE: 3,938 (2,242-9,422) ms, leader CPU 2.1 (2.0-2.4) s, WAL 0.8 (0.8-0.8) MB, size change 0.4 (0.4-0.4) MB, reads 9,771 (9,769-9,771), writes 0.0 (0.0-0.0)
- step TE ANALYZE: 18,414 (5,438-22,560) ms, leader CPU 2.1 (2.0-2.6) s, WAL 0.8 (0.8-1.9) MB, size change 0.4 (0.4-0.4) MB, reads 9,769 (9,769-9,769), writes 0.0 (0.0-5,398)
- settle block 1: settled=True 47.2 s, first table 0 s, tables touched 38
- settle block 2: settled=True 32.1 s, first table 0 s, tables touched 38
- settle block 3: settled=True 39.2 s, first table 0 s, tables touched 38
- settle block 4: settled=True 45.2 s, first table 0 s, tables touched 38
- settle block 5: settled=True 36.2 s, first table 0 s, tables touched 38
- validation TA0: 111,289 (107,607-143,197) ms; passed/failed/skipped per block [(186, 0, 0), (182, 4, 0), (180, 6, 0), (182, 4, 0), (182, 4, 0)]
  - club-comparison.test.ts: 19,774 (17,026-36,461) ms
  - player-matching.test.ts: 24,374 (14,964-29,706) ms
  - release-gates.test.ts: 60,791 (54,904-78,307) ms
  - FAILED in 1 of 5: club-comparison.test.ts | exposes pair-level period-score coverage for both witness rivalries | statement timeout=True | 5,015 (5,015-5,015) ms
  - FAILED in 4 of 5: player-matching.test.ts | raises no contradiction against links AFLDB already confirmed (empirical corpus) | statement timeout=True | 5,196 (5,192-5,199) ms
  - FAILED in 4 of 5: player-matching.test.ts | raises no contradiction from a club-text source, resolved or not | statement timeout=True | 5,016 (5,014-5,016) ms
  - FAILED in 4 of 5: player-matching.test.ts | recalls the true player for confirmed links (empirical corpus) | statement timeout=True | 5,208 (5,207-5,210) ms
  - FAILED in 2 of 5: release-gates.test.ts | agrees with the canonical round votes for every career inside their coverage | statement timeout=True | 5,065 (5,062-5,068) ms
  - FAILED in 1 of 5: release-gates.test.ts | keeps era-limited statistics NULL before they were collected | statement timeout=True | 5,334 (5,334-5,334) ms
  - FAILED in 1 of 5: release-gates.test.ts | opens a data issue for every disputed date | statement timeout=True | 5,309 (5,309-5,309) ms
  - FAILED in 1 of 5: release-gates.test.ts | populates the canonical dates and flags exactly the disputed ones (13,255 historical, 13,347 on the accepted rebuild) | statement timeout=True | 5,348 (5,348-5,348) ms
- validation TA: 127,577 (56,797-162,594) ms; passed/failed/skipped per block [(184, 2, 0), (177, 9, 0), (177, 9, 0), (175, 11, 0), (182, 4, 0)]
  - club-comparison.test.ts: 30,645 (15,201-45,945) ms
  - player-matching.test.ts: 41,803 (3,472-57,478) ms
  - release-gates.test.ts: 37,447 (11,571-55,254) ms
  - FAILED in 1 of 5: club-comparison.test.ts | computes the largest consecutive-break turnaround from the canonical full-time score, never period 4 | statement timeout=True | 5,272 (5,272-5,272) ms
  - FAILED in 3 of 5: club-comparison.test.ts | exposes pair-level period-score coverage for both witness rivalries | statement timeout=True | 5,020 (5,017-5,234) ms
  - FAILED in 1 of 5: club-comparison.test.ts | keeps every warm Stage 6 extended-rivalry query under the query ceiling | statement timeout=True | 5,431 (5,431-5,431) ms
  - FAILED in 1 of 5: club-comparison.test.ts | keeps the parallel Stage 6 extended-rivalry group under the group ceiling | statement timeout=True | 5,246 (5,246-5,246) ms
  - FAILED in 4 of 5: player-matching.test.ts | matches across punctuation, because both sides are normalised in SQL | statement timeout=True | 7,154 (5,902-12,022) ms
  - FAILED in 4 of 5: player-matching.test.ts | raises no contradiction against links AFLDB already confirmed (empirical corpus) | statement timeout=True | 5,202 (5,192-5,952) ms
  - FAILED in 4 of 5: player-matching.test.ts | raises no contradiction from a club-text source, resolved or not | statement timeout=True | 5,015 (5,014-5,015) ms
  - FAILED in 4 of 5: player-matching.test.ts | recalls the true player for confirmed links (empirical corpus) | statement timeout=True | 5,211 (5,201-5,510) ms
  - FAILED in 2 of 5: player-matching.test.ts | recalls the true player for seeded confirmed links (mandatory, always runs) | statement timeout=True | 20,056 (18,890-21,223) ms
  - FAILED in 4 of 5: release-gates.test.ts | 50-199 goals and zero Brownlow votes returns the cohort an independent oracle derives (261 through 2025) | statement timeout=True | 6,073 (5,572-7,026) ms
  - FAILED in 4 of 5: release-gates.test.ts | agrees with the canonical round votes for every career inside their coverage | statement timeout=True | 5,048 (5,024-5,470) ms
  - FAILED in 2 of 5: release-gates.test.ts | leaves the remaining players honestly without a date | statement timeout=False | 148 (147-149) ms
  - FAILED in 1 of 5: release-gates.test.ts | opens a data issue for every disputed date | statement timeout=True | 5,222 (5,222-5,222) ms
- validation TC: 28,801 (28,332-64,951) ms; passed/failed/skipped per block [(185, 1, 0), (186, 0, 0), (186, 0, 0), (186, 0, 0), (185, 1, 0)]
  - club-comparison.test.ts: 14,045 (13,474-32,194) ms
  - player-matching.test.ts: 3,293 (2,879-11,443) ms
  - release-gates.test.ts: 8,301 (8,060-21,589) ms
  - FAILED in 1 of 5: club-comparison.test.ts | exposes pair-level period-score coverage for both witness rivalries | statement timeout=True | 5,016 (5,016-5,016) ms
  - FAILED in 1 of 5: release-gates.test.ts | agrees with the canonical round votes for every career inside their coverage | statement timeout=True | 5,240 (5,240-5,240) ms
- validation TD: 40,928 (30,950-105,041) ms; passed/failed/skipped per block [(186, 0, 0), (186, 0, 0), (185, 1, 0), (181, 5, 0), (185, 1, 0)]
  - club-comparison.test.ts: 17,499 (13,523-31,390) ms
  - player-matching.test.ts: 3,722 (2,940-13,654) ms
  - release-gates.test.ts: 11,183 (8,635-59,807) ms
  - FAILED in 2 of 5: club-comparison.test.ts | exposes pair-level period-score coverage for both witness rivalries | statement timeout=True | 5,016 (5,016-5,016) ms
  - FAILED in 1 of 5: player-matching.test.ts | matches across punctuation, because both sides are normalised in SQL | statement timeout=True | 5,473 (5,473-5,473) ms
  - FAILED in 1 of 5: release-gates.test.ts | 50-199 goals and zero Brownlow votes returns the cohort an independent oracle derives (261 through 2025) | statement timeout=True | 7,926 (7,926-7,926) ms
  - FAILED in 2 of 5: release-gates.test.ts | agrees with the canonical round votes for every career inside their coverage | statement timeout=True | 5,402 (5,026-5,779) ms
  - FAILED in 1 of 5: release-gates.test.ts | opens a data issue for every disputed date | statement timeout=True | 5,114 (5,114-5,114) ms

## State

- template-at-end: size 365 (364-365) MB; non-empty tables with statistics 34.0 (32.0-36.0) of 34.0 (32.0-36.0); reltuples unknown 72.0 (70.0-74.0); relallvisible/relpages 99.2 (98.8-99.3) %; last_analyze 0.0 (0.0-0.0), last_autoanalyze 34.0 (32.0-36.0), last_vacuum 0.0 (0.0-0.0), last_autovacuum 20.0 (18.0-22.0); GIN pending [('ix_club_aliases_trgm', 1), ('ix_players_search_trgm', 430)]
- TA0: size 376 (375-376) MB; non-empty tables with statistics 34.0 (32.0-36.0) of 34.0 (32.0-36.0); reltuples unknown 72.0 (70.0-74.0); relallvisible/relpages 99.2 (98.8-99.3) %; last_analyze 0.0 (0.0-0.0), last_autoanalyze 0.0 (0.0-0.0), last_vacuum 0.0 (0.0-0.0), last_autovacuum 0.0 (0.0-0.0); GIN pending [('ix_club_aliases_trgm', 1), ('ix_players_search_trgm', 430)]
- TA: size 377 (375-377) MB; non-empty tables with statistics 47.0 (47.0-47.0) of 47.0 (47.0-47.0); reltuples unknown 0.0 (0.0-0.0); relallvisible/relpages 83.6 (79.8-88.2) %; last_analyze 106 (106-106), last_autoanalyze 0.0 (0.0-0.0), last_vacuum 0.0 (0.0-0.0), last_autovacuum 0.0 (0.0-0.0); GIN pending [('ix_club_aliases_trgm', 1), ('ix_players_search_trgm', 430)]
- TC: size 377 (375-377) MB; non-empty tables with statistics 47.0 (47.0-47.0) of 47.0 (47.0-47.0); reltuples unknown 0.0 (0.0-0.0); relallvisible/relpages 100 (100-100) %; last_analyze 106 (106-106), last_autoanalyze 0.0 (0.0-0.0), last_vacuum 106 (106-106), last_autovacuum 0.0 (0.0-0.0); GIN pending []
- TD: size 377 (375-377) MB; non-empty tables with statistics 47.0 (47.0-47.0) of 47.0 (47.0-47.0); reltuples unknown 0.0 (0.0-0.0); relallvisible/relpages 91.0 (90.7-91.0) %; last_analyze 106 (106-106), last_autoanalyze 0.0 (0.0-0.0), last_vacuum 0.0 (0.0-0.0), last_autovacuum 0.0 (0.0-0.0); GIN pending [('ix_club_aliases_trgm', 1)]
- TE: size 366 (365-366) MB; non-empty tables with statistics 47.0 (47.0-47.0) of 47.0 (47.0-47.0); reltuples unknown 0.0 (0.0-0.0); relallvisible/relpages 94.3 (90.3-99.1) %; last_analyze 106 (106-106), last_autoanalyze 0.0 (0.0-0.0), last_vacuum 0.0 (0.0-0.0), last_autovacuum 1.0 (0.0-1.0); GIN pending [('ix_club_aliases_trgm', 1)]
- raw-after-wait: size 365 (364-365) MB; non-empty tables with statistics 34.0 (32.0-36.0) of 34.0 (32.0-36.0); reltuples unknown 72.0 (70.0-74.0); relallvisible/relpages 99.2 (98.8-99.3) %; last_analyze 0.0 (0.0-0.0), last_autoanalyze 0.0 (0.0-0.0), last_vacuum 0.0 (0.0-0.0), last_autovacuum 0.0 (0.0-0.0); GIN pending [('ix_club_aliases_trgm', 1), ('ix_players_search_trgm', 430)]

## Restore or rebuild + step + validation per block, seconds

```
1 {'TA': {'load': 870.5, 'step': 53.5, 'wait': 0, 'val': 56.8, 'total': 980.8}, 'TA0': {'load': 870.5, 'step': 0.0, 'wait': 0, 'val': 107.6, 'total': 978.1}, 'TC': {'load': 870.5, 'step': 2.4, 'wait': 0, 'val': 47.9, 'total': 920.8}, 'TD': {'load': 870.5, 'step': 3.9, 'wait': 47.2, 'val': 35.9, 'total': 957.5}}
2 {'TA': {'load': 771.3, 'step': 2.2, 'wait': 0, 'val': 162.6, 'total': 936.1}, 'TA0': {'load': 771.3, 'step': 0.0, 'wait': 0, 'val': 114.8, 'total': 886.1}, 'TC': {'load': 771.3, 'step': 2.5, 'wait': 0, 'val': 28.6, 'total': 802.4}, 'TD': {'load': 771.3, 'step': 9.4, 'wait': 32.1, 'val': 30.9, 'total': 843.7}}
3 {'TA': {'load': 940.8, 'step': 28.5, 'wait': 0, 'val': 127.6, 'total': 1096.9}, 'TA0': {'load': 940.8, 'step': 0.0, 'wait': 0, 'val': 143.2, 'total': 1084.0}, 'TC': {'load': 940.8, 'step': 41.3, 'wait': 0, 'val': 28.3, 'total': 1010.4}, 'TD': {'load': 940.8, 'step': 3.1, 'wait': 39.2, 'val': 40.9, 'total': 1024.1}}
4 {'TA': {'load': 607.3, 'step': 31.3, 'wait': 0, 'val': 134.2, 'total': 772.8}, 'TA0': {'load': 607.3, 'step': 0.0, 'wait': 0, 'val': 111.3, 'total': 718.6}, 'TC': {'load': 607.3, 'step': 2.5, 'wait': 0, 'val': 28.8, 'total': 638.6}, 'TD': {'load': 607.3, 'step': 2.2, 'wait': 45.2, 'val': 105.0, 'total': 759.8}}
5 {'TA': {'load': 761.0, 'step': 2.3, 'wait': 0, 'val': 77.3, 'total': 840.6}, 'TA0': {'load': 761.0, 'step': 0.0, 'wait': 0, 'val': 108.7, 'total': 869.6}, 'TC': {'load': 761.0, 'step': 4.0, 'wait': 0, 'val': 65.0, 'total': 829.9}, 'TD': {'load': 761.0, 'step': 8.9, 'wait': 36.2, 'val': 48.9, 'total': 854.9}}
TA0: total >= 10 % shorter than TA in 0 of 5; saving % [0.3, 5.3, 1.2, 7.0, -3.5] 
TC: total >= 10 % shorter than TA in 2 of 5; saving % [6.1, 14.3, 7.9, 17.4, 1.3] 
TD: total >= 10 % shorter than TA in 0 of 5; saving % [2.4, 9.9, 6.6, 1.7, -1.7] 
```
