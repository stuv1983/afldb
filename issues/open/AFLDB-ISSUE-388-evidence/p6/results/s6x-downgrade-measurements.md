# ISSUE-388 P6 S6x: fresh measurements for the three S6a severity downgrades (brief 106, worker, 16 Dec 2026)

Measured and reported; nothing graded by ruling. Window 16 Dec 2026 00:36:46Z to 01:54:06Z (host clock). Frames: `reports/ui-evidence/2026-12-16-issue388-p6-s6x/{ph-r4,completed,sd1440}/`
(896 PNG, `SHA256SUMS.txt`, host sha256 equal to local for every file). Raw JSON and logs: `results/s6x-*`.

## 0. Setup and records
- Kit sync: host `ph-probe.cjs` 6664b46b... -> 7a306c8b... and `run.sh` 0c0270ab... -> 6ac3e5fd... (repo equal; the other 28 kit files already equal; originals kept as `*.orig-s6x` in the host kit). `bash -n`, `node --check` pass on the host.
- Builds used (no rebuild): FR `fr-20261215T2205Z` 2f38db26 `jgbDrrKG8RCUI4D63rBsx`; SD `sd-20261215T1835Z` 15662e59 `HXXcM85-BIPcO8woLoaRR`; CA `ca-20261215T1005Z` fd205ce9 `4jnc9HSlmZ9uX4rNgsRBX`.
- Source-equal proofs (`git diff --name-only <build sha> 2f38db26 -- src`): SD 15662e59: only `src/styles/designs/footy-record.css`; CA fd205ce9: only `src/styles/designs/footy-record.css` and `src/styles/designs/stats-desk.css` (the other designs' CSS, as expected).
- One server at a time (3893 FR, 3894 SD, 3895 CA), each started after a free-listener / no-chrome / no-lock check; slot budget 6 of 30, 90 free connections. Servers stopped after each step; none at the end.
- Deviation to disclose: `run.sh ph` writes to `<cand workspace>/p6/out/ph-<d>` and its ledger is the cand workspace's, which hold the brief-96 worker's FR evidence (alive). To avoid overwriting it, the same `ph-probe.cjs` command line as `run.sh ph` (served, default matrix, `--routes $(routes.cjs ph-routes p6)`, `--expect-filter=80/64/64`) was run by `s6x-step.sh` with a private output directory and a private ledger directory (`/mnt/ssd/afldb-i388-p6-kit/s6x/{out,telemetry}`). Nothing under any workspace or under `s6ar3/` was written, moved or deleted.

## 1. Telemetry
| | tagged | totalLog | totalHealth | rows 63-68 | untagged since window |
|---|---|---|---|---|---|
| before (00:36:46Z) | 1543 | 3837 | 68 (max id 68) | 6 present (63-68) | - |
| after (01:52:21Z) | 1543 | 3837 | 68 (max id 68) | 6 present | 0 (null 0, other tag 0) |
Window: tagged since T0 = 0; ledger logging = 0 (equal, verdict `equal`); autocomplete reads ledgered 18 (6 per port, non-logging); health since T0 = 0; delta 0. No logging search load was made (no `/search?q=`).

## 2. Item 3 proof: corrected `ph` in full (served, default matrix)
| design | items | header | page | filter | EXPECT-FILTER | fields font < 12 px | clearance < 4 px | `before__` frames | frames on a completed string | completedFail | exit |
|---|---|---|---|---|---|---|---|---|---|---|---|
| FR | 240 | 240/240 PASS | 20/20 | 80/80 | PASS 80/80 | 0 | 0 (min 7.89) | 96 | 96/96 (tries 1) | 0 | 0 |
| SD | 192 | 192/192 | 16/16 | 64/64 | PASS 64/64 | 0 | 0 (min 19) | 96 | 96/96 | 0 | 0 |
| CA | 192 | 192/192 | 16/16 | 64/64 | PASS 64/64 | 0 | 0 (min 35.76) | 96 | 96/96 | 0 | 0 |
Page field `f.completed` (rendered completed string, unpinned, unfocused): 20/20 FR (min margin 55), 16/16 SD (53), 16/16 CA (49.72), all PASS incl. pixel step. Only the `/aflw` loads hold an animated field, so 8 of each design's 96 frame items had an animated field to wait for (the other 88 have none). 0 notes, 0 page-level overflow, 0 theme read-back failures. Files `s6x-ph-{fr,sd,ca}.{json,txt}`.
Frames viewed: FR `before__footy-record___aflw__834__light.png` shows "Search AFLW players and clubs..." complete; CA `before__club-archive___aflw__834__light.png` shows the same complete string with about 240 px spare.

### Negative controls (non-counted; FR `/aflw`, 390 and 834, light and dark, `--no-states`; `s6x-controls.txt`, `s6x-control-*.json`)
- Baseline (unmodified probe, same narrowed matrix): exit 0; completed PASS (margin 172 at 390, 355.48 at 834); frames ok.
- (i) Never-completing placeholder: a copy of `ph-probe.cjs` (`s6x/ph-probe-ctl.cjs`, sha256 3c4aa159...; the only differences are the lib-telemetry require path and one inserted `addInitScript` that rewrites every `input[placeholder]` every 15 ms to its text plus 1 or 2 U+200B) with `S6X_CHURN=1 --tw-timeout 4000`: 4 of 4 `before__` frames NOT taken (`typewriter-not-complete`, notes 4), 4 of 4 page-field `completed` verdict FAIL `typewriter-not-complete` (waited about 4.0 s), completedFail 8, exit 4.
- (ii) Narrow field: `--inject` CSS width 96 px on `input[type=search]`: page `completed` verdict FAIL, reason `clearance<4px` in 4 of 4 (390: text 182 px in area 80 px, margin -102; 834: 216 px in 68 px, margin -148); pinned-widest rows also FAIL. Fact: the pixel step still read PASS for the clipped completed string (ink clear 8 px, extent equal to the cancel-suppressed reference), so the clearance measure is what fails a clipped completed string; the pixel check alone did not.

## 3. (b), (c) Completed placeholders, `--mode completed` on `/aflw`
Widths 360, 390, 760, 761, 834, 1440, light and dark (12 loads per design). Animated fields: the page SearchBox (named `page1`, the hero search; 5 configured strings: "Search AFLW players and clubs...", "Try Daisy Pearce...", "Try Adelaide Crows AFLW...", "Try Leading goalkickers...", "Try Most disposals in AFLW..."). The header field of every load is `NA-not-animated` (one string, 12 of 12 per design; it is measured in the served pass above). No other field animates.
| design | cases (strings completed) | pass | fail | unmeasured | min margin px | min ink clear px | min font px | completedFail |
|---|---|---|---|---|---|---|---|---|
| FR | 60 | 60 | 0 | 0 | 43 | 44 | 12 | 0 |
| SD | 60 | 60 | 0 | 0 | 48 | 49 | 12 | 0 |
| CA | 60 | 60 | 0 | 0 | 35.76 | 36 | 12 | 0 |
Per string: width vs CDP text area (cancel-button space included), margin, font, pixel verdict, one viewport shot `cmp__<design>___aflw__<w>__<scheme>__page1__s<k>.png` and a field crop `...__served.png` (`completed/{fr,sd,ca}/`, 120 each). Original evidence cases: CA 834 light, strings s0-s4 (`cmp__club-archive___aflw__834__light__page1__s{0..4}.png`) widths 265/408/422/395/249 px in an area of 566.97 px (margins 301.97/158.97/144.97/171.97/317.97); the corrected `before__club-archive___aflw__834__light.png` and FR `before__footy-record___aflw__834__{light,dark}.png` (and the FR cmp 834 frames) show the full string. Findings of record for the frame names: F-S4v-ca-wide-v33-1, F-S4v-fr-wide-v24-1. Files `s6x-completed-{fr,sd,ca}.{json,txt}`.

## 4. (a) Stats Desk 1440 tables (SD 15662e59, 1440 x 900, light and dark)
All 98 route-scheme items measured (47 P6 instances + 2 P5 pages, each in 2 schemes; 3 redirect instances `*-past-end` skipped: noCapture). 148 regions on the P6 instances (74 per scheme); full list with both numbers: `s6x-sd1440-regions.md`.
- Overflowing at 1440 (scrollWidth/clientWidth): `/aflw/players` 986/866, `/aflw/players?club=mel&games_min=50` 985/866, `/aflw/players?games_min=100&games_max=10` 986/866, `/aflw/match-search` 933/866, `/aflw/match-search?outcome=decided&margin_max=5` 981/866, `/aflw/match-search?margin_min=50&margin_max=10` 933/866: 6 regions x 2 schemes = 12; the other 136 region reads fit (866/866; privacy cookies 734/734). Range to scroll: 67-120 px.
- (i) Columns: players table 9 (Player, Clubs, Span, Games, Goals, Disposals, Marks, Tackles, Prem); match-search table 8 (Date, Season, Round, Home, Score, Away, Margin, Venue). Region: `role="region"`, `tabindex="0"`, accessible name by `aria-label` ("AFLW players, career totals", "AFLW match search results"), 12/12; focus lands and `:focus-visible` true. Keyboard: ArrowRight first press +40 px, reaches scrollLeft = max in 2-3 presses, 12/12; **End does not scroll the region (scrollLeft stays 0), 0/12**. Pointer: horizontal wheel reaches max 12/12; Shift+wheel reaches max 12/12. At max, last column header and first-row last cell lie wholly inside the region client box 12/12 (at start the last column is not wholly inside the region: 0/12, i.e. cut off).
- (ii) Identity (th scope=row, plus its head cell): first and middle body row at start, mid and max: whole, text not clipped, sticky, `elementFromPoint` at the centre returns the cell or a descendant: 108/108 (72 body-cell reads + 36 head reads on the first row). Pinned cell left = region left (0 px) at every position. 36 further head-cell reads on the middle-row pass were not hit-testable (head off-screen once the middle row is revealed); that head cell is the same cell measured on the first-row pass.
- (iii) Compare tray (`aside[data-ds-compare-tray]`, `CompareTray.tsx`): present on all 98 items (94 P6, 4 P5); `position: static`, grid area `tray`, 260 px wide at x 1180-1440 (page y 64), the table region ends at x 1140: gap 40 px, overlap area 0 for all 148 regions and for the 25-point hit grid over each overflowing region (tray 0, region 25, other 0). The tray is a plain aside: no disclosure control, so it does not open or expand; a click on its title changes nothing (0 of 12 P6 and 0 of 8 P5). With two stored ids (`localStorage afldb-compare`) it lists "Player #2604 / #10244", a link and a Clear button; Tab leaves the tray forward (to footer links) and Shift+Tab from the first control leaves it backward in 12/12 P6 and 8/8 P5; Escape leaves focus on the control and the tray rect unchanged. P5 on the same build: `/players` 866/866, `/players?name=smith` 866/866, `/match-search?search=1&season_min=2000&season_max=2005&margin_max=10` 866/866 (fit, no scroll), `/match-search` no table; the tray has the same geometry and behaviour on those pages as on the P6 pages. The tray is `static`, so on a tall page it scrolls away with its column (its text sits at the top of a 2288-2584 px tall column).
- Other facts: route-level 404 and unmatched pages (5 instances, both schemes) return `documentElement.dataset.theme` null (ISSUE-401 class); all 98 statuses as expected; document-level horizontal overflow `doc.over` false on all 98 items.
- Frames (`sd1440/p6/`, `sd1440/p5/`): `sd1440__<route>__r0__<scheme>__{start,mid,max}.png` for the 12 overflowing region reads (36 frames) plus `sd1440__<route>__<scheme>__tray-open.png` (12 P6, 8 P5). Files `s6x-sd1440*.{json,txt}`, `s6x-sd1440-analysis.json`, `s6x-sd1440-p5-analysis.json`.
- Disclosure: the main SD run used the script version before `--extra/--tray-all` were added (additive flags, default off); the P5 pass used the final version (`s6x-adhoc-sd1440.cjs`, host sha256 7fdeb4eb...).

## 5. Scripts written (all ad hoc, results folder `s6x-adhoc-*`; host `/mnt/ssd/afldb-i388-p6-kit/s6x/`)
`s6x-step.sh`, `s6x-census.cjs` (read-only SELECTs), `s6x-make-ctl.cjs`, `s6x-sd1440.cjs`, local analysers. Host sha256 in `s6x-host-sha256.txt`.

## 6. Secret scan
`postgres://`, `password`, `token`, `secret`: none in `s6x-*` outputs (the words cookie/secret occur only in script comments, a table-heading string "Cookie(s)" from the privacy page and in the brief-102 file); `admin@afldb.com` is the public footer contact address read from the page; no IP other than 127.0.0.1.
