# S4v findings index (ISSUE-388 P6)

Mechanical index of every S4v finding row, copied from the files listed; grades are the authors'; orchestrator rulings are recorded in the issue plan 7k, not here.

Source directory: `issues/open/AFLDB-ISSUE-388-evidence/p6/results/`. All 40 inputs were read and all were present (34 `s4v-v01`..`v34`, `s4v-fr-360`, `s4v-fr-390`, `s4v-sd-360`, `s4v-ca-360`, `s4v-e5-classic-compare`, `s4v-gap01-first-paint`). Inputs missing: none.

## Table 1: finding rows (175)

| ID | Grade (author) | Design | Band | Route/instance | Element | One-line defect (copied, shortened to <= 20 words) | classic-equal | Source file |
|---|---|---|---|---|---|---|---|---|
| F-S4v-fr-360-01 | MED | FR | 360 | AFLW routes, rest and nav-open frames | FR header menu panel | At 360 the nav list is expanded at rest on AFLW routes, pushing content about 560 px down | not Classic (different shell) | s4v-fr-360.md |
| F-S4v-fr-360-02 | INFO | FR | 360 | aflw-match-2017-gf, aflw-player-long-career | meaning check (E5) | No meaning difference found against Classic 390 | n/a | s4v-fr-360.md |
| F-S4v-fr-360-03 | INFO | FR | 360 | all mid and max element frames | E9 row identity | First cell stays visible at mid and max; edge contrast not measured | n/a | s4v-fr-360.md |
| F-S4v-fr-360-04 | INFO | FR | 360 | aflw-clubs-*, aflw-ms-* filter forms | filters | No clipped label, input, button or placeholder; no page-level horizontal scroll | n/a | s4v-fr-360.md |
| F-S4v-fr-390-01 | LOW | FR | 390 | aflw-players players-max/mid | PREM column | Zero premierships shown as em dash, reads as not recorded | yes | s4v-fr-390.md |
| F-S4v-fr-390-02 | LOW | FR | 390 | aflw-home hero search | search placeholder | Placeholder smaller and lower contrast than header placeholder (estimate, not measured) | unchecked | s4v-fr-390.md |
| F-S4v-fr-390-03 | INFO | FR | 390 | players, match-log, scoring-progression, results mid frames | mid-scroll frames | Fragments of scrolled-away column visible; expected horizontal scroll | yes | s4v-fr-390.md |
| F-S4v-fr-390-04 | INFO | FR | 390 | aflw-club-404, aflw-match-404, aflw-player-404 dark | 404 frames | Dark frames render light and AFLW nav absent (ISSUE-401) | yes | s4v-fr-390.md |
| F-S4v-sd-360-01 | LOW | SD | 360 | aflw-match-post-2021 dark and light | team-sheet heading | Heading and count chip wrap to two lines in narrow right column | unknown | s4v-sd-360.md |
| F-S4v-sd-360-02 | LOW | SD | 360 | aflw-home main search | search field | Field wider than content column; placeholder 12 px per declared rung | unknown | s4v-sd-360.md |
| F-S4v-sd-360-03 | INFO | SD | 360 | full-page 360x780 rest frames | fixed bottom tab bar | Tab bar painted mid-page in full-page capture; capture artefact | n/a | s4v-sd-360.md |
| F-S4v-sd-360-04 | INFO | SD | 360 | aflw-home 360x780 | browse card | AFL men's record card reproduced from Classic markup as navigation | yes | s4v-sd-360.md |
| F-S4v-sd-360-05 | INFO | SD | 360 | aflw-*-404 dark, club/match/player 404 dark | not-found boundary | Dark-scheme 404 frames render light (ISSUE-401) | yes | s4v-sd-360.md |
| F-S4v-sd-360-06 | INFO | SD | 360 | club, match, player pages | season-by-season and team-sheet tables | Last column cut by scroll region edge at rest, as expected | n/a | s4v-sd-360.md |
| F-S4v-ca-360-01 | LOW | CA | 360 | aflw-club-haw, aflw-club-mel(-empty), aflw-player-* rest | stat-tile grid | Odd fifth tile shares a row with an empty filled block | no (design only) | s4v-ca-360.md |
| F-S4v-ca-360-02 | INFO | CA | 360 | every AFLW rest and nav-open-tools frame | Tools drawer state | Rest frames captured with drawer open; closed first screen never captured | n/a | s4v-ca-360.md |
| F-S4v-ca-360-03 | LOW | CA | 360 | aflw-ms-*, aflw-season-* results-max | results table pinned cell | Pinned cell is the date; teams scroll away at max | unknown (Classic first column same) | s4v-ca-360.md |
| F-S4v-ca-360-04 | LOW | CA | 360 | aflw-match-* scoring-progression mid and max | pinned cell | Pinned cell is a repeated quarter label; scorer identity scrolls away | unknown | s4v-ca-360.md |
| F-S4v-ca-360-05 | INFO | CA | 360 | players, results, ladder, leaders, venues mid and max | pinned edge | Thin 1 px rule in light and dark; painted contrast not measured | n/a | s4v-ca-360.md |
| F-S4v-fr-360-v01-1 | LOW | FR | 360 | aflw-season-* results-mid and max | pinned first cell | Pinned identity is match date only; rows identified by date alone | unknown | s4v-v01.md |
| F-S4v-fr-360-v01-2 | INFO | FR | 360 | aflw-* nav-open-menu and FR rest frames | FR menu open | Known navSwap capture artefact (F-S4v-fr-360-01) | n/a | s4v-v01.md |
| F-S4v-fr-360-v01-3 | INFO | FR | 360 | aflw-season-404 dark, aflw-unmatched-segment dark | 404 body | Renders light in dark frames (ISSUE-401) | yes | s4v-v01.md |
| F-S4v-fr-390-v02-1 | INFO | FR | 390 | fr390b nav-open-menu frames | FR menu | Drawer open in rest shot; known F-S4v-fr-360-01 | n/a | s4v-v02.md |
| F-S4v-fr-390-v02-2 | INFO | FR | 390 (row also cites SD 360) | aflw-season-404 dark, aflw-unmatched-segment dark | 404 body | Dark 404 frames render light (ISSUE-401) | yes | s4v-v02.md |
| F-S4v-fr-390-v02-3 | INFO | FR | 390 | aflw-players-error light and dark | players error state | Validation line above full 960-row list; identity column kept | unknown | s4v-v02.md |
| F-S4v-fr-390-v02-4 | INFO | FR | 390 | leaders, results, ladder scroll frames | scroll-state tables | Adjacent column fragments and clipped headers in scrolled states | n/a | s4v-v02.md |
| F-S4v-sd-360-v02-1 | INFO | SD | 360 | sd-360-rest-19 and -20 frames | SD bottom tab bar | Tab bar mid-page in full-page capture; known F-S4v-sd-360-03 | n/a | s4v-v02.md |
| F-S4v-sd-360-v02-2 | INFO | SD | 360 | sd-360-rest-18 season-2017 light [2/2] | contact-sheet tile | Blank trailing strip; footer complete, whitespace only | n/a | s4v-v02.md |
| F-S4v-sd-360-v03-1 | MED | SD | 360 | aflw-match-2017-gf, negative-post-2021, negative-scorers, post-2021 team-sheet mid/max | team-sheet pinned column | Only # pinned; PLAYER scrolls away, leaving numbers without names | unknown | s4v-v03.md |
| F-S4v-sd-360-v03-2 | LOW | SD | 360 | match-log, results, scoring-progression, season results mid/max | pinned first cell | Pinned date or quarter not unique; same-date rows indistinguishable | unknown | s4v-v03.md |
| F-S4v-sd-360-v04-1 | MED | SD | 360 | aflw-venues 360 dark and light, venues-mid/max | SEASONS column | Season-range text overflows left under pinned VENUE; unreadable at any scroll | no (Classic shows full text) | s4v-v04.md |
| F-S4v-sd-390-v04-1 | LOW | SD | 390 | aflw-match-2017-gf team-sheet mid/max (and other matches) | pinned # cell | Only jersey number pinned; no player name visible at mid or max | unknown | s4v-v04.md |
| F-S4v-sd-390-v04-2 | INFO | SD | 390 | aflw-home 390 dark | hero search placeholder | Placeholder about 12 px, smaller than header placeholder; fully visible | unknown | s4v-v04.md |
| F-S4v-sd-360-v04-2 | INFO | SD | 360 | aflw-seasons 360 seasons-mid | PREMIER cell, 2026 | Reads "No premiership awarded" for in-progress season; Classic same | yes | s4v-v04.md |
| F-S4v-sd-390-s014s033-v05-1 | INFO | SD | 390 | aflw-season-2025-empty/-filtered/-2026 ladder; aflw-player-* full-page | fixed bottom tab bar | Tab bar paints over table rows in captures; same artefact as F-S4v-sd-360-03 | n/a | s4v-v05.md |
| F-S4v-sd-390-s014s033-v05-2 | INFO | SD | 390 | aflw-players light, dark, filtered, error | CLUBS column | Club list cut at table scroll edge; reachable by scrolling | unknown | s4v-v05.md |
| F-S4v-sd-390-s014s033-v05-3 | LOW | SD | 390 | aflw-players players-max (light, dark, filtered) | PREM column | Zero premierships shown as dash; same as F-S4v-fr-390-01 | yes | s4v-v05.md |
| F-S4v-sd-390-s014s033-v05-4 | INFO | SD | 390 | aflw-player-404, aflw-season-404 dark | not-found boundary | Dark-stored frames render light (ISSUE-401) | yes | s4v-v05.md |
| F-S4v-ca-390-v06-1 | INFO | CA | 390 | aflw-clubs clubs-max, filtered, error | PREM column | Club with 0 premierships prints an em dash, not 0 | yes | s4v-v06.md |
| F-S4v-ca-390-v06-2 | INFO | CA | 390 | aflw-home, all variants | browse card | AFL men's record card; Classic navigation, allowed by brief | yes | s4v-v06.md |
| F-S4v-ca-390-v06-3 | LOW | CA | 390 | aflw-club-haw, aflw-club-mel* nav-open-tools | Tools drawer | Capture-order artefact (F-S4v-fr-360-01); not re-raised | n/a | s4v-v06.md |
| F-S4v-ca-390-v06-4 | LOW | CA | 390 | aflw-match-2017-gf, negative-post-2021 scoring-progression | pinned cell | Pinned cell is quarter label repeated per row | unknown | s4v-v06.md |
| F-S4v-ca-390-v06-5 | LOW | CA | 390 | aflw-club-* first stat tile, PREMIERSHIPS | stat tile | Odd single wide tile; known F-S4v-ca-360-01 | unknown | s4v-v06.md |
| F-S4v-sd-390-v06-1 | INFO | SD | 390 | sd-390 s034, s035 ladder/leaders/results; design-check-404; aflw-unmatched-segment | fixed bottom tab bar | Bar painted mid-page; F-S4v-sd-360-03 artefact | n/a | s4v-v06.md |
| F-S4v-sd-390-v06-2 | INFO | SD | 390 | aflw-unmatched-segment dark; aflw-season-404 | 404 page | Dark not-found frames render light (ISSUE-401) | yes | s4v-v06.md |
| F-S4v-ca-390-v07-1 | LOW | CA | 390 | aflw-match-negative-post-2021 scoring-progression mid/max | pinned first cell | Quarter label repeats; row identity scrolls; Team column half hidden | unknown | s4v-v07.md |
| F-S4v-ca-390-v07-2 | LOW | CA | 390 | aflw-ms-* results-mid | pinned date | At mid only date and score fragment legible; home team scrolled out | unknown | s4v-v07.md |
| F-S4v-ca-390-v07-3 | LOW | CA | 390 | aflw-ms-error dark and light | validation message | Message small and dim on dark panel; readable but weak | unknown | s4v-v07.md |
| F-S4v-ca-390-v07-4 | INFO | CA | 390 | aflw-player-* hero | Premierships stat tile | Odd stat tile; known F-S4v-ca-360-01 | unknown | s4v-v07.md |
| F-S4v-ca-390-v07-5 | INFO | CA | 390 | all nav-open-tools frames | Tools drawer | Capture artefact F-S4v-fr-360-01 | n/a | s4v-v07.md |
| F-S4v-ca-390-v07-6 | INFO | CA | 390 | aflw-player-404 dark and dark not-found | 404 page | Stored dark theme not applied on route 404 (ISSUE-401) | yes | s4v-v07.md |
| F-S4v-ca-390-v08-1 | INFO | CA | 390 | all nav-open-tools frames | Tools drawer | navSwap artefact; drawer open before rest shot | n/a | s4v-v08.md |
| F-S4v-ca-390-v08-2 | INFO | CA | 390 | aflw-season-404 dark and dark not-found | 404 page | Dark-stored theme renders light (ISSUE-401) | yes | s4v-v08.md |
| F-S4v-ca-390-v08-3 | LOW | CA | 390 | leaders-max and leaders-mid (players) | pinned PLAYERS column | Pinned player column about half the table; club slivers at mid | unknown | s4v-v08.md |
| F-S4v-ca-390-v08-4 | LOW | CA | 390 | results-max and results-mid tiles | pinned cell | Pinned cell is match date; opponents not visible at max | unknown | s4v-v08.md |
| F-S4v-ca-390-v08-5 | INFO | CA | 390 | players tiles | not-recorded display | Not-recorded premierships and marks shown as dash; 0 stays 0 | yes | s4v-v08.md |
| F-S4v-ca-390-v09-1 | LOW | CA | 390 | aflw-seasons light and dark, seasons-mid | Premier cell, 2026 | In-progress 2026 reads "No premiership awarded"; logic shared with Classic | yes | s4v-v09.md |
| F-S4v-ca-390-v09-2 | LOW | CA | 390 | aflw-venues light venues-max | Seasons column | At max, left part of range text sits under pinned Venue | yes | s4v-v09.md |
| F-S4v-ca-390-v09-3 | INFO | CA | 390 | CA nav-open-tools frames | Tools drawer | navSwap artefact; covered by F-S4v-fr-360-01 | n/a | s4v-v09.md |
| F-S4v-fr-76x-v09-1 | INFO | FR | 760 | FR nav-open frames at 760 | FR menu | navSwap artefact; covered by F-S4v-fr-360-01 | n/a | s4v-v09.md |
| F-S4v-fr-76x-v09-2 | INFO | FR | 760 | aflw-clubs 760/761 max, mid, error, filtered | PREM column | Zero premierships shown as em dash (known F-S4v-fr-390-01) | yes | s4v-v09.md |
| F-S4v-fr-76x-v09-3 | INFO | FR | 760 | aflw-home 760/761 | browse card | Classic navigation card; permitted | yes | s4v-v09.md |
| F-S4v-fr-76x-v10-1 | INFO | FR | 760 | aflw-match-post-2021, aflw-ms-*, player-encoded-slug rest | FR menu | Menu open at top of rest frames; F-S4v-fr-360-01 artefact | n/a | s4v-v10.md |
| F-S4v-fr-76x-v10-2 | INFO | FR | 760 | __light__nav-open-menu frames | page theme | Light-labelled frames render dark; known INFO | n/a | s4v-v10.md |
| F-S4v-fr-76x-v10-3 | INFO | FR | 760/761 | aflw-ms-error dark and light | validation message | Small muted error text in low-emphasis box; readable, not clipped | unknown | s4v-v10.md |
| F-S4v-fr-76x-v10-4 | INFO | FR | 761 | aflw-match-negative-scorers light, strip 5/5 | page tail | Blank cream band below footer (minimum-height padding) | unknown | s4v-v10.md |
| F-S4v-fr-76x-v10-5 | INFO | FR | 760 | aflw-player-encoded-slug season-by-season mid/max | Club column | Club names partly hidden under pinned Season while scrolled | unknown | s4v-v10.md |
| F-S4v-fr-76x-v11-1 | INFO | FR | 760 | aflw-player-* and aflw-players-* 760 base frames | FR menu panel | Menu open in strip 1; navSwap artefact; known F-S4v-fr-360-01 | n/a | s4v-v11.md |
| F-S4v-fr-76x-v11-2 | INFO | FR | 760/761 | aflw-players* mid/max; player season-by-season, match-log | pinned edge | 1 px hairline in dark; weak but readable | unknown | s4v-v11.md |
| F-S4v-fr-76x-v11-3 | INFO | FR | 760 | aflw-players 760 dark, players-max | PREM cell | Premierships em dash where count is 0 (Jaimee Lambert row) | yes | s4v-v11.md |
| F-S4v-fr-76x-v12-1 | LOW | FR | 760/761 | aflw-seasons-error dark and light, seasons-mid/max | pinned Season cell | Row hairlines missing or doubled in pinned first cell | unknown | s4v-v12.md |
| F-S4v-fr-76x-v12-2 | INFO | FR | 760/761 | aflw-players 760 light, 761 dark, players-max | PREM cell | Zero premierships as em dash; known F-S4v-fr-390-01 | yes | s4v-v12.md |
| F-S4v-fr-76x-v12-3 | INFO | FR | 760 | __light__nav-open-menu frames | menu | Light-labelled frames render dark; menu open; F-S4v-fr-360-01 | n/a | s4v-v12.md |
| F-S4v-fr-76x-v12-4 | INFO | FR | 760 | aflw-seasons-error dark, seasons-max, Matches column | Matches column | "75 / 77" and "2 / 108" shown without a legend | unknown | s4v-v12.md |
| F-S4v-sd-76x-v13-1 | LOW | SD | 760 | aflw-match-2017-gf, post-2021, negative-scorers team-sheet mid/max | team-sheet pinned cell | Pinned # only; PLAYER scrolls under it; name clipped at max | unknown | s4v-v13.md |
| F-S4v-sd-76x-v13-2 | INFO | SD | 760 | aflw-clubs-error 760 dark; all SD aflw-clubs | PREM column | Zero premierships shown as en dash; Classic also dash | yes | s4v-v13.md |
| F-S4v-fr-76x-v13-1 | INFO | FR | 760/761 | aflw-venues-empty, aflw-seasons, aflw-venues, privacy 760 rest | nav menu | Menu appears open in rest frames; capture artefact F-S4v-fr-360-01 | n/a | s4v-v13.md |
| F-S4v-sd-76x-v13-2b | INFO | SD | 760 | aflw-club, aflw-clubs, aflw-home, aflw-match 760 rest | fixed bottom tab bar | Painted mid-page in full-page strips; F-S4v-sd-360-03 artefact | n/a | s4v-v13.md |
| F-S4v-sd-76x-v13-3 | INFO | SD | 760/761 | aflw-home 760/761 | browse card | AFL men's record card; Classic navigation | yes | s4v-v13.md |
| F-S4v-sd-76x-v14-1 | LOW | SD | 760 | aflw-match-post-2021 team-sheet brl and kan mid/max | team-sheet pinned cell | Only # pinned; PLAYER name first letters clipped at mid, cut at max | unknown | s4v-v14.md |
| F-S4v-sd-76x-v14-2 | LOW | SD | 760/761 | aflw-ms-default 761 results-max; aflw-ms-results 760 results-max | results pinned date | Only DATE pinned; SEASON, ROUND and HOME scrolled out at max | unknown | s4v-v14.md |
| F-S4v-sd-76x-v14-3 | INFO | SD | 760 | aflw-ms-*, aflw-player-* full-page 760 | fixed bottom tab bar | Tab bar covers content in captures; F-S4v-sd-360-03 artefact | n/a | s4v-v14.md |
| F-S4v-sd-76x-v14-4 | INFO | SD | 761 | nav-open-rail frames | SD rail | Rail open at capture; navSwap artefact F-S4v-fr-360-01 | n/a | s4v-v14.md |
| F-S4v-sd-76x-v14-5 | INFO | SD | 760/761 | aflw-match-post-2021 scoring-progression disclosure | disclosure | Collapsed in all frames; scorer column absence not confirmed from frames | unknown | s4v-v14.md |
| F-S4v-sd-76x-v15-INFO-1 | INFO | SD | 760/761 | aflw-*__760x1112 full-page; filtered and empty 760 | fixed bottom tab bar | Painted mid-page in full-page captures; capture artefact | n/a | s4v-v15.md |
| F-S4v-sd-76x-v15-INFO-2 | INFO | SD | 760/761 | __light__nav-open-rail frames | SD rail | Rail open at capture; light-labelled frames render dark | n/a | s4v-v15.md |
| F-S4v-sd-76x-v16-1 | INFO | SD | 761 | nav-open-rail light frames | rail drawer | Open rail in rest frames; navSwap artefact | n/a | s4v-v16.md |
| F-S4v-sd-76x-v16-2 | INFO | SD | 760 | 14 SD 760 full-page frames | fixed bottom tab bar | Tab bar painted mid-page; same as F-S4v-sd-360-03 | n/a | s4v-v16.md |
| F-S4v-ca-76x-v16-1 | LOW | CA | 760/761 | aflw-clubs, clubs-filtered, clubs-error max and mid | PREM column | Zero premierships em dash; nonzero counts shown as numbers | yes | s4v-v16.md |
| F-S4v-ca-76x-v16-2 | LOW | CA | 760/761 | aflw-club-haw, aflw-club-mel, club-mel-empty | Premierships stat tile | Odd wide filled tile beside the single stat; known F-S4v-ca-360-01 | unknown | s4v-v16.md |
| F-S4v-ca-76x-v16-3 | INFO | CA | 760/761 | aflw-home | browse card | AFL card is Classic navigation | yes | s4v-v16.md |
| F-S4v-ca-76x-v16-4 | INFO | CA | 760/761 | nav-open-tools rest frames | Tools drawer | Drawer open at rest; light label renders dark | n/a | s4v-v16.md |
| F-S4v-ca-76x-v17-1 | LOW | CA | 760/761 | aflw-ms-default, ms-error, ms-grand-finals results-max | pinned Date | At max only date pinned; home club scrolled out of view | unknown | s4v-v17.md |
| F-S4v-ca-76x-v17-2 | INFO | CA | 760/761 | aflw-ms-error dark, light, 761 | validation banner | Message readable; inputs stay empty; Classic 834 identical | yes | s4v-v17.md |
| F-S4v-ca-76x-v17-3 | INFO | CA | 760/761 | aflw-match-2017-gf dark; post-2021 light first strips | nav drawer | Drawer open on rest and light frames; navSwap artefact | n/a | s4v-v17.md |
| F-S4v-ca-76x-v17-4 | INFO | CA | 760/761 | team-sheet and scoring-progression scroll tiles | pinned edge | Visible rule in light and dark; identity visible at mid and max | n/a | s4v-v17.md |
| F-S4v-ca-76x-v18-1 | LOW | CA | 760/761 | aflw-player-* light and dark | stat tiles | PREMIERSHIPS tile alone on second row beside empty block; cite F-S4v-ca-360-01 | unknown | s4v-v18.md |
| F-S4v-ca-76x-v18-2 | LOW | CA | 760 | aflw-players-error 760 dark | validation message | Muted text on dark panel; readable but weak contrast | unknown | s4v-v18.md |
| F-S4v-ca-76x-v18-3 | INFO | CA | 760 | aflw-players-error 760 dark, players-max | Club column | Club text fragment beside pinned edge; ordinary scroll behaviour | yes | s4v-v18.md |
| F-S4v-ca-76x-v18-4 | INFO | CA | 760/761 | nav-open-tools frames | Tools drawer | navSwap artefact F-S4v-fr-360-01 | n/a | s4v-v18.md |
| F-S4v-ca-76x-v19-1 | LOW | CA | 760/761 | aflw-season-2026 leaders-max; aflw-players 761 max and mid | pinned first-column edge | First characters of next column clipped under pinned edge | unknown | s4v-v19.md |
| F-S4v-ca-76x-v19-2 | INFO | CA | 760/761 | nav-open-tools frames | Tools drawer | Drawer open; light label renders dark | n/a | s4v-v19.md |
| F-S4v-ca-76x-v19-3 | INFO | CA | 761 | aflw-players 761 | Clubs column | Club column wraps 3-4 lines and scrolls; 760 fits without scroll | unknown | s4v-v19.md |
| F-S4v-ca-76x-v20-1 | INFO | CA | 760/761 | aflw-season-2026, season-7, seasons, venues nav-open-tools | Tools drawer | Drawer open at rest; known navSwap artefact | n/a | s4v-v20.md |
| F-S4v-ca-76x-v20-2 | INFO | CA | 760/761 | aflw-seasons-error light 760, dark 761 | seasons list error state | Validation message shown; 11 seasons still listed; designed behaviour | unknown | s4v-v20.md |
| F-S4v-fr-wide-v20-1 | INFO | FR | 834/1440 | aflw-club-404 dark and not-found | 404 page | Dark frames render light (ISSUE-401) | yes | s4v-v20.md |
| F-S4v-fr-wide-v20-2 | INFO | FR | 834 | aflw-club-haw 834 players-max light and dark | pinned edge | Thin 1 px rule with page background; low emphasis | unknown | s4v-v20.md |
| F-S4v-fr-wide-v21-1 | INFO | FR | 834/1440 | aflw-match-404, aflw-player-404 dark and not-found | 404 page | Dark frames render light (ISSUE-401) | yes | s4v-v21.md |
| F-S4v-fr-wide-v21-2 | INFO | FR | 834/1440 | aflw-home 1440 and 834, all themes | browse card | AFL men's record card; Classic navigation | yes | s4v-v21.md |
| F-S4v-fr-wide-v21-3 | LOW | FR | 834/1440 | aflw-clubs-error, aflw-clubs, aflw-clubs-filtered | PREM column | Zero premierships as em dash; known F-S4v-fr-390-01 | yes | s4v-v21.md |
| F-S4v-fr-wide-v21-4 | INFO | FR | 834/1440 | aflw-clubs-error and aflw-ms-error 834/1440 | validation notice | Notice above still-populated table; readable in dark | unknown | s4v-v21.md |
| F-S4v-fr-wide-v21-5 | INFO | FR | 834 | aflw-clubs-*, aflw-club-mel, aflw-ms-* mid/max | pinned edge | 1 px hairline; scrolled header sliver peeks beside it | unknown | s4v-v21.md |
| F-S4v-fr-wide-v22-1 | INFO | FR | 834/1440 | aflw-season-404 dark and not-found | 404 page | Dark frames render light (ISSUE-401) | yes | s4v-v22.md |
| F-S4v-fr-wide-v22-2 | INFO | FR | 834/1440 | aflw-players 834/1440, players-filtered | PREM column | Zero premierships as em dash; same as F-S4v-fr-390-01 | yes | s4v-v22.md |
| F-S4v-fr-wide-v22-3 | INFO | FR | 834/1440 | aflw-players-error, both schemes | players list | Validation message above full 960-player list; not compared to Classic | unknown | s4v-v22.md |
| F-S4v-fr-wide-v23-1 | INFO | FR | 834/1440 | aflw-unmatched-segment dark and not-found | 404 page | Dark frames render light (ISSUE-401) | yes | s4v-v23.md |
| F-S4v-fr-wide-v23-2 | INFO | FR | 360/390/834/1440 | fault frames after-enter and after-space | Try again, Search AFLDB | No focus ring after Enter or Space activation (ISSUE-399) | yes | s4v-v23.md |
| F-S4v-fr-wide-v23-3 | INFO | FR | 360/1440 | fault frames named dark | error boundary | Dark fault frames render light; AFLW nav absent on 360 error frames | yes | s4v-v23.md |
| F-S4v-fr-wide-v23-4 | INFO | FR | 1440 | aflw-home consent-unanswered | browse card | AFL men's record card; Classic navigation | yes | s4v-v23.md |
| F-S4v-fr-wide-v24-1 | MED | FR | 360/390/834/1440 | ph-fr before shots, aflw home | /aflw home page search input | Placeholder cut at "and" or "and c" although input has free space; Classic full | no (Classic full string) | s4v-v24.md |
| F-S4v-fr-wide-v24-2 | LOW | FR | 360 to 1440, dark | header and page search placeholders | placeholder | Grey placeholder on near-black input is lower contrast; readable | unknown | s4v-v24.md |
| F-S4v-fr-wide-v24-3 | INFO | FR | fault frames named dark | design boundary, dark pass | fault frames | Dark-named frames render light (ISSUE-401; ISSUE-398 known) | yes | s4v-v24.md |
| F-S4v-fr-wide-v24-4 | INFO | FR | 360/390, 30 fault pairs | design error boundary | Same heading, text and actions as base; Try again focus ring visible | yes (text) | s4v-v24.md |
| F-S4v-sd-wide-v25-1 | LOW | SD | 834 | aflw-club-mel and aflw-club-haw players-mid/max | Clubs column | Table few px wider than region; Clubs header and cells cut under pinned Player | unknown | s4v-v25.md |
| F-S4v-fr-wide-v25-1 | LOW | FR | 834 (and 390) | aflw-players Gabrielle Biedenweg-Webster before shots, season-by-season and match log | trailing columns | Trailing columns cut at right margin with no scroll cue | unknown | s4v-v25.md |
| F-S4v-fr-wide-v25-2 | INFO | FR | 360/390 | aflw-players before shots | Clubs column | Club lists end at region edge and scroll; Player pinned | unknown | s4v-v25.md |
| F-S4v-sd-wide-v25-2 | INFO | SD | 834/1440 | aflw-clubs-error | clubs list | Validation message with full list below; not compared to Classic | unknown | s4v-v25.md |
| F-S4v-sd-wide-v26-1 | INFO | SD | 834/1440 | aflw-ms-default results-max, dark and light | HOME column | HOME first glyph sits at pinned DATE edge at scroll end; normal scroll | unknown | s4v-v26.md |
| F-S4v-sd-wide-v26-2 | INFO | SD | 834/1440 | aflw-ms-default results-mid and max | pinned edge | Thin 1 px rule, distinct but subtle | n/a | s4v-v26.md |
| F-S4v-sd-wide-v26-3 | INFO | SD | 834/1440 | aflw-match-404, aflw-player-404 dark and not-found | 404 page | Render light in dark pass (ISSUE-401) | yes | s4v-v26.md |
| F-S4v-sd-wide-v26-4 | INFO | SD | 834/1440 | nav-open-rail frames | rail and menu | Rail open at rest; navSwap artefact; light rail frames render dark | n/a | s4v-v26.md |
| F-S4v-sd-wide-v27-1 | LOW | SD | 834 | aflw-season-2017, 2020, 2022 834 light | Season results Venue column | Last column cut at first paint; full text reachable by scroll | no (SD better than Classic) | s4v-v27.md |
| F-S4v-sd-wide-v27-2 | INFO | SD | 834/1440 | aflw-season-404 dark and not-found | 404 body | Dark frames render light (ISSUE-401) | yes | s4v-v27.md |
| F-S4v-sd-wide-v27-3 | INFO | SD | 834/1440 | __light__nav-open-rail frames | rail and header | Light-labelled frames render dark; rail open at capture | yes | s4v-v27.md |
| F-S4v-sd-wide-v27-4 | INFO | SD | 834 | aflw-season-7 dark results-mid and max | pinned Date edge | Dark pinned edge is 1 px mid-grey rule; low prominence | unknown | s4v-v27.md |
| F-S4v-sd-wide-v27-5 | INFO | SD | 1440/834 | aflw-players-error 1440 dark; players list | players table | With rail and tray open, TACKLES header clipped at card edge inside scroll region | unknown | s4v-v27.md |
| F-S4v-sd-wide-v28-1 | LOW | SD | 834 | aflw-seasons 834 light and dark, seasons-error, seasons-2022 | STATUS column | Header reads "STATU" and cells clipped until container scrolled | unknown | s4v-v28.md |
| F-S4v-sd-wide-v28-2 | LOW | SD | 834 | aflw-season-7 834 light; nav-open-rail dark | VENUE column | Venue text cut at scroll container edge before scrolling | unknown | s4v-v28.md |
| F-S4v-sd-wide-v28-3 | INFO | SD | 1440/834/390/360 | 404 and error frames named dark; design-check-404 dark | boundary theme | Dark-pass frames render light (ISSUE-401) | yes | s4v-v28.md |
| F-S4v-sd-wide-v28-4 | INFO | SD | 834 | aflw-* 834 nav-open-rail frames | nav rail | Rail open at rest; F-S4v-fr-360-01 artefact | n/a | s4v-v28.md |
| F-S4v-sd-wide-v28-5 | INFO | SD | 1440/390 | aflw-home consent-unanswered | consent banner and tab bar | Fixed elements painted mid-page in full-page capture; artefact | n/a | s4v-v28.md |
| F-S4v-sd-wide-v29-1 | INFO | SD | 360/390/834/1440 | before__stats-desk aflw home search | hero search placeholder | Placeholder truncated mid-word; typewriter animation caught mid-typing | n/a (capture timing) | s4v-v29.md |
| F-S4v-sd-wide-v29-2 | INFO | SD | 360 to 1440 | before__stats-desk aflw players frames | body copy | "AFL side of the database" is source-note text, not a men's label | yes | s4v-v29.md |
| F-S4v-sd-wide-v29-3 | LOW | SD | 1440/834 | before__stats-desk aflw venues frames | venues table | Venue at far left and counts at far right; wide gap, no row rule | unknown | s4v-v29.md |
| F-S4v-ca-wide-v30-1 | INFO | CA | 834/1440 | aflw-clubs 834 mid and max; clubs-error and filtered | PREM column | Zero premierships as em dash; known F-S4v-fr-390-01 | yes | s4v-v30.md |
| F-S4v-ca-wide-v30-2 | INFO | CA | 834 | aflw-clubs dark, clubs-mid | pinned first column | Pinned edge hairline; sliver of Span cell shows; tracked ISSUE-394 | n/a | s4v-v30.md |
| F-S4v-ca-wide-v30-3 | INFO | CA | 834/1440 | aflw-club-404, aflw-match-404 dark | 404 page | Dark frames render light (ISSUE-401) | yes | s4v-v30.md |
| F-S4v-ca-wide-v30-4 | INFO | CA | 834/1440 | aflw-home | browse card | AFL men's record card; Classic navigation | yes | s4v-v30.md |
| F-S4v-ca-wide-v30-5 | INFO | CA | 834/1440 | aflw-match-post-2021, negative-post-2021 | scoring progression | Collapsed in frame; scorer column absence not confirmed from frame | unknown | s4v-v30.md |
| F-S4v-ca-wide-v31-1 | INFO | CA | 834/1440 | aflw-player-404 dark and not-found | 404 page | Dark frames render light (ISSUE-401) | yes | s4v-v31.md |
| F-S4v-ca-wide-v31-2 | LOW | CA | 834 | aflw-player-* 834 match-log-mid and max | pinned first cell | Pinned cell is date; known F-S4v-ca-360-03 | unknown | s4v-v31.md |
| F-S4v-ca-wide-v31-3 | INFO | CA | 834 | aflw-players-filtered 834 players-mid and max | Clubs column | Club text fragments beside pinned edge; ordinary scroll clipping | unknown | s4v-v31.md |
| (cited) | LOW | CA | 834/1440 | aflw-players 834 and 1440 | PREM / finals column | Dash shown for 0 in last column; known F-S4v-fr-390-01 | yes | s4v-v31.md |
| F-S4v-ca-wide-v32-1 | INFO | CA | 834/1440 | dark 404 frames (#237-#244, #281-#288, #300-#307) | 404 page | Dark 404 frames render light except design-check-404 (ISSUE-401) | yes | s4v-v32.md |
| F-S4v-ca-wide-v32-2 | INFO | CA | 834/1440 | fault frames #322-#347 | boundary | Same text and buttons as base; base dark frames render light | yes | s4v-v32.md |
| F-S4v-ca-wide-v32-3 | LOW | CA | 834/1440 | seasons, cookies, results mid and max | pinned first cell | 1 px hairline edge in light and dark; distinct but weak | unknown | s4v-v32.md |
| F-S4v-ca-wide-v32-4 | LOW | CA | 834 | aflw-seasons table, unscrolled | STATUS and VENUE columns | Cut at container edge ("Complet", "Princes P") before scroll | unknown | s4v-v32.md |
| F-S4v-ca-wide-v32-5 | INFO | CA | 834/1440 | aflw-season 2025 empty and filtered | empty-state message | Wording awkward; message and hint display | unknown | s4v-v32.md |
| F-S4v-ca-wide-v32-6 | INFO | CA | 834/1440 | aflw-home | browse card | AFL men's record card; Classic navigation | yes | s4v-v32.md |
| F-S4v-ca-wide-v32-7 | INFO | CA | 390 | consent-unanswered | consent banner | Banner mid-page in full-page strip; fixed-element artefact | n/a | s4v-v32.md |
| F-S4v-ca-wide-v33-1 | HIGH | CA | 360/390/834 (1440 full) | /aflw home hero search, before shots | search placeholder | Placeholder cut mid-word below 1440 with free space in input; Classic full | no (Classic 834 full string) | s4v-v33.md |
| F-S4v-ca-wide-v33-2 | INFO | CA | 360 | fault frames 360 CA | Tools drawer | navSwap artefact; boundary heading, text and buttons match base | n/a | s4v-v33.md |
| F-S4v-ca-wide-v33-3 | INFO | CA | 360/390 | fault frames named dark, base and CA | boundary theme | Dark-named boundary frames render light (ISSUE-401) | yes | s4v-v33.md |
| F-S4v-ca-wide-v33-4 | INFO | CA | 360 to 1440 | before__club-archive aflw home | browse card | AFL men's record card, present in Classic | yes | s4v-v33.md |
| F-S4v-ca-wide-v33-5 | INFO | CA | 360/390/834 | ph /aflw/clubs and /aflw/clubs/mel | wide tables | Tables scroll in region with identity pinned; no page overflow | n/a | s4v-v33.md |
| F-S4v-ca-wide-v33-6 | INFO | CA | 360 to 1440 | CA fault after-click frames | Try again click state | Cosmetic: dark button versus base brown and gold | n/a | s4v-v33.md |
| F-S4v-ca-wide-v34-1 | LOW | CA | 360/390 | ph-ca before aflw_players | CLUBS cell | Multi-club string cut at region edge with no overflow cue | unknown | s4v-v34.md |
| F-S4v-ca-wide-v34-2 | INFO | CA | 360/390 | ph-ca before player Gabrielle Biedenweg-Webster | player stat tile row | Odd-count row leaves filled empty tile; known F-S4v-ca-360-01 | n/a | s4v-v34.md |
| F-S4v-ca-wide-v34-3 | INFO | CA | 360 to 1440 | ph-ca before aflw_seasons | Premier cell, 2026 | "No premiership awarded" for in-progress 2026; Classic same | yes | s4v-v34.md |
| F-S4v-ca-wide-v34-4 | INFO | CA | 360/390 | ph-ca before aflw match-search | results table | Home, Away and Score beyond viewport in scroller; covered by F-S4v-ca-360-03/-04 | n/a | s4v-v34.md |
| F-S4v-e5-01 | MED | SD | 1440 | aflw-players 1440 light (and filtered) | TACKLES and PREM columns | Table cut at TACKLES; PREM not visible at rest. Cont.2 of source re-grades LOW | no (Classic prints all columns) | s4v-e5-classic-compare.md |
| F-S4v-e5-02 | MED | SD | 1440 | aflw-ms-results 1440 light (and aflw-ms-default) | VENUE column | Venue name cut at table edge. Cont.2 of source re-grades LOW | no (Classic full venue name) | s4v-e5-classic-compare.md |
| F-S4v-gap01-sd-01 | LOW | SD | 760 | sd aflw-seasons 760 light and dark | shell Compare tray | Tray renders on AFLW pages offering men's compare primitive, no AFLW add control | no (Classic has no tray) | s4v-gap01-first-paint.md |
| F-S4v-gap01-ca-01 | LOW | CA | 360 to 760 | ca aflw-clubs versus ca aflw-club-mel | breadcrumb | Index and detail routes use different breadcrumb styles | unknown | s4v-gap01-first-paint.md |
| F-S4v-gap01-ca-02 | INFO | CA | 360 to 760 | ca aflw-club-mel, ca aflw-player-long-career | stat tile grid | Odd last tile is a filled blank cell; SD shows empty sixth cell | n/a | s4v-gap01-first-paint.md |

## Table 2: possible duplicates (93 pairs)

Rule applied, mechanically: same design token, same element label, and a route or instance name that appears in both rows (umbrella wording such as "all AFLW routes" or "aflw-*" counts as overlapping). Pairs are candidates from row text only, not a duplicate judgment. Rows with no pair are not listed. Pairs are not transitively closed.

| ID A | ID B |
|---|---|
| F-S4v-fr-360-01 | F-S4v-fr-360-v01-2 |
| F-S4v-fr-360-01 | F-S4v-fr-390-v02-1 |
| F-S4v-fr-360-01 | F-S4v-fr-76x-v09-1 |
| F-S4v-fr-360-01 | F-S4v-fr-76x-v10-1 |
| F-S4v-fr-360-01 | F-S4v-fr-76x-v11-1 |
| F-S4v-fr-360-01 | F-S4v-fr-76x-v12-3 |
| F-S4v-fr-360-01 | F-S4v-fr-76x-v13-1 |
| F-S4v-ca-360-02 | F-S4v-ca-390-v06-3 |
| F-S4v-ca-360-02 | F-S4v-ca-390-v07-5 |
| F-S4v-ca-360-02 | F-S4v-ca-390-v08-1 |
| F-S4v-ca-360-02 | F-S4v-ca-390-v09-3 |
| F-S4v-ca-360-02 | F-S4v-ca-76x-v16-4 |
| F-S4v-ca-360-02 | F-S4v-ca-76x-v17-3 |
| F-S4v-ca-360-02 | F-S4v-ca-76x-v18-4 |
| F-S4v-ca-360-02 | F-S4v-ca-76x-v19-2 |
| F-S4v-ca-360-02 | F-S4v-ca-76x-v20-1 |
| F-S4v-ca-360-02 | F-S4v-ca-wide-v33-2 |
| F-S4v-sd-360-03 | F-S4v-sd-360-v02-1 |
| F-S4v-sd-360-03 | F-S4v-sd-390-s014s033-v05-1 |
| F-S4v-sd-360-03 | F-S4v-sd-390-v06-1 |
| F-S4v-sd-360-03 | F-S4v-sd-76x-v13-2b |
| F-S4v-sd-360-03 | F-S4v-sd-76x-v14-3 |
| F-S4v-sd-360-03 | F-S4v-sd-76x-v15-INFO-1 |
| F-S4v-sd-360-03 | F-S4v-sd-76x-v16-2 |
| F-S4v-sd-360-03 | F-S4v-sd-wide-v28-5 |
| F-S4v-sd-wide-v26-4 | F-S4v-sd-wide-v27-3 |
| F-S4v-sd-wide-v26-4 | F-S4v-sd-wide-v28-4 |
| F-S4v-sd-wide-v26-4 | F-S4v-sd-76x-v14-4 |
| F-S4v-sd-wide-v26-4 | F-S4v-sd-76x-v15-INFO-2 |
| F-S4v-sd-wide-v26-4 | F-S4v-sd-76x-v16-1 |
| F-S4v-ca-360-01 | F-S4v-ca-390-v06-5 |
| F-S4v-ca-360-01 | F-S4v-ca-390-v07-4 |
| F-S4v-ca-360-01 | F-S4v-ca-76x-v16-2 |
| F-S4v-ca-360-01 | F-S4v-ca-76x-v18-1 |
| F-S4v-ca-360-01 | F-S4v-ca-wide-v34-2 |
| F-S4v-ca-360-01 | F-S4v-gap01-ca-02 |
| F-S4v-fr-390-01 | F-S4v-fr-76x-v11-3 |
| F-S4v-fr-390-01 | F-S4v-fr-76x-v12-2 |
| F-S4v-fr-390-01 | F-S4v-fr-wide-v22-2 |
| F-S4v-fr-76x-v09-2 | F-S4v-fr-wide-v21-3 |
| F-S4v-sd-390-s014s033-v05-3 | F-S4v-e5-01 |
| F-S4v-ca-390-v06-1 | F-S4v-ca-76x-v16-1 |
| F-S4v-ca-390-v06-1 | F-S4v-ca-wide-v30-1 |
| F-S4v-ca-76x-v16-1 | F-S4v-ca-wide-v30-1 |
| F-S4v-fr-76x-v10-3 | F-S4v-fr-wide-v21-4 |
| F-S4v-ca-360-03 | F-S4v-ca-390-v07-2 |
| F-S4v-ca-360-03 | F-S4v-ca-76x-v17-1 |
| F-S4v-ca-390-v07-2 | F-S4v-ca-76x-v17-1 |
| F-S4v-sd-76x-v14-2 | F-S4v-sd-wide-v26-1 |
| F-S4v-ca-360-04 | F-S4v-ca-390-v06-4 |
| F-S4v-ca-360-04 | F-S4v-ca-390-v07-1 |
| F-S4v-ca-390-v06-4 | F-S4v-ca-390-v07-1 |
| F-S4v-sd-360-v03-1 | F-S4v-sd-390-v04-1 |
| F-S4v-sd-360-v03-1 | F-S4v-sd-76x-v13-1 |
| F-S4v-sd-360-v03-1 | F-S4v-sd-76x-v14-1 |
| F-S4v-sd-390-v04-1 | F-S4v-sd-76x-v13-1 |
| F-S4v-sd-390-v04-1 | F-S4v-sd-76x-v14-1 |
| F-S4v-sd-76x-v13-1 | F-S4v-sd-76x-v14-1 |
| F-S4v-ca-390-v09-1 | F-S4v-ca-wide-v34-3 |
| F-S4v-fr-76x-v09-3 | F-S4v-fr-wide-v21-2 |
| F-S4v-fr-76x-v09-3 | F-S4v-fr-wide-v23-4 |
| F-S4v-fr-wide-v21-2 | F-S4v-fr-wide-v23-4 |
| F-S4v-sd-360-04 | F-S4v-sd-76x-v13-3 |
| F-S4v-ca-390-v06-2 | F-S4v-ca-76x-v16-3 |
| F-S4v-ca-390-v06-2 | F-S4v-ca-wide-v30-4 |
| F-S4v-ca-390-v06-2 | F-S4v-ca-wide-v32-6 |
| F-S4v-ca-390-v06-2 | F-S4v-ca-wide-v33-4 |
| F-S4v-fr-390-02 | F-S4v-fr-wide-v24-1 |
| F-S4v-sd-360-02 | F-S4v-sd-390-v04-2 |
| F-S4v-sd-360-02 | F-S4v-sd-wide-v29-1 |
| F-S4v-sd-390-v04-2 | F-S4v-sd-wide-v29-1 |
| F-S4v-fr-390-04 | F-S4v-fr-wide-v21-1 |
| F-S4v-fr-390-04 | F-S4v-fr-wide-v20-1 |
| F-S4v-fr-360-v01-3 | F-S4v-fr-390-v02-2 |
| F-S4v-fr-360-v01-3 | F-S4v-fr-wide-v22-1 |
| F-S4v-fr-390-v02-2 | F-S4v-fr-wide-v22-1 |
| F-S4v-fr-360-v01-3 | F-S4v-fr-wide-v23-1 |
| F-S4v-fr-390-v02-2 | F-S4v-fr-wide-v23-1 |
| F-S4v-sd-360-05 | F-S4v-sd-390-s014s033-v05-4 |
| F-S4v-sd-360-05 | F-S4v-sd-390-v06-2 |
| F-S4v-sd-360-05 | F-S4v-sd-wide-v26-3 |
| F-S4v-sd-360-05 | F-S4v-sd-wide-v27-2 |
| F-S4v-sd-360-05 | F-S4v-sd-wide-v28-3 |
| F-S4v-sd-390-s014s033-v05-4 | F-S4v-sd-wide-v26-3 |
| F-S4v-sd-390-s014s033-v05-4 | F-S4v-sd-wide-v27-2 |
| F-S4v-sd-390-v06-2 | F-S4v-sd-wide-v27-2 |
| F-S4v-ca-390-v07-6 | F-S4v-ca-wide-v31-1 |
| F-S4v-fr-wide-v23-2 | F-S4v-fr-wide-v24-4 |
| F-S4v-fr-wide-v23-3 | F-S4v-fr-wide-v24-3 |
| F-S4v-ca-wide-v32-2 | F-S4v-ca-wide-v33-3 |
| F-S4v-ca-360-05 | F-S4v-ca-wide-v32-3 |
| F-S4v-ca-76x-v19-1 | F-S4v-ca-wide-v31-3 |
| F-S4v-ca-76x-v19-1 | F-S4v-ca-76x-v18-3 |

## Table 3: counts per author grade

| Grade | Count | Where (IDs in Table 1, in file order) |
|---|---|---|
| CRIT | 0 | none |
| HIGH | 1 | F-S4v-ca-wide-v33-1 |
| MED | 6 | F-S4v-fr-360-01; F-S4v-sd-360-v03-1; F-S4v-sd-360-v04-1; F-S4v-fr-wide-v24-1; F-S4v-e5-01; F-S4v-e5-02 |
| LOW | 46 | all rows with Grade LOW in Table 1 (count taken from Table 1) |
| INFO | 122 | all remaining rows in Table 1 |
| Total | 175 | equals the Table 1 row count |

Row count per source file, for checking: s4v-fr-360 4; s4v-fr-390 4; s4v-sd-360 6; s4v-ca-360 5; s4v-v01 3; s4v-v02 6; s4v-v03 2; s4v-v04 4; s4v-v05 4; s4v-v06 7; s4v-v07 6; s4v-v08 5; s4v-v09 6; s4v-v10 5; s4v-v11 3; s4v-v12 4; s4v-v13 5; s4v-v14 5; s4v-v15 2; s4v-v16 6; s4v-v17 4; s4v-v18 4; s4v-v19 3; s4v-v20 4; s4v-v21 5; s4v-v22 3; s4v-v23 4; s4v-v24 4; s4v-v25 4; s4v-v26 4; s4v-v27 5; s4v-v28 5; s4v-v29 3; s4v-v30 5; s4v-v31 4; s4v-v32 7; s4v-v33 6; s4v-v34 4; s4v-e5-classic-compare 2; s4v-gap01-first-paint 3. Sum 175.

## Notes on method

- Design and Band are taken from the finding ID token (fr, sd, ca; 360, 390, 76x = 760/761, wide = 834/1440) and the file's stated slice. Where a row's frame names differ from its ID token, the Route/instance column carries the frame names as written (for example F-S4v-fr-390-v02-2 also cites SD 360 frames).
- ID "(cited)" in s4v-v31.md is kept exactly as written; the source row has no ID of its own.
- Not copied as rows (no ID, so not findings): the "(none MED or above)" row in s4v-v15.md; the INFO (a)/(b)/(c) bullets in s4v-e5-classic-compare.md; the "Known items not re-raised" lists.
- s4v-e5-classic-compare.md Continuation 1 grades F-S4v-e5-01 and -02 MED. Its Continuation 2 records a LOW re-grade citing an orchestrator ruling. This index keeps the author's Continuation 1 grade; the ruling itself is not recorded here.
- The ISSUE-401, ISSUE-398, ISSUE-394, ISSUE-399 and F-S4r-02 cross-references are as the sources wrote them; no tracking status is asserted here.
- classic-equal is copied from each source row, shortened where the source wrote a sentence.
- Nothing in this file was checked against the frames or the code.
</content>
