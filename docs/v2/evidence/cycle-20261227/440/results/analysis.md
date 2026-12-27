### X1 rebuilds
1 {"load": 19.3, "arm": "N", "code": 0, "ms": 1380361, "refusals": 24, "passed": "AFLDB-FINAL-VALIDATION PASSED: 91 checks"}
1 {"load": 19.3, "arm": "N", "live": 47, "liveWithStats": 0, "manuallyAnalyzed": 0, "auto": 0}
1 {"load": 12.2, "arm": "E", "code": 0, "ms": 734749, "refusals": 0, "passed": "AFLDB-FINAL-VALIDATION PASSED: 91 checks"}
1 {"load": 12.2, "arm": "E", "live": 47, "liveWithStats": 18, "manuallyAnalyzed": 18, "auto": 0}
2 {"load": 11.2, "arm": "E", "code": 0, "ms": 736953, "refusals": 0, "passed": "AFLDB-FINAL-VALIDATION PASSED: 91 checks"}
2 {"load": 11.2, "arm": "E", "live": 47, "liveWithStats": 18, "manuallyAnalyzed": 18, "auto": 0}
2 {"load": 23, "arm": "N", "code": 0, "ms": 767157, "refusals": 24, "passed": "AFLDB-FINAL-VALIDATION PASSED: 91 checks"}
2 {"load": 23, "arm": "N", "live": 47, "liveWithStats": 0, "manuallyAnalyzed": 0, "auto": 0}

### X1 workload, 49 items, 2 blocks: warm total ms N [4239, 4640], E [3922, 3790]

| Item | N ms | E ms | blocks with N/E >= 2 | <= 0.5 | plan differs | pages N | pages E | material |
|---|---|---|---|---|---|---|---|---|
| `admin.matches` | 91 | 67 | 0 | 0 | 2 | 1083 | 1002 |  |
| `admin.unresolved_links` | 211 | 212 | 0 | 0 | 2 | 1656 | 1655 |  |
| `advanced_search` | 8 | 7 | 0 | 0 | 2 | 2280 | 2206 |  |
| `awards.hall_of_fame` | 10 | 9 | 0 | 0 | 2 | 1005 | 988 |  |
| `awards.list` | 8 | 8 | 0 | 0 | 2 | 459 | 459 |  |
| `awards.player` | 6 | 6 | 0 | 0 | 2 | 116 | 58 |  |
| `brownlow.season` | 6 | 6 | 0 | 0 | 2 | 811 | 864 |  |
| `brownlow.winners` | 27 | 8 | 2 | 0 | 2 | 1891 | 906 |  |
| `club.seasons` | 6 | 4 | 0 | 0 | 2 | 28 | 28 |  |
| `compare.averages` | 114 | 100 | 0 | 0 | 2 | 26259 | 5018 |  |
| `compare.leaders` | 49 | 42 | 0 | 0 | 2 | 83488 | 19288 |  |
| `draft.player` | 3 | 2 | 0 | 0 | 2 | 4 | 4 |  |
| `grid.club_x_games` | 27 | 99 | 0 | 2 | 2 | 9988 | 18450 |  |
| `grid.stat_x_finals` | 222 | 184 | 0 | 0 | 2 | 47708 | 13236 |  |
| `grid.teammate_x_premier` | 16 | 54 | 0 | 2 | 2 | 3308 | 9711 |  |
| `match.batch24` | 1784 | 1014 | 0 | 0 | 2 | 50927 | 51219 |  |
| `match.one` | 56 | 64 | 0 | 0 | 2 | 2261 | 2262 |  |
| `nl.career` | 15 | 13 | 0 | 0 | 2 | 323 | 427 |  |
| `nl.context` | 10 | 12 | 0 | 0 | 2 | 1562 | 1057 |  |
| `nl.game` | 737 | 1061 | 0 | 0 | 2 | 10654 | 10694 |  |
| `player.clubs` | 2 | 2 | 0 | 0 | 2 | 8 | 8 |  |
| `player.matches` | 61 | 16 | 2 | 0 | 2 | 55345 | 1776 |  |
| `player.seasons` | 3 | 3 | 0 | 0 | 2 | 9 | 9 |  |
| `records.career` | 32 | 23 | 0 | 0 | 2 | 1607 | 1891 |  |
| `records.match` | 5 | 6 | 0 | 0 | 2 | 1039 | 730 |  |
| `search.autocomplete` | 88 | 68 | 0 | 0 | 2 | 1314 | 1344 |  |
| `search.player.full` | 93 | 83 | 0 | 0 | 2 | 1299 | 1339 |  |
| `search.player.short` | 76 | 69 | 0 | 0 | 2 | 7154 | 7216 |  |
| `search.player.surname` | 73 | 68 | 0 | 0 | 2 | 2291 | 2351 |  |
| `season.top_stats` | 10 | 8 | 0 | 0 | 2 | 1339 | 1373 |  |

Items not listed: same plan in every block and no factor of 2.

### X0 callers
N draftguru ms 33140 refusals 3 output mentions it: False | analyzed 0 of 3 | changed rows not analyzed {'draft_persons': 5057, 'draft_picks': 6810, 'external_identities': 5057}
N awards ms 55877 refusals 6 output mentions it: False | analyzed 0 of 6 | changed rows not analyzed {'award_nominations': 766, 'award_winners': 3666, 'awards': 48, 'captaincies': 1781, 'hall_of_fame': 343, 'honour_team_members': 113}
N brownlow ms 3830 refusals 1 output mentions it: False | analyzed 0 of 1 | changed rows not analyzed {'brownlow_season_votes': 16120}
N derived ms 37634 refusals 7 output mentions it: False | analyzed 0 of 7 | changed rows not analyzed {'club_seasons': 1640, 'player_career_stats': 13363, 'player_club_season_stats': 59094, 'player_clubs': 16842, 'player_season_stats': 58845, 'players': 13363, 'seasons': 260}
E draftguru ms 35009 refusals 0 output mentions it: False | analyzed 3 of 3 | changed rows not analyzed {}
E awards ms 57062 refusals 0 output mentions it: False | analyzed 6 of 6 | changed rows not analyzed {}
E brownlow ms 3820 refusals 0 output mentions it: False | analyzed 1 of 1 | changed rows not analyzed {}
E derived ms 61132 refusals 0 output mentions it: False | analyzed 7 of 7 | changed rows not analyzed {}

### X2 workload, 49 items, 5 blocks: warm total ms N [2558, 3169, 3140, 3142, 3203], O [3086, 2606, 3092, 3149, 3288]

| Item | N ms | O ms | blocks with N/O >= 2 | <= 0.5 | plan differs | pages N | pages O | material |
|---|---|---|---|---|---|---|---|---|
| `admin.unresolved_links` | 176 | 168 | 0 | 0 | 5 | 14537 | 2350 |  |
| `awards.club` | 4 | 5 | 0 | 0 | 5 | 244 | 244 |  |
| `awards.hall_of_fame` | 11 | 9 | 0 | 0 | 5 | 1052 | 740 |  |
| `awards.player` | 6 | 6 | 0 | 0 | 5 | 79 | 83 |  |
| `brownlow.season` | 9 | 6 | 0 | 0 | 5 | 1048 | 658 |  |
| `brownlow.winners` | 9 | 8 | 0 | 0 | 5 | 792 | 1012 |  |
| `compare.averages` | 100 | 99 | 0 | 0 | 5 | 3560 | 3557 |  |
| `draft.years` | 8 | 4 | 3 | 0 | 5 | 7877 | 594 |  |
| `grid.club_x_games` | 88 | 87 | 0 | 0 | 5 | 18993 | 17859 |  |
| `grid.stat_x_finals` | 177 | 171 | 0 | 0 | 5 | 37388 | 13236 |  |
| `grid.teammate_x_premier` | 58 | 52 | 0 | 0 | 5 | 21661 | 9596 |  |

Items not listed: same plan in every block and no factor of 2.

X2 1 {'caller': 'draftguru', 'ms': 43175}
X2 1 {'caller': 'awards', 'ms': 67748}
X2 1 {'caller': 'brownlow', 'ms': 4723}
X2 1 {'caller': 'derived', 'ms': 39952}
X2 1 {'arm': 'O', 'ms': 871}
X2 1 {'arm': 'N', 'settled': True, 'sec': 17.1, 'analyze_due': 0, 'workers': 0}
X2 2 {'caller': 'draftguru', 'ms': 39498}
X2 2 {'caller': 'awards', 'ms': 63588}
X2 2 {'caller': 'brownlow', 'ms': 3691}
X2 2 {'caller': 'derived', 'ms': 34558}
X2 2 {'arm': 'O', 'ms': 834}
X2 2 {'arm': 'N', 'settled': True, 'sec': 17.1, 'analyze_due': 0, 'workers': 0}
X2 3 {'caller': 'draftguru', 'ms': 40310}
X2 3 {'caller': 'awards', 'ms': 66478}
X2 3 {'caller': 'brownlow', 'ms': 4690}
X2 3 {'caller': 'derived', 'ms': 42751}
X2 3 {'arm': 'O', 'ms': 1210}
X2 3 {'arm': 'N', 'settled': True, 'sec': 17.1, 'analyze_due': 0, 'workers': 0}
X2 4 {'caller': 'draftguru', 'ms': 41608}
X2 4 {'caller': 'awards', 'ms': 68456}
X2 4 {'caller': 'brownlow', 'ms': 4590}
X2 4 {'caller': 'derived', 'ms': 47001}
X2 4 {'arm': 'O', 'ms': 1138}
X2 4 {'arm': 'N', 'settled': True, 'sec': 16.1, 'analyze_due': 0, 'workers': 0}
X2 5 {'caller': 'draftguru', 'ms': 39347}
X2 5 {'caller': 'awards', 'ms': 68742}
X2 5 {'caller': 'brownlow', 'ms': 4982}
X2 5 {'caller': 'derived', 'ms': 45451}
X2 5 {'arm': 'O', 'ms': 1131}
X2 5 {'arm': 'N', 'settled': True, 'sec': 16.1, 'analyze_due': 0, 'workers': 0}
X4 1 {'role': 'import', 'seasons': '2025', 'refreshMs': 37, 'planMs': 148350, 'nullRows': 9522, 'repairable': 9522, 'digest': '439e3d21921d', 'notices': ['01000 permission denied to analyze "brownlow_round_votes", skipping it']}
X4 1 {'role': 'owner', 'seasons': '2025', 'refreshMs': 171, 'planMs': 553, 'nullRows': 9522, 'repairable': 9522, 'digest': '439e3d21921d', 'notices': []}
X4 1 {'role': 'import', 'seasons': 'all', 'refreshMs': 40, 'planMs': 300010, 'error': '57014', 'notices': ['01000 permission denied to analyze "brownlow_round_votes", skipping it']}
X4 1 {'role': 'owner', 'seasons': 'all', 'refreshMs': 291, 'planMs': 4737, 'nullRows': 320861, 'repairable': 320861, 'digest': 'e9bf5dfe8dd9', 'notices': []}
X4 2 {'role': 'owner', 'seasons': '2025', 'refreshMs': 191, 'planMs': 619, 'nullRows': 9522, 'repairable': 9522, 'digest': '439e3d21921d', 'notices': []}
X4 2 {'role': 'import', 'seasons': '2025', 'refreshMs': 42, 'planMs': 167447, 'nullRows': 9522, 'repairable': 9522, 'digest': '439e3d21921d', 'notices': ['01000 permission denied to analyze "brownlow_round_votes", skipping it']}
X4 2 {'role': 'owner', 'seasons': 'all', 'refreshMs': 189, 'planMs': 5429, 'nullRows': 320861, 'repairable': 320861, 'digest': 'e9bf5dfe8dd9', 'notices': []}
X4 2 {'role': 'import', 'seasons': 'all', 'refreshMs': 36, 'planMs': 300010, 'error': '57014', 'notices': ['01000 permission denied to analyze "brownlow_round_votes", skipping it']}
X4 3 {'role': 'import', 'seasons': '2025', 'refreshMs': 37, 'planMs': 155906, 'nullRows': 9522, 'repairable': 9522, 'digest': '439e3d21921d', 'notices': ['01000 permission denied to analyze "brownlow_round_votes", skipping it']}
X4 3 {'role': 'owner', 'seasons': '2025', 'refreshMs': 197, 'planMs': 602, 'nullRows': 9522, 'repairable': 9522, 'digest': '439e3d21921d', 'notices': []}
X4 3 {'role': 'import', 'seasons': 'all', 'refreshMs': 526, 'planMs': 300010, 'error': '57014', 'notices': ['01000 permission denied to analyze "brownlow_round_votes", skipping it']}
X4 3 {'role': 'owner', 'seasons': 'all', 'refreshMs': 194, 'planMs': 4610, 'nullRows': 320861, 'repairable': 320861, 'digest': 'e9bf5dfe8dd9', 'notices': []}
