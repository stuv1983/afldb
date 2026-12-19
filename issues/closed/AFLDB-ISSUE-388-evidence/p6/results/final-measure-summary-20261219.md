# ISSUE-388 P6 final: RA-01 and F-002 after-measurement and browser suites on the final builds (19 Dec 2026)

Brief 157 (afldb-worker, owner: main session, completion run, orchestrator 11). Head `ac35f473`; builds `/mnt/ssd/afldb-i388-p6-{cand,fr,ca,sd}-20261219T0451Z`
(BUILD_IDs cand `-lQm5WGwt2ScYeaEU9RQZ`, fr `EsgLzAnLYSLbL9aU2dc7x`, ca `OOl0wBruvrmB5gekMKeg8`, sd `uYXvnCJeRhNLxY6mUk3vx`), all four kept.
Authority: `OWNER-DECISIONS-20261219-COMPLETION.md` sections 2, 4, 6. Loopback servers only (3891-3897), stopped by their real paths; production, the DEV service,
admin 21, sessions, `site.frontend_design` untouched. One database write class: the exact-count deletion of the 445 `afldb-issue388-p6`-tagged rows the suites wrote.
Window 06:02Z to 08:51Z. No file under `src/ tests/ deploy/ tools/` and no Git state was changed.

## Verdicts

| Design | RA-01 after (no injection) | F-002 after | `pw-live-p6` | `pw-live` |
|---|---|---|---|---|
| Footy Record | PASS: every count and row equals the injected pass | PASS: 0 failures in every press type, 390/834/1024, 360 and the large sample | 14 passed, 10 skipped (r8: 14/10) | 37 passed, 44 skipped (r8: 37/44) |
| Club Archive | PASS: same; the 4 header-only empty-search rows stay unfixed, as in the injected pass (F-003) | PASS: 0 failures with a 2 s settle (0 of 4,552 and 0 of 3,576); at the probe's 150 ms settle 1 and 5 failures on the two largest club pages (F-002 finding: listener not yet attached) | 14 passed, 10 skipped (r8: 14/10) | 37 passed, 44 skipped (r8: 37/44) |
| Stats Desk | not in scope | PASS: 0 failures including 0 fixed-bar (`NAV.ds-sd-tabs`) failures; 360 included | 14 passed, 10 skipped (C1: 14/10) | 38 passed, 43 skipped (C1: 38/43) |

No suite failure; nothing was rerun to green.

## 1. RA-01 after: final builds vs the injected pass (`final-ra01-*`)

Same audits and probe code as the 19 Dec injected pass (`region-audit.cjs` sha `056ec4ef...`, `ra01-probe.cjs` shade mode, same page lists copied from the host's
`ra01-out-20261219T0159Z`); `--frames` on; light and dark; logging 0 on every run. Row-level difference tool: `final-tools/final-ra01-diff.cjs`.

| Audit (loads) | FR injected | FR final | CA injected | CA final |
|---|---|---|---|---|
| standard widths 360..1440 (1,312) | PADONLY 8, TEXTCUT 0, clean 1,014 | identical | PADONLY 2, TEXTCUT 0, clean 1,016 | identical |
| all instances 1024 (408) | PADONLY 2 | identical | none | identical |
| all instances 360 (408) | PADONLY 8, LASTCOL 4, SHARED 8 | identical | CUE-R 2, LASTCOL 2, SHARED 8 | identical |
| all instances 834 (FR) / 390 (CA) | PADONLY 10, TEXTCUT 0 | identical | PADONLY 8, CUE-R 2 | identical |

Per row (status, flag list, fit count, cut-text count, region layout and edge windows at start/mid/max): 0 differing rows of 1,312 + 408 + 408 + 408 for each design.
Only the audit's own cue levels (0-255) move between two renders: largest difference 1 (FR) and 3 (CA) of 255, none above 3.

Shade probe (probe rows: FR 672 + 814, CA 894 + 750; text transparent, 14 px strip, scroll 0 / mid / max):

| Measure | FR injected -> final | CA injected -> final |
|---|---|---|
| layout (over, tcut, pad, pins, window) differing rows | 0 | 0 |
| edge-column readability (first/pinned/last, clipped/covered) differing rows | 0 | 0 |
| overflow rows with weak right shade (< 40) at scroll 0 | 16 -> 16 | 7 -> 7 |
| of those, text cut (TEXTCUT under a weak shade) | 0 -> 0 | 4 -> 4 (the header-only empty-search table, F-003) |
| overflow rows hidden > 40 px and weak | 0 -> 0 | 4 -> 4 (same four) |
| rows with right shade worse than injected (r0 down > 3) | 0 | 0 |
| fit tables (hidden < 2 px) 637 / 778 rows: any edge paint | 7 -> 6 (level at most 22) | 20 -> 20 (level at most 26) |
| fit tables with a strip row share > 0 (a shade running down the table) | 0 -> 0 | 12 -> 12 (the 1 % corner speck of RA-01, unchanged) |

Rows whose shade levels differ by more than the 3-level tolerance: FR 2 + 6, CA 4 + 16 value differences, in 3 + 4 and 2 + 9 rows. All are the LEFT shade at mid or max scroll in
pinned regions (`lMid` / `lMax` 0 against about 116, or the reverse). It is not a build difference: on the same final build the same row flips between loads
(six FR rows loaded three more times each: `/seasons/1964` w360 dark lMid 117 in all three reruns against 0 in the first final run; `/venues/toorak-park` and
`/aflw/match-search` 116 in the first final run, 0 in all three reruns; `/players/martin-leslie-9175/matches` lMid 116 in the injected run, 0 in the final run and all three reruns;
`/awards/rising-star?q=zzzzqx` lMax 7 in 2 of 4 final loads). RA-01's own summary records the same class (left shade at mid scroll in 28 versus 30 pinned FR regions before and with the fix). Right shade, text cut, layout and edge columns do not move. `final-ra01-diff-injected-vs-final.txt`, `final-ra01-compare.txt`, `final-ra01-fit-and-weak.txt`.

Frames viewed (`reports/ui-evidence/2026-12-19-issue388-p6-final/ra01/`): FR `_aflw_match_search_outcome_decided_margin_max_5__0__834__light__start` (solid right shade at the table edge); CA `_clubs_fitzroy__3__834__dark__start` (the five-largest-crowds table, date column cut by the solid shade). Not viewed: the other copied shots (`ra01/fr`, `ra01/ca`), the audit `--frames` (host only).

## 2. F-002 after on the final builds (`final-f002-*`)

Probe: `final-f002-probe.cjs` = `f002-probe.cjs` plus mode `framesat` and two options (diff in `final-tools/final-f002-probe.diff`); no init script (the fix is in the build).
Check as before: every sampled focusable of every overflowing region, `.focus()` from scroll 0 and from max, Tab from scroll 0, Shift+Tab from max; a failure is a centre outside the
region's visible box or `elementFromPoint` returning neither the control nor its own cell (a hit on a sticky cell or a fixed bar is a failure); two animation frames wait per press.
Run sample = the 19 Dec run (58 page loads at 390 / 834 / 1024, 20 regions, 40 focusables, 20 presses).

| Design | Phase | `.focus()` tests (fails) | Tab in-region (fails) | Shift+Tab in-region (fails) | failing regions | console / errors |
|---|---|---|---|---|---|---|
| FR | before (19 Dec, unfixed build) | 4,850 (294) | 1,633 (58) | 1,574 (199) | 46 | 0 / 0 |
| FR | injected v2 | 4,850 (0) | 1,633 (0) | 1,574 (0) | 0 | 0 / 0 |
| FR | **final** | 4,850 (**0**) | 1,633 (**0**) | 1,574 (**0**) | **0** | 0 / 0 |
| CA | before | 4,552 (278) | 1,586 (91) | 1,522 (144) | 47 | 0 / 0 |
| CA | injected v2 | 4,552 (0) | 1,586 (0) | 1,522 (0) | 0 | 0 / 0 |
| CA | **final** (150 ms settle) | 4,552 (**1**) | 1,586 (0) | 1,522 (0) | 1 | 0 / 0 |
| CA | **final** (2 s settle) | 4,552 (**0**) | 1,586 (0) | 1,522 (0) | 0 | 0 / 0 |
| SD | before | 3,588 (525; 276 of them fixed bar) | 1,257 (52) | 1,208 (186) | 70 | 0 / 0 |
| SD | injected v2 | 3,588 (276, all fixed bar) | 1,257 (2) | 1,208 (0) | 43 | 0 / 0 |
| SD | **final** | 3,588 (**0**) | 1,257 (**0**) | 1,208 (**0**) | **0** (fixed-bar failures **0**) | 0 / 0 |
| FR / CA / SD | final at 360 (the 390 sample at 360) | 3,896 (0) / 3,576 (5; 2 s settle 0) / 3,376 (0) | 1,341 / 1,261 / 1,161 (0) | 1,290 / 1,210 / 1,120 (0) | 0 / 2 (settle: 0) / 0 | 0 / 0 |
| FR / CA / SD | final, large sample (118 pages, 40 regions, 80 focusables, 30 presses) | 16,506 / 15,760 / 12,940 (0) | 5,063 / 4,942 / 4,111 (0) | 4,877 / 4,744 / 3,945 (0) | 0 | 0 / 0 |

The source's fixed-bar clearing (`revealPastFixedBars`) works: the injected v2 left 276 `.focus()` and 2 Tab failures under the Stats Desk bottom tab bar; the final build has 0 (the Tab
case: `/brownlow/2003` vote-count at 390, press 11, "Andrew McLeod": control 853-892 under the bar at 844 with the reveal suppressed, 801-840 and the page scrolled 52 px with it).

CA failures at the 150 ms settle (`final-f002-settle-and-hydration.txt`): the 1 (390) and 5 (360) are `.focus()` on the 179 px-wide "Melbourne Cricket Ground" venue link in the
premierships table of `/clubs/western-bulldogs` and `/clubs/footscray` (pages about 25,000-35,000 px tall). On a quiet re-run of the same page the reveal acts (scrollLeft 0 to 89, and
297 to 194) with `:focus-visible` true; the same three pages at 150 ms settle fail 1 to 3 times a run (two runs: 3 and 1 failures) and at 3 s settle 0 (two runs: 0 and 0). Cause measured
with CDP `DOMDebugger.getEventListeners(document)`: the third `focusin` listener (the reveal) attaches 720-1,123 ms after `gotoSettled` on these two pages and immediately on
`/seasons/1964`. So the 150 ms probe pressed focus before hydration; a Tab pressed inside the first second on the two largest pages is not revealed. The full CA run at 2 s settle (390 sample and the 360 sample) has 0 failures.

Regressions (`final-f002-summary-table.txt`):

| Check | FR | CA | SD |
|---|---|---|---|
| controls fully inside the window and 4 px clear of pins and edge, `.focus()` at scroll 0 / mid / max: scroll moved | 0 of 635 | 0 of 595 | 0 of 430 |
| controls within 4 px of a pin or edge (moved by design, at most 4 px) | 11 of 11 moved | 2 of 2 | 0 of 1 |
| click sample (mouse down, 2 frames, check, mouse up): clicked / navigated / scroll moved before mouseup | 18 / 18 / 0 | 18 / 18 / 0 | 15 / 15 / 0 |
| console and page errors, all runs | 0 | 0 | 0 |

Two `/players/<slug>` links (paul-roos-10339, jack-darling-6219) end on `/players` in every design: the same two redirecting link targets the 19 Dec control run (no script) showed; not caused by the fix.

Frames (viewed; `frames-final/` and `frames-before/`, before = the same build with the reveal suppressed by a synthetic `pointerdown`, because the old SD workspace is gone):
`/aflw/seasons/2017` results table at 390, light and dark, first Tab press that the unfixed build leaves under a pinned cell: FR press 3 "Collingwood", CA press 6 "GWS Giants", SD press 9 "Walyalup".
Before: the ring and text are cut by the pinned column. Final: the whole control and its ring sit clear of it (scrollLeft 238 to 184 FR, 303 to 257 CA, 259 to 222 SD). Viewed: FR light before + light + dark final, CA light before + light + dark final, SD light before + light + dark final.
SD bottom-bar case: `/brownlow/2003` at 390, press 11, viewport frames. Before (viewed, light): the focused row sits under the tab bar and is not visible (only "Robert Harvey" shows above it). Final (viewed, light and dark): "Andrew McLeod" is
fully visible with its focus ring directly above the bar. Not viewed: the dark before frames of FR and CA and of the SD bar case.

## 3. Browser suites on the final builds (`final-pw-*`)

Driver: `c1-run-sdpw.sh` (as `c1-sdpw.sh` used it; `PW_REPO` = the design's own workspace repo, `C1_TELE` = its own telemetry folder `<cand>/p6/out/telemetry-pw-<d>`), ports fr 3893, sd 3894, ca 3895, the three designs in parallel (slot cost 18 of 30). Times: `final-pw-times.txt`.

| Design | `pw-live-p6` (this run, earlier) | `pw-live` (this run, earlier) | tagged logging loads (ledger) |
|---|---|---|---|
| FR | 14 passed, 10 skipped, 36.4 min (r8 14/10, 37.3 min) | 37 passed, 44 skipped, 49.8 min (r8 37/44, 50.3 min) | 141 (capture-p5 138, capture-p6 3) |
| CA | 14 passed, 10 skipped, 38.0 min (r8 14/10, 39.1 min) | 37 passed, 44 skipped, 51.4 min (r8 37/44, 51.6 min) | 141 |
| SD | 14 passed, 10 skipped, 34.9 min (C1 14/10, 34.7 min) | 38 passed, 43 skipped, 49.3 min (C1 38/43, 50.2 min) | 141 |

Prerequisite: both suites refuse without the Classic not-recorded file. The reused file (`11eabb7a` Classic run, sha `66870a62...`) was no longer on the host: the `afldb-i388-p6-cand-20261217T1340Z` and `...20261218T0829Z`
workspaces had been removed before I needed it (first seen missing about 06:10Z; `/mnt/ssd` directory change 17:10 AEDT; I removed nothing). I regenerated it on the FINAL Classic candidate (cand server on 3897) with a parameterised copy of the
driver whose one new phase `pw-classic-nr` runs only the third step of `pw-classic` (`final-tools/final-run-pwc.diff`): 5 passed, 54 skipped, 9.0 min, 22 tagged logging loads, keys `p3 p4 p5 p6` present, sha `b1c608b75691c2cb...` (`final-pw-classic-nr*.txt`). The design suites therefore compare against the final Classic build, not the `11eabb7a` one.

## 4. Telemetry (`final-search-*`, `final-ledger-summaries.txt`)

| Moment (UTC) | Tagged | Total log | Health events | Untagged since 06:00Z | Health since |
|---|---|---|---|---|---|
| before, 06:02:07 | 0 | 2,294 | 73 | n/a | n/a |
| after the suites, 08:39:01 | 445 | 2,739 | 73 | 0 (null tag 0, other tag 0) | 0 |
| ledger | NR run 22 + FR 141 + CA 141 + SD 141 = 445; answered 445, unanswered 0 | | | | |
| `--check` at 08:39:01 | 445 tagged, untagged children 0, reviews 0, feedback 0, health refs 0 | | | | |
| deletion 08:39:33 | `search-delete 445`: count in transaction 445, deleted 445; after tagged 0, references 0 | | | | |
| after, 08:39:33 and again 08:50:32 | 0 | 2,294 | 73 | | |

Ledger count equalled the database count before the delete. RA-01 and F-002 probes and audits wrote no search row (logging 0, refused 0 on every run); no search URL was loaded outside the suites. The ledger reconcile verdict printed for one design's ledger alone (`db-above`, 445 against 141) is the expected single-ledger comparison; the four ledgers sum to 445.

## 5. Findings

- LOW F-001 (kit, process): the 17 Dec and 18 Dec cand/design workspaces, and with them `classic-nr.json`, were gone from the host while this run was in progress. Regenerated as above; the old SD workspace's "before" frames had to be reproduced on the final build with the reveal suppressed. No repository code.
- INFO F-002: the focus probe's 150 ms settle is shorter than hydration on the two largest CA club pages (listener attached 0.7-1.1 s after load). Real keyboard use inside that first second on a 25,000+ px page is not revealed; at 2 s settle 0 failures in 8,128 CA `.focus()` tests.
- LOW F-003 (carried from RA-01, unchanged by the final build): CA `/records/first-kick-goal?q=zzzzqx` (header-only empty-search table) at 360 and 390, light and dark: 4 rows with 40-70 px of header text cut and no shade (head cells are opaque, no body row). Equal to the injected pass; not a regression.
- INFO F-004: the left shade of pinned regions at mid and max scroll is not stable between loads of the same build (examples in section 1). Does not affect right shade, text cut, layout or edge columns.
- INFO F-005: the two `/players/<slug>` redirects in the click sample, as in the 19 Dec control.
- No finding of MED or above.

## 6. Files

Results `p6/results/`: `final-ra01-audit-*` (8 outputs + `final-ra01-audit-lines.txt`), `final-ra01-probe-shade{4,x}-{fr,ca}.txt`, `final-ra01-diff-injected-vs-final.txt`, `final-ra01-compare.txt`, `final-ra01-fit-and-weak.txt`, `final-ra01-json.tgz`;
`final-f002-summary-table.txt`, `final-f002-settle-and-hydration.txt`, `final-f002-ca-settle2000.txt`, `final-f002-json.tgz`, `final-f002-json2.tgz`; `final-pw-live-p6-{fr,ca,sd}.txt`, `final-pw-live-{fr,ca,sd}.txt`, `final-pw-classic-nr*.txt`, `final-pw-times.txt`;
`final-search-count-{before,after-suites,since,after-delete,last}.json`, `final-search-check-*.json`, `final-search-delete.json`, `final-ledger-summaries.txt`; `final-tool-and-json-sha256.txt`, `final-tools-sha256.txt`; tools added to `final-tools/` (list in the return file).
Frames `reports/ui-evidence/2026-12-19-issue388-p6-final/` (gitignored): `frames-final/`, `frames-before/`, `ra01/`. Host: `/mnt/ssd/afldb-i388-p6-kit/final-meas-20261219T0451Z/` (raw JSON, audit frames, probe shots, `pack/`, `pack2/`) and `/mnt/ssd/afldb-i388-p6-cand-20261219T0451Z/p6/out/` (suite evidence folders); kit additions `final-ra01-run.sh`, `final-f002-run.sh`, `final-pw-run.sh`, `final-run-pwc.sh`, `final-f002-*.cjs`, `final-ra01-{diff,fit}.cjs`, `final-tally-settle.cjs`.
Host state at the end: no 389x listener, no P6 server pid file, no playwright / chrome / kit process; all four final builds kept.
