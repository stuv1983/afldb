# S4v-GAP-01: non-counted first-paint captures (ISSUE-388 P6, brief 32)

Worker: afldb-worker (Sonnet), 16 Dec 2026 (host clock read 2026-12-15T17:55Z to 18:03Z). Code head `fd205ce9`. Evidence only: no product,
test, capture-spec or kit-tool file was changed. The counted capture's `navSwap` order (`site-design-capture-p6.ts:270-271`) is untouched.

## Why
The counted capture clicks the closed nav toggle before the AFLW rest-frame shot, so no frame showed the first paint (nav closed) of an AFLW
route at narrow widths. The product starts closed (`FootyRecordHeader.tsx:48` `useState(false)`, panel `hidden={!menuOpen}`).

## Method
- Tool: `issues/open/AFLDB-ISSUE-388-evidence/p6/tools/first-paint-p6.cjs` (new, ad hoc; host copy `/mnt/ssd/afldb-i388-p6-kit/first-paint-p6.cjs`).
  Built on the kit's `lib-telemetry.cjs` (run-tag header, pacer, ledger, loopback only), beta cookie, consent `declined`, the stored theme set by an
  init script (`localStorage['afldb-theme']`) and read back from `html[data-theme]`, `deviceScaleFactor 1`.
- Per frame: new context, `gotoSettled` (networkidle), `document.fonts.ready`, then a bounded wait until every `button[data-ds-toggle]` carries React's
  internal props key (hydrated), then a 700 ms settle. **No click, no key press, no scroll, no pointer move.** Then one read-only in-page state read and a
  **viewport** screenshot (`fullPage: false`).
- State read per frame: every `[aria-expanded]` (marked in-nav when inside `header, nav, [data-ds-nav], [data-ds-panel]` or carrying `data-ds-toggle`),
  every `[data-ds-panel]` (`hidden` attribute, computed `display`, client rects, `checkVisibility()`), `html` and `body` `scrollWidth` vs `clientWidth`,
  `window.scrollX/Y`, `html[data-theme]`, `[data-site-design]`, `[data-ds-page]`, the first `h1`.
- Pass per frame: status equals the instance's expected 200; stored theme equals the requested scheme; hydrated; every in-nav `aria-expanded` is `false`
  (at least one exists); no `aria-expanded="true"` anywhere; every `[data-ds-panel]` has `hidden`, is not rendered and `checkVisibility()` is false;
  `scrollWidth <= clientWidth + 0.5` on `html` and `body`; scroll is (0,0).
- Routes (one instance each, `instances.json` names): `aflw-home` `/aflw`; `aflw-clubs` `/aflw/clubs`; `aflw-club-mel` `/aflw/clubs/mel`;
  `aflw-seasons` `/aflw/seasons`; `aflw-season-2017` `/aflw/seasons/2017`; `aflw-match-2017-gf` `/aflw/matches/2017-gf-brl-ade`; `aflw-players`
  `/aflw/players`; `aflw-player-long-career` `/aflw/players/Alexandra_Anderson`; `aflw-ms-default` `/aflw/match-search` (no query);
  `aflw-venues` `/aflw/venues`. Viewports 360x780, 390x844, 760x1112; schemes light and dark. 3 designs x 10 x 3 x 2 = **180 frames**.
  No logging `/search` request exists anywhere in the set (the tool refuses a logging URL or a `q=`).
- Servers: `run.sh ... serve-designs` (three single-process loopback servers :3893 FR, :3894 SD, :3895 CA; slot budget 6, 12, 18 of 30; live free
  slots 90, 89, 88 each time, minimum 20 needed), then the tool per design in turn, then `run.sh ... stop`. Host log: `s4v-gap01-host-log.txt`.
  Wrapper: `s4v-gap01-wrapper.sh` (host scratch copy).

## Builds (final-head design builds, code `fd205ce9`)
| design | workspace | BUILD_ID |
|---|---|---|
| fr | `/mnt/ssd/afldb-i388-p6-fr-20261215T1005Z` | `4zY9dU5LZANzILzLSzwmh` |
| sd | `/mnt/ssd/afldb-i388-p6-sd-20261215T1005Z` | `Ls_XhB4a-J-87ClK_-c4C` |
| ca | `/mnt/ssd/afldb-i388-p6-ca-20261215T1005Z` | `4jnc9HSlmZ9uX4rNgsRBX` |

## Result: 180/180 pass, 0 failures
Per-frame data: `s4v-gap01-first-paint.json` (raw assertions). Summarised per design x width x scheme (10 routes each, all 36 groups identical):

| design | widths x schemes | frames pass | hydrated | in-nav `aria-expanded` all `false` | panels | page overflow |
|---|---|---|---|---|---|---|
| FR | 360, 390, 760 x light, dark | 60/60 | 60/60 | 60/60: `menu` toggle (rendered) `false` | `menu` panel `hidden`, `display:none` | 0 failures |
| SD | 360, 390, 760 x light, dark | 60/60 | 60/60 | 60/60: `more` toggle (rendered) `false`; `rail` toggle `false`, not rendered at these widths | `rail` and `more` panels `hidden`, `display:none` | 0 failures |
| CA | 360, 390, 760 x light, dark | 60/60 | 60/60 | 60/60: `tools` ("Menu") toggle (rendered) `false`; header search combobox `false` | `tools` drawer `hidden`, `display:none` | 0 failures |

- **Nav closed at first paint in every frame**: no `aria-expanded="true"` anywhere in 180 frames. The FR menu panel, the CA Tools drawer and the SD
  More panel and rail are all `hidden` and unrendered. At 360-760 the SD header "Browse" rail toggle is not rendered (the fixed bottom tab bar with
  "More" is the narrow nav); the "More" panel is closed.
- Page overflow: `html`/`body` `scrollWidth - clientWidth` is 0 in all 180 frames (max over all frames and both elements is 0).
- Theme: `html[data-theme]` equals the stored scheme in 180/180; `data-site-design` equals the build's design in 180/180; all status 200; scroll (0,0) in 180/180.
- The clipped table columns seen at the right edge (FR/SD/CA index tables) are the inside of scrollable table regions, not page overflow (page `scrollWidth`
  equals `clientWidth`), and are the same regions the counted capture already scrolls (mid and max frames).

## Telemetry
| | tagged (`afldb-issue388-p6`) | `nl_search_log` total | `app_health_events` |
|---|---|---|---|
| before, 2026-12-15T17:55:50Z | 1078 | 3372 | 68 |
| after, 2026-12-15T18:03:14Z | 1078 | 3372 | 68 |
| delta | **0** | 0 | **0** |

Windowed since 17:55:50Z: tagged 0, untagged 0 (null tag 0, other tag 0), health events 0. Ledger (`run.sh ... ledger`, ports 3891-3895): logging 0,
autocomplete 0, rscPrefetch 0. Reconcile verdict `equal` (ledger 0 = DB 0). The tool's own report: loggingLoads 0, autocomplete 0 for each design.
No row to delete; `search-delete` was not used. No 389x listener remained after `stop`; no pidfile left; ports 3100/8090 untouched.

## Sheets viewed: 48/48
Frames pulled to `reports/ui-evidence/2026-12-16-issue388-p6-s4v/first-paint/` (180 PNG, gitignored; `SHA256SUMS.txt` 180 lines; `raw/` holds the three
tool JSONs and run logs). Review sheets in `first-paint/sheets/` (`sheet-<d>-<scheme>-<W>-<n>.png`, <= 1500x770, labelled tiles; `manifest.json`).
Every one of the 48 sheets (FR 16, SD 16, CA 16: 360 x2, 390 x2, 760 x4 per design and scheme) was opened with Read and inspected.

## Findings (graded per brief 30)
No CRIT, HIGH or MED. The gap is closed: the first paint of all ten AFLW routes, in all three designs at 360, 390 and 760, light and dark, shows the nav
closed, no page-level horizontal scroll, no clipped `h1`-`h3`, caption, control or placeholder, readable dark mode, and the missing-data meaning
intact in the viewport (match 2017 GF shows "Attendance and umpires are not published by this source, so they are absent rather than recorded as zero";
seasons show "No premiership awarded"; no men's AFL label or primitive in any page body in view). Only the first viewport of each page was captured, so
anything below the fold is outside this evidence.

| ID | grade | frame(s) | element | observation | classic-equal |
|---|---|---|---|---|---|
| F-S4v-gap01-sd-01 | LOW | `sd-aflw-seasons__760x1112__light/dark` (the Compare tray is also in view on short pages at 760) | SD shell "Compare tray: Add up to two players to compare" aside | SD's shell-level player Compare tray (`CompareTray.tsx`, a sibling of `<main>`, not page body) renders on AFLW pages, offering a men's-primitive (`/players/compare`) with no AFLW add control. Already visible beside tables in the counted 1440 frames (see F-S4v-e5-01). Outside `<main>`, so not the "men's primitive in the page body" rule. | no (Classic has no tray) |
| F-S4v-gap01-ca-01 | LOW | `ca-aflw-clubs__360x780__light` vs `ca-aflw-club-mel__360x780__light` (and every width) | CA breadcrumb | Index and search routes use the mono-caps "HOME > AFLW > CLUBS" trail; detail routes (club, season, match, player) use the serif "AFLDB / AFLW / Clubs / Narrm" trail. Cosmetic inconsistency between routes of the same design. | unknown |
| F-S4v-gap01-ca-02 | INFO | `ca-aflw-club-mel__*`, `ca-aflw-player-long-career__*` | CA stat tile grid | Odd last tile is a filled blank cell (known F-S4v-ca-360-01 class), also at 390 and 760. SD shows the same empty sixth cell (plain, unshaded). | n/a |

Known items not re-raised: ISSUE-394 (CA pinned edges), F-S4v-ca-360-01/-03/-04, F-S4v-sd-360-01/-02. FR/SD/CA tables cut at the viewport's right edge are
focusable scroll regions (page overflow 0).

## Scope and disclosure
New files only (none under `src/`, `tests/`, `tools/` repo tree, `.codex/`, `.gitignore`):
`p6/tools/first-paint-p6.cjs`, `p6/results/s4v-gap01-first-paint.{md,json}`, `s4v-gap01-host-log.txt`, `s4v-gap01-wrapper.sh`; gitignored
`reports/ui-evidence/2026-12-16-issue388-p6-s4v/first-paint/**`. Host: `first-paint-p6.cjs`, `s4v-gap01.sh` and `s4v-gap01/` (logs, per-design out dirs)
under `/mnt/ssd/afldb-i388-p6-kit/`; `search-count` runs wrote their JSON under the cand workspace `p6/out/`. Nothing deleted, committed or pushed;
no `afldb_dev` write; no build.
