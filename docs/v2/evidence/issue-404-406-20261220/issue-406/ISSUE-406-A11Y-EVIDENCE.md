<!-- DOC: ISSUE-406 keyboard focus not obscured by sticky or fixed page chrome: root cause, fix, before/after probe results (21 Dec 2026) -->
<!-- Soft size threshold: 500 LOC. -->
# ISSUE-406: keyboard focus under sticky and fixed page chrome (WCAG 2.2 SC 2.4.11)

(Archived 21 Dec 2026: the PNG images and `.tgz` raw results of this run are not in the repository; they are in `D:\afldb-retained\issue404-406-20261221\ui-evidence-part1-20261221.tgz`, listed with per-file SHA-256 in `ui-evidence-part1-files.sha256`, see `../README.md` section 5. The extracted text and JSON stay here.)

Run: ISSUE-404/406 (20-21 Dec 2026), worker W-A11Y. Base `e042beca`. Candidate = base plus `src/styles/globals.css` and one test
(`tests/site-design.test.ts`). Raw results: `results/raw-results-20261220.tgz`; full tables: `results/before-after-summary.txt`;
images: `frames/`; tools: `tools/`. Host: DEV host, workspace `/mnt/ssd/afldb-i404-a11y-20261220T1655/` (isolated loopback
builds, one process each at `AFLDB_POOL_MAX=3`; the served DEV release and `afldb_dev` were only read).

## Root cause

1. Classic `.site-header` is `position: sticky` (55 px at 640 and narrower, 59 px above) and Classic's `.tab-bar` is
   `position: fixed` (53 px) at 640 px and narrower. The stylesheet set no `scroll-padding` on the root. A browser treats
   the whole viewport as the visible region, so a control Tab moved to just under the header, or just above the viewport
   edge where the bar sits, counted as "in view" and the page was not scrolled. Measured on the base: the focused control
   was wholly covered (`elementFromPoint` on a 6 x 4 grid of its box never reaches it).
2. The existing `scroll-margin-top: var(--anchor-offset)` on `.anchor` and `details.table-details` only helps `#fragment`
   jumps and `scrollIntoView`; the focus reveal for sticky or fixed bars (`PinnedFocusReveal.tsx`) only runs in a design,
   only after hydration, and only looks for `position: fixed`.
3. The three designs: Footy Record and Club Archive have no sticky or fixed page chrome (nothing to cover focus).
   Stats Desk has a fixed bottom tab bar at 760 px and narrower, which its reveal island clears only after hydration.

## Fix (src/styles/globals.css only, no TS)

- `html:has(.site-header) { scroll-padding-top: var(--anchor-offset) }` (5rem; the header is never taller than 59 px at
  320 to 1440, measured, so it always clears, and the rem value grows with a text-only zoom).
- `html:has(.site-header) :is(details.table-details, .anchor) { scroll-margin-top: 0 }`: padding adds to margin, so the
  two existing anchor offsets are zeroed under the same scope. Anchor landing position is unchanged (table below).
- In the 640 px block: `html:has(.tab-bar) { scroll-padding-bottom: calc(3.3125rem + env(safe-area-inset-bottom, 0px)) }`
  (53 px at default size; in rem because the bar measured 74 px at a 200 % text-only zoom).
- `@media (max-width: 760px) { html:has(.ds-sd-tabs) { scroll-padding-bottom: calc(3.5rem + env(...)) } }`: Stats Desk's bar,
  the same declaration for the same reason; a design file cannot style the root (frame rules), so it lives here.
- Not done, on purpose (S0-07): no container `scroll-padding` (it re-scrolls every Tab inside a pinned column), no
  `scroll-behavior`, the Classic `scroll-margin-inline-start: 9.5rem` pinned convention untouched, `PinnedFocusReveal.tsx`
  untouched. Scoped by `:has(...)`, so a design public page (no `.site-header`) is not changed except Stats Desk's bar rule.

## Before and after (Chromium 151.0.7922.34 only; light; Tab forward and Shift+Tab reverse, 30 steps each, 17 routes)

"Chrome-obscured" = Tab steps where the focused control was covered, wholly or partly, by the sticky header or fixed bar.

| Design | Width | Base fwd / rev | Candidate fwd / rev |
|---|---|---|---|
| Classic | 360 | 55 / 45 | 0 / 0 |
| Classic | 390 | 55 / 46 | 0 / 0 |
| Classic | 430 | 63 / 48 | 0 / 0 |
| Classic | 768 | 0 / 66 | 0 / 0 |
| Classic | 1024 | 0 / 60 | 0 / 0 |
| Classic | 1440 | 0 / 54 | 0 / 0 |
| Classic dark | 390, 1440 | 55 / 46 and 0 / 54 | 0 / 0 and 0 / 0 |
| Footy Record | 360, 390, 768, 1440, light and dark | 0 / 0 | 0 / 0 (no chrome) |
| Club Archive | 360, 390, 768, 1440, light and dark | 0 / 0 | 0 / 0 (no chrome) |
| Stats Desk | 360 and 390 | 5 / 0 | 1 / 0 |
| Stats Desk | 768, 1440 | 0 / 0 | 0 / 0 |
| Stats Desk, scripts blocked (pure CSS), 390 | | 51 / 3 | 1 / 1 |

The remaining Stats Desk step is a 897 px tall focusable scroll region (`/clubs`) whose top is visible and whose lower
quarter is under the bar: partly covered, never wholly hidden (SC 2.4.11 Minimum requires not entirely hidden).
Wholly covered after the change: 0 in every design and width.

Frames (`frames/`): `base-classic-players-390-fwd.png` (David Mundy hidden under the tab bar) against
`cand-classic-players-390-fwd.png` (focus ring visible mid-screen); `...-390-rev.png` (Leigh Matthews under the header
against visible); the same for `player` and 1440 reverse; Stats Desk with scripts blocked, `base-stats-desk-nojs-*` against
`cand-stats-desk-nojs-*`. Where the control would have been covered the browser now scrolls it to the middle of the padded
viewport (Chromium "center if needed"), not to the nearest edge.

## Other acceptance points

- Anchors and skip link (Classic, 390 and 1440, 17 routes): `.anchor` and `details.table-details` targets land at the same
  place, 79.5 to 80.1 px below the top, base and candidate (`#round-1..3`, `#players`, `#by-club`, `#by-decade`, `#results`).
  The skip link to `#main` differs on all 34 Classic rows by design: base scrolled the page 75 px (95 at 1440) so `main`'s top sat
  at viewport 0, under the 55 to 59 px header; the candidate leaves `main` at its natural top (75 px) with the page unscrolled,
  so the target is not covered. Footy Record, Stats Desk, Club Archive: 0 differences.
- Pinned tables (Tab through every overflowing table region, 390 and 768, `/players`, `/clubs/<club>`, `/seasons/2019`,
  `/aflw/seasons/2017`): 47 regions across four designs, 1,161 Tab steps; horizontal scroll moves identical base and
  candidate in 47 of 47 (3 moves in 56 steps on `/players`: no re-scroll on every Tab). Classic at 390: wholly covered
  base 12 (`/players` 7, `/aflw/seasons/2017` 5), candidate 0; every one was the tab bar, none the pinned column.
- Nested scrollers: Classic expanded-table overlay (`/coaches`, 390 and 1440, 20 Tab steps) and the nav sheet (390): wholly or partly
  covered 0, page moved 0, base and candidate alike. Footy Record's menu at 1440 and Stats Desk's sheet at 390: 0 covered and
  identical. Footy Record and Club Archive mobile menus were not probed (no sticky or fixed chrome there; gap below).
- Pointer and touch (34 pages per design): wheel scroll 300 px identical on all, a click on a button moves the page identically,
  emulated touch drag lands within fling noise of base (base-vs-base spread about 55 px; Stats Desk 81 px at one page), computed
  `scroll-behavior` is `auto` on every page, base and candidate. Focus is not stolen: no `focus()` call is added, and a click
  did not move the page differently.
- Reduced motion: no `scroll-behavior` anywhere in `src/styles` (the contract test asserts it) and computed `scroll-behavior` is
  `auto` on every page probed; the change adds no animation or transition. `prefers-reduced-motion` itself was not emulated in
  the browser (nothing in the change keys on it).
- Zoom and reflow (Classic): header 55 px at 320, 360, 390; 59 px at 641 to 1440; 55 and 59 px at a 200 % text-only zoom (root 32 px);
  no horizontal overflow on `/` at 320; scroll padding top 80 px (160 px at 32 px root) clears every header height measured. The
  tab bar grows to 74 px at 200 % text-only zoom, hence the rem bottom value. A 200 % browser zoom of a 1440 window is 720 CSS px
  (header measured at 700 and 720; keyboard matrix at 768) and 400 % of 1280 is 320 CSS px (header measured; the Tab matrix
  starts at 360). Tab passes at 320 and 720 exactly were not run.
- Error boundary (a fault server whose database port is closed, Classic): 500 page, 24 and 32 Tab steps, 0 covered, base and candidate.
  Not-found page: in every matrix (`/no-such-page-406`, HTTP 404), 0 covered.
- Appearance: masked first-viewport screenshots (placeholder and caret hidden), base against candidate, light at 360 or 390 to
  1440 and dark at 390 and 1440, four designs, 136 + 102 + 102 + 102 pairs. 0 differences in Footy Record; 4 in Classic and 14 in
  Stats Desk and 2 in Club Archive, all explained: `/` and `/aflw` show a randomly chosen matchup per build (page text differs:
  "Brisbane Lions v Hawthorn" against "Hawthorn v Brisbane Lions"), and the rest are 3 to 24 pixel antialiasing speckle of the
  same size as base-against-base (a same-build re-capture differs by up to 15 px; Club Archive `/players` 360 differed only
  against the first, cold, base capture and equals candidate on three later captures). The CSS delta contains no property
  that paints.

## F-002-INFO verdict (Club Archive hydration window): not the same cause, not resolvable in CSS, remains INFO

The failing case is horizontal: a control under a sticky pinned cell inside a scrolling table, before the reveal island hydrates
(it attached 0.7 to 1.1 s after load on the large pages). It is the same browser rule ("covered by a sticky cell still counts as
visible") but on a different axis and scroller; the page-level scroll-padding does not touch it. Pre-hydration (scripts
blocked) on the base Club Archive build: 20 of 186 and 25 of 360 sampled `.focus()` calls end under a pinned header cell.
The reviewer's CSS candidate, `scroll-margin-inline-start` on non-pinned cell controls (as Classic `/players` does), was tried
by injecting it on the same build, with and without `display: inline-block`: identical 20 and 25 failures. It does not move
focus scrolling in Chromium (the same finding as ISSUE-396 F-501 for Classic). A container `scroll-padding-inline-start` is
rejected for the reason recorded in `globals.css`. Closing the window needs script (an inline attach), which is outside this
scope. Recorded as INFO, unchanged.

## Coverage achieved and gaps (honest)

- Engine: Chromium 151.0.7922.34 (Playwright chromium-1234) only. Firefox and WebKit are not installed on the DEV host and were
  not installed (a host change beyond the workspace); not covered. Whether each engine applies root `scroll-padding` to focus
  scrolling is therefore shown for Chromium only (spec-defined; Safari and Firefox both implement it for focus).
- Tab and Shift+Tab, 17 routes (Home, Players, a player, Clubs, a club, a season, a match, Search form, Match search, Draft, Records,
  a record category, Hall of Fame, Grid Solver (public on this DEV build, reachable), AFLW home, an AFLW season, not-found):
  Classic at 360, 390, 430, 768, 1024, 1440 light plus 390 and 1440 dark; each design at 360, 390, 768, 1440 light plus 390 and 1440
  dark. Not run: 430, 1024 for the three designs; dark at the other widths (geometry does not depend on theme).
- `/search?q=...` (a result page) was NOT loaded: a result render writes a telemetry row, a write to `afldb_dev`. The Search form,
  Match search and the AFLW search pages were covered. Error page: Classic only. Each probe walks at most 30 steps per direction.
- Not probed: Safari iOS home-indicator inset (`env()` is in the CSS; no device), real touch hardware, assistive technology,
  Footy Record and Club Archive mobile menus, admin pages (Classic `.admin-nav` is a second sticky bar under the header at
  `top: var(--header-h)`; the new 5rem padding clears the header only, so admin focus under that bar is an open, separate item).
