# ISSUE-406 residuals (public Classic Firefox, public sideways tables) and automated accessibility — cycle 23 Dec 2026 (b), Stream A

Branch `claude/c23b-406` from `origin/main` `79c755ae`. Owner instruction 23 Dec 2026 (b) section 6 approves remediation of
the remaining reproducible public Firefox and horizontal-table keyboard focus defects, and automated accessibility
coverage with a development-only dependency.

## 0. Visual Evidence declaration (CLAUDE.md section 15)

Timing, stated exactly: the focus-reveal code was drafted in the working tree first; this declaration was written and
committed (`e70325c3`) before that code was committed (`f66996af`), built or measured. The pass criteria below were
fixed before any before/after measurement was taken.

- **Change proposed:** no CSS, no markup, no visible styling change. Classic pages get the shared keyboard-focus reveal
  (`usePinnedFocusReveal`, already used by the designs, Classic `/players` and the admin shell) with a new scope,
  `CLASSIC_FOCUS_SCOPE`, run as a hook inside the existing `TabBar` client component (Classic chrome only; no new
  element, so the Classic `<body>` children and React tree ids are unchanged):
  - listens on `body`, ignoring focus inside `.admin-shell` (its own scope) and `.ds-root` (the design scope);
  - region rule on `.table-wrap:not(.players-pin)` (public sideways tables; `/players` keeps its own island);
  - edge rule only (`fixedBarEdges`, the admin G-1 rule), as for the admin shell: a fixed bar (390 px tab bar,
    consent banner) or the sticky `.site-header` (new optional `stickyBars` selector) over the focused control's top
    or bottom ring edge scrolls the page just clear. Controls inside sticky/fixed chrome and boxes taller than half
    the viewport are left to the browser (unchanged A2/A1 rules).
  - The design, `/players` and admin scopes are unchanged (no new field set on them).
- **Target viewports:** Classic 320x800, 390x800, 1024x800, 1440x800; the three designs 390x800 and 1440x800 (no-change
  control). Engines: Chromium and Firefox (repo Playwright 1.62.1, private browsers on streamanator); Windows Firefox at
  390 (repo Playwright on the workstation through an SSH tunnel to the isolated build). WebKit, if run, is emulation
  only and proves nothing about Safari.
- **Screens and states:** signed out, consent declined, light theme: `/`, `/players`, `/seasons/2026`, `/seasons/2019`,
  `/clubs/footscray`, `/draft`, a match page, a player profile and a records category (the last three discovered from
  list pages); Tab and Shift+Tab walks of up to 60 steps from the top. Admin (synthetic super admin, private
  database): `/admin/settings`, `/admin`, `/admin/nl-search`, forward and reverse, Firefox 390 (Linux and Windows) and
  Chromium 390, to show the admin fix is unchanged.
- **Reference:** the same isolated build of `79c755ae` without the change, measured the same way, per design.
- **Pass criteria:**
  1. Firefox public Classic: content steps whose box or focus ring is partly under fixed/sticky chrome go to **0** at
     every width and in both directions, except boxes the declared rules leave to the browser (taller than half the
     viewport), each listed.
  2. Chromium public Classic: table-cell steps partly clipped by their own scrolling `.table-wrap` go to **0**.
  3. No regression: wholly covered, partly covered, clipped and centre-off-screen counts not higher on any route x width
     x direction x engine; the designs' counts unchanged; the admin counts unchanged.
  4. Screenshots of representative before/after steps viewed (Read), not inferred.
  5. Windows Firefox 390 `/admin/settings` forward and reverse: 0 partly covered steps.
- **Not in scope:** real Safari (no hardware), assistive technology, touch hardware, any design CSS.

- **Amendment A1 (visible Classic changes for three axe findings).** Timing, stated exactly: written after the base axe
  run (section 3). The edits were drafted in the working tree before this text; it is committed before them, and
  before they were built or measured. Findings on base Classic (every route, both widths):
  `color-contrast` (light only; one pair, `--text-faint` #746c61 on `--bg` #e8e3d8 at 4.04:1, 466 nodes),
  `link-in-text-block` (both themes; inline links in running text told apart by colour alone, 110 nodes) and
  `scrollable-region-focusable` (390 px; the Career & Biography `.table-wrap` on a player profile, no focusable
  content). Changes:
  1. `--text-faint` light becomes #6a6257 (4.69:1 on `--bg`, 5.14:1 on `--bg-raised`); still lighter than
     `--text-muted`. Dark theme unchanged (it passes).
  2. Links inside running text are underlined (1 px, offset 0.15em): `main:not(.ds-main) p a`,
     `main:not(.ds-main) .ruled-list li a`, `main:not(.ds-main) .breadcrumbs a`, `body > .site-footer a`. Classic and
     staff pages only; a design's main is `.ds-main` and its footer is inside `.ds-root`. Navigation, cards,
     table-cell links and tabs are unchanged.
  3. The Career & Biography `.table-wrap` gets `tabIndex=0 role=region aria-label="Career and biography"`: one more
     tab stop in Chromium (Firefox already stops there), with the global focus ring.
  - **Viewports/screens:** the axe routes (section 3) at 1440x900 and 390x844, light and dark; screenshots of `/`
    (footer), a player profile (honours, breadcrumbs, Career region) and `/players` (section note) before and after,
    viewed.
  - **Pass criteria (added):** 6. axe on the fixed Classic build: 0 WCAG A/AA violations on every route x theme x
    width. 7. Keyboard-walk criteria 1-3 still hold, the extra Career tab stop counted as a new step.

- **Amendment A2 (whole-pixel edge scroll).** Timing, stated exactly: found in the after-measurement of build `f2`
  (`36a391d4`); the one-line change was drafted in the working tree before this text, which is committed before it is
  built or measured. Finding: Chromium 390 still showed 40 forward steps whose focus ring overlapped the tab bar. The
  edge rule had run (each box moved up 4 px), but `fixedBarDelta` asked for 4.15 px and Chromium applied 4, leaving the
  ring's outer edge 0.15 px under the bar (`bar-check.cjs`: box bottom 743.16, ring edge 747.16, bar top 747).
  Change: `revealEdgesPastFixedBars` scrolls by the delta rounded away from zero to whole pixels. Shared by the admin
  and Classic scopes (at most 1 px more scroll); the centre rule and the design scope are unchanged. No visible change
  beyond that pixel. Pass criteria unchanged; re-measured on build `f3`.

- **Amendment A3 (Club Archive axe findings; tab bar "More" `aria-controls`).** Coordinator direction 23 Dec (b), under
  owner section 6 ("fix confirmed scoped accessibility defects"); supersedes this declaration's "Not in scope: any design
  CSS" for these two Club Archive findings only. Timing, stated exactly: written after the design axe runs (section 3)
  and committed before the code commit, build or measurement of the changes below. Club Archive's stored readiness is not touched.
  Changes:
  1. `src/styles/designs/club-archive.css`, dark `--ds-ca-rule` #8a7a5c -> #8f7f60, in both dark token blocks (system
     preference and stored choice; same hue, about 3.5 % lighter). The search submit button (`.ds-ca-enquiry`,
     `--bg` text on this token) goes from 4.35:1 to 4.66:1. The same token fills four more controls with `--bg` text
     (current switch link, current sort link, the empty-state button, an AFLW fill), all of which get the same gain,
     and draws Club Archive's dark rules and borders, which become a shade lighter. Light theme unchanged.
  2. Same file, one selector added to the existing F-R3l-ca-01 underline rule: a table-cell link directly followed by
     an era label (`.ds-table td > a:has(+ .ds-ca-era)`; the club page's premiership players, best and fairest and Hall
     of Fame cells, and a draft-year club cell). Those links sit in running text ("Don Ross · Footscray") and are now
     underlined (1 px, offset 2 px, as the rule's other links); every other table link is unchanged.
  3. `src/components/SiteNav.tsx`, the tab bar "More" button: `aria-controls` is set only while the sheet is open (the
     sheet is not rendered while closed). No visible change.
  - **Viewports/screens:** Club Archive `/clubs/footscray` premiership players at 1440x900 and 390x844, light and dark;
    `/search?q=Marcus%20Bontempelli` dark at 1440 (the submit button); before (`f3`) and after captures, viewed.
  - **Pass criteria (added):** 8. axe: Club Archive 40/40 pass; Classic, Footy Record and Stats Desk stay 40/40.
    9. Club Archive keyboard walks identical to `f3` in every route x width cell, both engines. 10. The tab bar "More"
    button carries `aria-controls` only while expanded, and the axe needs-review `aria-valid-attr-value` result for it
    disappears at 390.
  - **Not changed (listed, section 3):** best-practice `landmark-unique` in the three designs (a unique label on several
    regions per design, in several components each: not a one-line change).

- **Amendment A4 (review RA round 1: RA-01..RA-05, RA-08..RA-10).** Coordinator direction 23 Dec (b), after review RA of
  `2f37c5b5` (MERGE-WITH-FIXES). Timing, stated exactly: written after review RA and committed before the code commit, build or
  measurement of the changes below. The tested tree is this branch merged with `origin/main` `0c03e241` (normal merge commit).
  Changes:
  1. **RA-01** `src/styles/globals.css`, the A1 inline-link underline rule: `main:not(.ds-main) p a` becomes
     `main:not(.ds-main) p a:not(.btn)`. The link-buttons inside a paragraph lose the underline A1 gave them and get
     their base look back: the profile's "View all N matches ->", the not-found and error pages, and 4 admin primary
     buttons. No other link changes.
  2. **RA-08** same file, `--text-faint`: light #6a6257 -> #61594f, dark #85827b -> #8a8780 (both dark blocks). Both
     themes then pass 4.5:1 on all four surfaces (light: `--bg` 5.38, `--bg-raised` 5.89, `--bg-subtle` 4.85,
     `--bg-hover` 4.54; dark 5.53 / 5.01 / 5.19 / 4.57). Faint text does sit on those surfaces: the draft group rows'
     counts and the per-table filter help (`--bg-subtle`), and any faint text in a hovered table row (`--bg-hover`).
     Visible: light faint labels slightly darker, and now close to `--text-muted` (5.38 vs 5.50 on `--bg`); dark faint
     labels slightly lighter. Designs set their own token and are unchanged.
  3. **RA-02** `PinnedFocusReveal.tsx`, `revealEdgesPastFixedBars`: up to 3 passes, re-reading the box each pass. A bar
     already cleared is not probed again, and the rule stops if the direction would reverse (the room between the bars
     is smaller than the box). For stacked bars: the unanswered consent banner sits on top of the 390 px tab bar.
  4. **RA-03** same function: the ancestor guard skips only a fixed ancestor or a sticky one stuck on the block axis
     (`top` or `bottom` not `auto`). A link in a left-only pinned cell (the `/players` name column, a design's pinned
     name column) moves with page scroll and is now cleared past fixed bars. The admin rail (`top: var(--header-h)`), the
     sticky header and sticky table heads are still skipped.
  5. **RA-04** `DESIGN_FOCUS_SCOPE` gains `fixedBarEdges: true` (the same edge rule; no `stickyBars`). This is for Stats
     Desk's fixed tab bar `.ds-sd-tabs`, where Firefox leaves `/draft` cards 50-75 % under the bar and both engines leave
     focus rings partly under it. The design centre rule is kept. In the other two designs it only acts on a fixed
     element (the consent banner).
  6. **RA-05/RA-09/RA-10**: `playwright.a11y.config.ts` refuses a base URL whose host is not loopback, and the spec
     aborts `/api/health-event`. `npm run test:a11y` and a `docs/testing.md` entry. A behavioural test of the scope's
     `exclude`. No visible change.
  7. Evidence tooling: `tools/a-probe.cjs` counts a target in a left-only pinned cell (RA-03). Base is re-measured with
     the same probe, so before and after compare like with like.
  - **Viewports/screens:**
    - Classic walks: 320/390/1024/1440, Chromium and Firefox, consent declined AND unanswered, base `79c755ae` vs the
      merged fix, the same probe.
    - Design walks (Footy Record, Stats Desk, Club Archive): 390/1440, both engines, base vs fix.
    - Windows Firefox 390: public routes, and admin including `/admin/settings`.
    - axe on all four designs.
    - Captures, before and after, viewed: the profile "View all" button (1440, 390); faint text on the `/draft` group
      rows and in the footer, light and dark; the banner-open Chromium `/` 390 "Players" step; a Stats Desk `/draft`
      card at 390 in Firefox.
  - **Pass criteria (added):**
    11. No route x width cell rises, base -> fix, for wholly covered, partly under chrome or cell clipped, in either
        consent state, on Classic and in the designs.
    12. axe passes 40/40 for all four designs on the merged tree.
    13. With the banner unanswered, Chromium 390 `/` "Players" is visible.
    14. `/players` pinned-name steps under the tab bar: 0 with consent declined.
    15. The "View all" button computes `text-decoration-line: none`.
    16. The faint token passes 4.5:1 on the four surfaces (unit test).

- **Amendment A5 (the edge rule also probes the box's centre).** Timing, stated exactly: found in the A4 after-measurement
  (build `f5`, `e599a6c1`, consent unanswered) and committed before the code commit, build or measurement.
  - **Finding.** With the banner unanswered at 390, a box can sit wholly or mostly under the banner while both edge
    probes miss it. The banner ends at 744 px and the tab bar starts at 747 px, so the lower probe lands in the 3 px gap
    between them and finds the box itself, and the upper probe lands above the banner. Measured on `f5`:
    - the player profile's Career region (220 px), wholly covered, in both engines;
    - Firefox `/clubs/footscray` steps 22 and 53 (291 px and 254 px regions, 25 % visible). These are review RA-02's
      Firefox cases, which A4's re-check alone does not reach.
  - **Change.** In `PinnedFocusReveal.tsx`, `edgeBarDelta` also probes the box's vertical centre, after the two edges.
    The rule still acts only for boxes up to half the viewport, so the tall-region limit (amendment A1) is unchanged.
    It is shared by the Classic, admin and design scopes. The design scope already has the centre rule.
  - **Pass criteria.** As A4 (11-16), re-measured on build `f6`. In addition, 17: with the banner unanswered at 390x800,
    the Career region is not wholly covered, and Firefox `/clubs/footscray` steps 22 and 53 are clear.

## 1. Before (isolated build of `79c755ae`)

Build `base-classic-b0` (`AFLDB_SITE_DESIGN=classic`, production `next build`, standalone server on loopback) over a
private copy of the rebuilt database (`afldb_v2_aapp_test`, cluster on 55860; rebuild validation 91 checks PASSED).
Probe `tools/a-probe.cjs`: per route, from the top, up to 60 Tab (forward) or Shift+Tab (reverse) presses; after each,
the focused box and its 2 px + 2 px focus ring (probed 4 px past the box) are tested against every fixed or sticky
element above it in z-order, against its own scrolling ancestor, and for whether its centre is on screen. Signed out,
consent declined, light theme. Routes: `/`, `/players`, `/seasons/2026`, `/seasons/2019`, `/clubs/footscray`, `/draft`,
`/matches/16623`, `/players/scott-pendlebury-11797`, `/records/most-games`. Results: `results/b0-*.json`,
`results/b0w-*.json` (320/1024), `results-win/wb0-*.json` (Windows).

Steps per route x width x direction are in the JSON (`summary`); totals per engine x width x direction:

| engine (host) | width dir | steps | wholly covered | partly under chrome | table cell clipped | other clipped | centre off-screen |
|---|---|---|---|---|---|---|---|
| Chromium 151 (Linux) | 390 fwd | 511 | 3 | 49 | 15 | 0 | 11 |
| | 390 rev | 511 | 0 | 0 | 0 | 1 | 1 |
| | 1440 fwd / rev | 519 / 519 | 0 | 0 | 0 | 0 | 0 |
| | 320 fwd | 511 | 1 | 55 | 12 | 1 | 11 |
| | 320 rev | 511 | 0 | 0 | 5 | 2 | 1 |
| | 1024 fwd / rev | 519 / 519 | 0 | 0 | 0 | 0 | 0 |
| Firefox 153 (Linux) | 390 fwd | 508 | 0 | 16 | 16 | 1 | 12 |
| | 390 rev | 476 | 0 | 8 | 1 | 0 | 0 |
| | 1440 fwd | 506 | 0 | 0 | 0 | 0 | 6 |
| | 1440 rev | 488 | 0 | 9 | 0 | 0 | 0 |
| | 320 fwd | 508 | 1 | 22 | 10 | 1 | 13 |
| | 320 rev | 476 | 0 | 7 | 4 | 0 | 1 |
| | 1024 fwd | 506 | 0 | 0 | 0 | 0 | 8 |
| | 1024 rev | 488 | 0 | 9 | 0 | 0 | 0 |
| Firefox 153 (Windows 11, tunnel) | 390 fwd | 388 | 0 | 15 | 16 | 1 | 10 |
| | 390 rev | 356 | 0 | 8 | 2 | 0 | 0 |
| Firefox 153 (Windows), admin | 390 fwd / rev | 116 / 116 | 0 | 0 | 0 | 0 | 0 |

(Windows public walks cover 7 routes: `/`, `/players`, `/seasons/2026`, `/clubs/footscray`, `/draft`, the match and
the player; admin walks `/admin/settings`, `/admin`, `/admin/nl-search` as the synthetic super admin.)

Mechanisms seen (per-step detail: `tools/a-summ.cjs <json> --detail`):
- **Firefox does not scroll** for a control already inside the raw viewport, so a `/draft` card or a season "Ladder
  after Round N" summary sits 6-18 px under the 390 px tab bar (forward), and on Shift+Tab a card sits under the sticky
  `.site-header` (390 and 1024/1440 reverse: the 9 desktop steps).
- **Table cells left partly scrolled out** of their `.table-wrap` (both engines): `/clubs/footscray` venue and opponent
  links, match and player-profile sort buttons and club links.
- **Chromium scroll-padding** puts the box bottom exactly at the tab-bar top, so only the focus ring is under the bar
  (most of the 49 at 390 are ring-only; 3 controls wholly covered at 390 forward).
- **Tall scroll-region tab stops** (Firefox only; a `.table-wrap` that is itself a tab stop, 840-1110 px tall): partly
  under the bar by design of the declared half-viewport rule; listed, not counted against criterion 1.
- **Not tables:** home `.try-chips` (a horizontal chip scroller) clips its first or last chip. Out of scope (section 4).

## 2. Change and after (isolated build of `7b1ffb87`, `fix-classic-f3`)

Change: section 0 (`CLASSIC_FOCUS_SCOPE`, `f66996af`; amendment A2 whole-pixel edge scroll, `7b1ffb87`) and amendment
A1 (`405f79a6`, section 3). Same database, routes, probe and settings as section 1. Build `f2` (`36a391d4`, without
A2) is kept as the intermediate measurement that found A2: Chromium 390 partly under chrome 49 -> 40, Firefox as f3.

Totals per engine x width x direction, **before -> after**:

| engine (host) | width dir | steps | wholly covered | partly under chrome | table cell clipped | other clipped | centre off-screen |
|---|---|---|---|---|---|---|---|
| Chromium 151 (Linux) | 390 fwd | 511 | 3 -> 0 | 49 -> 0 | 15 -> 0 | 0 | 11 -> 0 |
| | 390 rev | 511 | 0 | 0 | 0 | 1 -> 1 | 1 -> 1 |
| | 1440 fwd / rev | 519 / 519 | 0 | 0 | 0 | 0 | 0 |
| | 320 fwd | 511 | 1 -> 0 | 55 -> 0 | 12 -> 0 | 1 -> 1 | 11 -> 1 |
| | 320 rev | 511 | 0 | 0 | 5 -> 0 | 2 -> 2 | 1 -> 0 |
| | 1024 fwd / rev | 519 / 519 | 0 | 0 | 0 | 0 | 0 |
| Firefox 153 (Linux) | 390 fwd | 508 | 0 | 16 -> 2 | 16 -> 0 | 1 -> 1 | 12 -> 4 |
| | 390 rev | 476 | 0 | 8 -> 1 | 1 -> 0 | 0 | 0 |
| | 1440 fwd | 506 | 0 | 0 | 0 | 0 | 6 -> 6 |
| | 1440 rev | 488 | 0 | 9 -> 0 | 0 | 0 | 0 |
| | 320 fwd | 508 | 1 -> 0 | 22 -> 1 | 10 -> 0 | 1 -> 1 | 13 -> 5 |
| | 320 rev | 476 | 0 | 7 -> 0 | 4 -> 0 | 0 | 1 -> 0 |
| | 1024 fwd | 506 | 0 | 0 | 0 | 0 | 8 -> 8 |
| | 1024 rev | 488 | 0 | 9 -> 0 | 0 | 0 | 0 |
| Firefox 153 (Windows 11, tunnel) | 390 fwd | 388 | 0 | 15 -> 2 | 16 -> 0 | 1 -> 1 | 10 -> 3 |
| | 390 rev | 356 | 0 | 8 -> 1 | 2 -> 0 | 0 | 0 |
| Firefox 153 (Windows), admin | 390 fwd | 124 | 0 | 0 | 0 | 0 | 0 |
| | 390 rev | 124 | 0 | 1 -> 1 | 0 | 0 | 0 |

Per route x width (both directions summed), both engines and both hosts: [`results/route-tables.md`](results/route-tables.md).
No cell rises.

**Admin, Linux, 390 (synthetic super admin; `/admin/settings`, `/admin`, `/admin/nl-search`; forward and reverse, 268 steps
per engine; base and fix run back to back on the same data; `results/adm-*.json.gz`):** Chromium partly under chrome
**7 -> 0** (`/admin/settings` 4, `/admin` 1, `/admin/nl-search` 2: box bottoms at 743.1-743.4 px put the 2 + 2 px ring
0.1-0.4 px under the tab bar at 747; amendment A2 is what clears them, since the admin scope shares the edge rule);
Firefox 0 -> 0 (centre off-screen 1 = 1, the tall `/admin` events region). So on base the earlier admin G-1 fix
still left sub-pixel ring overlaps in Chromium on this host; A2 removes them.

Against the pass criteria (section 0):
1. **Firefox, partly under chrome -> 0 except declared tall boxes: MET.** What remains at every width is a `.table-wrap`
   that Firefox makes a tab stop of its own and that is taller than half the viewport, so the declared rule leaves it to
   the browser: the match player table (909 px; 390 fwd and rev, 320 fwd), the player season table (840 px; 390 fwd), on
   Windows the same two, and on admin `/admin/nl-search` the telemetry table (614 px; reverse), which the base build
   shows identically on the same data (`wb0s`). Shift+Tab under the sticky header (9 desktop steps per width) -> 0.
2. **Chromium, table cell clipped by its region -> 0: MET** (15 -> 0 at 390, 12 + 5 -> 0 at 320). Firefox too (17 -> 0).
3. **No regression: MET** for Classic (no route x width x direction cell rises; "other clipped" (home `.try-chips`) and
   the desktop Firefox "centre off-screen" counts are unchanged, see below). Designs: section 2a.
   Admin: `/admin/settings`, `/admin` unchanged at 0; `/admin/nl-search` as base on the same data.
4. **Screenshots viewed: MET** (Read, not inferred): `shots/pairs/` before/after of Windows Firefox `/draft` 390 fwd k7
   (card under the tab bar -> clear), `/draft` 390 rev k14 (card under the sticky header -> clear), Chromium
   `/clubs/footscray` 390 fwd k16 ("Melbourne Cricket Ground" scrolled out to the right -> table scrolled, link and
   ring visible) and `/seasons/2026` 390 fwd k15 (ring over the tab bar -> clear).
5. **Windows Firefox 390 `/admin/settings`, forward and reverse: 0 partly covered steps: MET** (57 + 57 steps, before
   and after; the earlier Stream O G-1 fix holds and the Classic scope leaves `.admin-shell` alone). Linux Firefox 390:
   0 -> 0; Linux Chromium 390: 4 -> 0 on `/admin/settings` (A2).

Residual "centre off-screen" counts, identical before and after, row by row:
- **Firefox, 1024 and 1440 forward (6 and 8 steps):** focus moves along a row of `/draft` cards (107 px tall) whose lower
  half is below the bottom of the 800 px viewport (top 751, bottom 858), and on `/clubs/footscray` at 1024 onto two
  table-region tab stops (330 and 205 px) half below it; Firefox does not scroll for a control that is partly inside the
  viewport. No fixed or sticky chrome is involved (no tab bar above 640 px), so the edge rule, which handles only bars,
  correctly leaves it. Not WCAG 2.4.11 (nothing author-created covers it); recorded as a Firefox behaviour, no change.
- **Firefox 320/390 forward (4 and 5 steps):** table regions Firefox makes tab stops, all taller than the viewport
  (`/players` 2,123 px, the match player table 909 px, the player season table 840 px, `/records/most-games` 4,893 px;
  centre off-screen when they take focus), and at 320 one home `.try-chips` chip.
- **Chromium (1 step):** home `.try-chips` (section 4).

## 2a. Designs: no-change control (base `79c755ae` vs fix `7b1ffb87`)

Six further isolated builds (`AFLDB_SITE_DESIGN` = footy-record, stats-desk, club-archive; base and fix), same database,
routes and probe, 390 and 1440, both engines. The Classic scope does not run under a design (the `TabBar` that mounts
it is Classic chrome only, and `.ds-root` is excluded); A1's token reaches design pages only where a design inherits the
root `--text-faint`, and its underline selectors exclude `.ds-main`.

| design | engine | steps (base = fix) | wholly covered | partly under chrome | table cell clipped | other clipped | centre off-screen |
|---|---|---|---|---|---|---|---|
| Footy Record | Chromium 151 | 2,064 | 0 = 0 | 0 = 0 | 0 = 0 | 0 = 0 | 4 = 4 |
| | Firefox 153 | 2,064 | 0 = 0 | 1 = 1 | 0 = 0 | 0 = 0 | 34 = 34 |
| Stats Desk | Chromium 151 | 2,088 | 0 = 0 | 18 = 18 | 0 = 0 | 0 = 0 | 4 = 4 |
| | Firefox 153 | 2,088 | 0 = 0 | 3 = 3 | 0 = 0 | 0 = 0 | 12 = 12 |
| Club Archive | Chromium 151 | 2,060 | 0 = 0 | 0 = 0 | 0 = 0 | 0 = 0 | 6 = 6 |
| | Firefox 153 | 2,060 | 0 = 0 | 0 = 0 | 0 = 0 | 0 = 0 | 31 = 31 |

**Identical in every route x width cell, both engines, all three designs** ([`results/design-route-tables.md`](results/design-route-tables.md)):
criterion 3's "designs unchanged" is MET. The designs' own residual counts (Stats Desk Chromium 18 partly under chrome,
the designs' Firefox centre-off-screen counts) are pre-existing design behaviour, outside this change and not
investigated here.

## 3. Automated accessibility (axe-core)

**Wiring (composes with stream E, which owns `playwright.config*.ts`):** a separate config
`playwright.a11y.config.ts` (`testDir ./tests/a11y`; projects `a11y-desktop` 1440x900 and `a11y-mobile` 390x844;
same loopback-only guard and web server as the E2E config) and one spec, `tests/a11y/a11y.spec.ts`. The main
`playwright.config.ts` is untouched (its `testDir` does not reach `tests/a11y`). `tests/playwright-timeout-policy.test.ts`
pins the new config's timeouts and projects. Dependency: `@axe-core/playwright` `~4.13.0`, devDependencies only;
`package-lock.json` +14 lines, generated with Node 22 / npm 10.9.8 on streamanator (`npm install --package-lock-only`);
it shares the `axe-core` 4.13.0 already in the tree (via `eslint-plugin-jsx-a11y`), so no transitive version moves.
API checked first (Context7, `/dequelabs/axe-core-npm`): `new AxeBuilder({ page }).withTags([...]).analyze()`.
Run: `AFLDB_E2E_BASE_URL=http://127.0.0.1:<port> AFLDB_A11Y_EVIDENCE_DIR=<dir> npx playwright test -c playwright.a11y.config.ts`.

**Routes (10):** home `/`, search `/search?q=Marcus%20Bontempelli`, `/players` (records/ladder-style table), a player
profile, `/seasons/2025` (season, with ladder), `/seasons/2025/fixtures`, a match, `/clubs/footscray`, a records
category, `/admin/login`. Player, match and records category are discovered from list pages at run time. Each in light
and dark, at 1440 and 390: 40 pages per build.

**Rules and exclusions:** tags `wcag2a wcag2aa wcag21a wcag21aa wcag22a wcag22aa` gate the test (any impact fails it);
`best-practice` runs too and is recorded, not gated. **No rule is disabled and no element is excluded.** Limits of the
run, not exclusions: the consent banner is answered (declined) before the check, so the banner itself is not scanned in
its open state; admin coverage is the login page only (signed-in admin pages are outside this spec); AAA and
experimental axe rules are not run; axe checks what is rendered, not keyboard behaviour (sections 1-2 cover that).

**Classic, before (`79c755ae`, `axe/b0x/`): 40 of 40 pages fail; 3 WCAG rules, all serious; no critical, moderate,
minor or best-practice finding.** Serious nodes per page (cc = `color-contrast` 1.4.3 AA, lit = `link-in-text-block`
1.4.1 A, srf = `scrollable-region-focusable` 2.1.1/2.1.3 A):

| route | 1440 light | 1440 dark | 390 light | 390 dark |
|---|---|---|---|---|
| home | cc 22, lit 1 | lit 1 | cc 26, lit 1 | lit 1 |
| search | cc 6, lit 1 | lit 1 | cc 11, lit 1 | lit 1 |
| players (table) | cc 12, lit 2 | lit 2 | cc 12, lit 2 | lit 2 |
| player profile | cc 40, lit 10 | lit 10 | cc 40, lit 8, srf 1 | lit 8, srf 1 |
| season | cc 9, lit 2 | lit 2 | cc 13, lit 2 | lit 2 |
| season fixtures | cc 5, lit 2 | lit 2 | cc 9, lit 2 | lit 2 |
| match | cc 26, lit 4 | lit 4 | cc 26, lit 1 | lit 1 |
| club | cc 86, lit 6 | lit 6 | cc 90, lit 6 | lit 6 |
| records category | cc 10, lit 1 | lit 1 | cc 10, lit 1 | lit 1 |
| admin login | cc 4, lit 1 | lit 1 | cc 9, lit 1 | lit 1 |

Totals: `color-contrast` 466 nodes on 20 pages (light only; every node the one pair `--text-faint` #746c61 on `--bg`
#e8e3d8, 4.04:1, needs 4.5:1); `link-in-text-block` 110 nodes on 40 pages (footer "About this data" and contact, breadcrumbs,
`.section-note` and `.subtitle` links, honours award links, the `/players` compare link); `scrollable-region-focusable`
2 pages (the player profile's Career & Biography `.table-wrap` at 390, which scrolls sideways and holds nothing
focusable, so a keyboard user cannot scroll it in Chromium).

**Fixes (amendment A1, `405f79a6`; all three confirmed defects, scoped to Classic tokens and selectors):**
`--text-faint` light #6a6257 (4.69:1 on `--bg`, 5.14:1 on `--bg-raised`; still lighter than `--text-muted`, so the
three-step text hierarchy holds); inline links in running text underlined (Classic and staff `main`, Classic footer;
not navigation, cards, tabs or table cells); the Career region `tabIndex=0 role=region aria-label="Career and biography"`.
Contract test in `tests/site-design.test.ts` (contrast computed from the tokens, selector scope, the region attributes).

**Classic, after (`7b1ffb87`, `axe/f3/`): 40 of 40 pages pass; 0 WCAG violations at any impact; 0 best-practice
findings.** (Also `axe/f2/`, `36a391d4`: 40/40.) Screenshots viewed (`shots/a1/`, Windows Firefox): honours links
underlined and table-cell links unchanged; footer links underlined and the "Browse the record" cards unchanged; the
Career region focused at 390 with a full ring, clear of the tab bar.

**axe "incomplete" (needs review; recorded in each page's JSON, not violations, not gated), Classic after (`f3`):**
- `aria-valid-attr-value` (critical if confirmed), 1 node on each of the 20 pages at 390: the tab bar's "More" button
  (`.tab-more`, `aria-expanded="false"`) names the nav sheet in `aria-controls`, and the sheet is not rendered while
  closed. axe defers this case to review because the controlled element may appear on expand, which it does. Present
  before too (`b0x`: 20 pages). Recommendation (LOW, not done: `TabBar` markup is shared Classic chrome and is not a
  confirmed defect): set `aria-controls` only while the sheet is open, or render the sheet hidden.
- `color-contrast` needs review on 26 pages (text over images, gradients or overlapping boxes axe cannot resolve), and
  `link-in-text-block` on the club page (links whose surrounding text colour axe cannot resolve); before: the same 26
  pages, and 8 pages for `link-in-text-block`. Not machine-decidable; owner eyeball if wanted.

**Designs, before -> after (`axe/b-<design>`, `axe/f-<design>`; per page: [`axe/design-pages.md`](axe/design-pages.md)):**

| design | before (79c755ae) | after (7b1ffb87) |
|---|---|---|
| Footy Record | 4 of 40 pages fail: `/admin/login` only (staff Classic chrome: `color-contrast` 13 nodes light, `link-in-text-block` 4) | **40 of 40 pass** |
| Stats Desk | 4 of 40 fail: `/admin/login` only (the same 13 + 4 nodes) | **40 of 40 pass** |
| Club Archive | 10 of 40 fail: `/admin/login` (4 pages, as above) + the club page (4 pages) + search, dark (2 pages) | 6 of 40 fail: the club page and search, dark (unchanged) |

No critical, moderate or minor WCAG finding in any design. The admin login page renders in the staff (Classic) chrome
under every design, so A1 fixed it everywhere. **Not fixed, design CSS (owner-accepted READY designs; outside this
pass's declared scope; recommendation only, for an owner decision):**
- **Club Archive, `/clubs/<club>`, both themes, `link-in-text-block` (serious, 1.4.1 A), 3 nodes per page:** player links
  in a table cell that also holds other text (`td[data-ds-col="player"] > a`; axe measured the cell text around them)
  differ from that text by colour alone (1.3:1 light, 1.76:1 dark; 3:1 needed). Recommendation (MED): underline these cell links in
  `src/styles/designs/club-archive.css` (or Club Archive table links generally); needs a design declaration and builds.
- **Club Archive, search, dark, `color-contrast` (serious, 1.4.3 AA), 1 node:** the `.btn` text `--text-invert` #181510
  on `--ds-ca-rule` #8a7a5c is 4.35:1 (4.5:1 needed). Recommendation (LOW, trivial): give the dark `.btn` a background
  token a few percent lighter than `--ds-ca-rule` (`club-archive.css` lines 169/228 define it).
- **best-practice `landmark-unique` (moderate, advice, not WCAG):** Footy Record (`#match-log`, `.ds-fr-search`; 8
  pages), Stats Desk (`.ds-sd-search`, `#ds-sd-rail`; 8 pages), Club Archive (named sections such as `#ca-premierships`,
  `#players`, `#records`; 28 pages, 110 nodes): several landmarks of one role share no distinguishing name.
  Recommendation (LOW): give each such region a unique `aria-label`.

## 3a. Amendment A3 results (isolated builds of `fa84e959`: `fix-<design>-f4`, all four designs)

Changes as declared in section 0 (A3): Club Archive dark `--ds-ca-rule` #8a7a5c -> #8f7f60; one selector joins
F-R3l-ca-01 (`.ds-table td > a:has(+ .ds-ca-era)`); the tab bar "More" button's `aria-controls` only while open.
Commit `fa84e959` (declaration `2d858784`, before it).

**axe, after (`axe/f4-<design>/`):**

| design | before this amendment (`7b1ffb87`) | after (`fa84e959`) | needs-review `aria-valid-attr-value` pages |
|---|---|---|---|
| Classic | 40 / 40 pass | **40 / 40 pass** | 20 -> **0** |
| Footy Record | 40 / 40 pass | **40 / 40 pass** | 2 -> **0** (its `/admin/login`) |
| Stats Desk | 40 / 40 pass | **40 / 40 pass** | 2 -> **0** (its `/admin/login`) |
| Club Archive | 34 / 40 pass (club page `link-in-text-block` 12 nodes on 4 pages; search, dark, `color-contrast` 2 pages) | **40 / 40 pass** | 2 -> **0** (its `/admin/login` uses the staff chrome) |

0 WCAG violations at any impact in any design. Best-practice `landmark-unique` (advice, not gated) unchanged:
Club Archive 28 pages, Footy Record and Stats Desk 8 each (section 3; listed, not fixed).

**Club Archive keyboard walks, `f3` -> `f4`** (390 and 1440, both engines, 9 routes, `results/f4-club-archive-*.json.gz`):
identical in every route x width cell (Chromium 2,060 steps: 0 / 0 / 0, centre off-screen 6 = 6; Firefox 2,060 steps:
0 / 0 / 0, centre off-screen 31 = 31). Criterion 9 MET. An underline and a 3.5 % lighter fill change no geometry.

**Computed check (Chromium, dark, `/search?q=Marcus%20Bontempelli`):** the submit button is `rgb(24, 21, 16)` on
`rgb(138, 122, 92)` in `f3` and `rgb(24, 21, 16)` on `rgb(143, 127, 96)` (#8f7f60, 4.66:1) in `f4`.

**Screenshots viewed (`shots/a3/`, Chromium):** `/clubs/footscray` premiership players at 1440 light: before, every
player link is plain navy; after, the 1954 links followed by "· Footscray" are underlined and the 2016 links (no era
label) are unchanged. Also captured at 390 and in dark. Search, dark, 1440: the submit button before and after (the
lift is not visible by eye; the computed fill above is the evidence).

**Tests:** `tests/site-design.test.ts` +2 cases (the dark token's contrast under `--bg` in both dark blocks, light
unchanged, and every fill of the token using `--bg` text; the "More" button's `aria-controls` only while open) and a
recorded supersession of R-5's selector list (one selector added). Red: against the old `club-archive.css` 2 failed
(R-5, the token case); against the old `SiteNav.tsx` 1 failed; at `fa84e959` 509/509 (Windows, Node 26,
non-authoritative). Gates on Linux at `fa84e959` (streamanator, Node v22.23.2, `heavy.sh`): test preflight exit 0; full DB-free suite 221 files (220 passed, 1 skipped), **14,800 passed / 0 failed / 24 skipped, exit 0**; typecheck exit 0; lint gate exit 0, PASSED (ratchet, 338/43 = baseline).

## 3b. Amendments A4 + A5 results (merged tree `bdffd0f4`: `origin/main` `0c03e241` + this branch; builds `fix-<design>-f6`)

Everything below compares base `79c755ae` (`base-<design>-b0`) with `f6`. Both run on the same private database and
are measured with the same probe version, `a4-sidecell`, which counts links in left-only pinned cells (earlier sections
used the older probe).
- The tool is `tools/a5-cmp.cjs`.
- Its full output, every remaining step included, is in `results/a4-a5-compare.md`.
- The intermediate build `f5` (`e599a6c1`, A4 without A5) is kept in `results/*f5*`. It is where A5's finding came
  from.

**Pass criteria 11-17: MET.** No route x width cell rises in any comparison, with one exception that the data
explains. The exception is the Firefox admin `/admin` cell, on Linux and on Windows. Its events region grows with
every synthetic sign-in, from 401 px to 547 px, and a base re-run on the same data (`adm-b5s`) is identical to `f6`.

**Classic, Linux, 320/390/1024/1440, forward and reverse:**

| Engine | Consent | Steps | Wholly covered | Partly under chrome | Cell clipped | Pinned-cell steps under chrome |
|---|---|---|---|---|---|---|
| Chromium 151 | declined | 4,120 | 4 -> 0 | 108 -> 0 | 32 -> 0 | 4 -> 0 |
| Firefox 153 | declined | 3,956 | 1 -> 0 | 71 -> 4 | 31 -> 0 | 0 -> 0 |
| Chromium 151 | unanswered (800 high) | 4,168 | 670 -> 66 | 812 -> 66 | 32 -> 0 | 57 -> 0 |
| Firefox 153 | unanswered (800 high) | 3,992 | 653 -> 68 | 809 -> 69 | 31 -> 0 | 54 -> 0 |
| Chromium 151 | unanswered, 390x600 | 1,034 | 333 -> 22 | 389 -> 22 | 15 -> 0 | 41 -> 0 |
| Firefox 153 | unanswered, 390x600 | 993 | 337 -> 24 | 401 -> 26 | 17 -> 0 | 40 -> 0 |

- **What remains with consent declined.** Firefox only, 4 steps. They are the tall table regions, 841-909 px
  (section 4): the match player table at 390 and 320, and the player season table at 390.
- **What remains with the banner unanswered:**
  - The footer links at the very end of a page ("About this data", the contact address). No scroll can lift these
    above the banner. This is every remaining Chromium step and most of the Firefox ones. It is review RA-11,
    pre-existing, and listed in section 4.
  - Firefox only: the same tall regions (`/players` 2,123 px, match 909 px, profile 841 px).
  - Firefox at 390x600 only: `/clubs/footscray` step 22, a 291 px region whose focus ring sits under the sticky header.
    There the room between the header and the stacked bars (285 px) is smaller than the box, so the rule stops rather
    than reverse (amendment A4, item 3).
- **Review RA's cases:**
  - Chromium `/` at 390, forward step 18, the "Players" card. Before: top 666, bottom 743, under the banner. After: top
    461, bottom 538, clear (`shots/a4/*-banner-home-390-k18.png`).
  - Firefox `/clubs/footscray` steps 22 and 53 at 800 high: clear after A5.
  - The `/players` pinned-name links under a bar: Chromium 4 -> 0 with consent declined, and 27-41 -> 0 per run with
    the banner unanswered.
  - The profile Career region with the banner unanswered: wholly covered before in both engines, clear after
    (`shots/a4/a5-*-banner-career-390-*.png`).
- **Admin, Linux 390, synthetic super admin** (`/admin/settings`, `/admin`, `/admin/nl-search`; 268 steps per engine):
  - Chromium partly under chrome: 7 -> 1. The 1 is `/admin`'s 547 px events region, which is taller than half the
    viewport and so left to the browser.
  - Firefox: `/admin/settings` 0 -> 0, and `/admin` as explained above.
- **Windows 11 Firefox 153, 390, SSH tunnel** (`results-win/wb5-*`, `wf6-*`):
  - Public, 744 steps: partly under chrome 23 -> 3, cell clipped 18 -> 0, wholly covered 0 -> 0. The 3 are the tall
    regions.
  - Admin, 268 steps: `/admin/settings` 0 -> 0 forward and reverse; `/admin` shows the same data effect.

**Designs, Linux, 390/1440, consent declined.** Amendment A4 item 5 makes the design scope run the edge rule.

| Design | Engine | Steps | Wholly covered | Partly under chrome | Cell clipped | Centre off-screen |
|---|---|---|---|---|---|---|
| Stats Desk | Chromium | 2,088 | 0 -> 0 | 25 -> 5 | 0 -> 0 | 4 -> 4 |
| Stats Desk | Firefox | 2,088 | 0 -> 0 | 10 -> 0 | 0 -> 0 | 12 -> 12 |
| Footy Record | Chromium | 2,064 | 0 -> 0 | 0 -> 0 | 0 -> 0 | 4 -> 4 |
| Footy Record | Firefox | 2,064 | 0 -> 0 | 1 -> 1 | 0 -> 0 | 34 -> 34 |
| Club Archive | Chromium | 2,060 | 0 -> 0 | 0 -> 0 | 0 -> 0 | 6 -> 6 |
| Club Archive | Firefox | 2,060 | 0 -> 0 | 0 -> 0 | 0 -> 0 | 33 -> 34 |

- **Stats Desk:** cleared:
  - Firefox's `/draft` cards that were 50-75 % under `.ds-sd-tabs`;
  - the ring-only overlaps;
  - the 7 pinned-cell steps per engine.

  Chromium's remaining 5 steps are the 790-862 px match and season table regions, which are taller than half the
  viewport.
- **Footy Record, Firefox, 1, unchanged:** `/clubs/footscray` step 59, a 264 px region. Its edge runs under the sticky
  head of the table above it, which is not page chrome.
- **Club Archive, Firefox, centre off-screen 33 -> 34:** home step 19 ("ALL ->"), 3/4 below the viewport bottom. The
  page is at the same scroll position (826) in both runs, so the reveal did not move it. The merged tree's content
  above the link is 54 px taller, so Firefox's usual leave-it-in-place behaviour now puts the link below the viewport
  bottom. No chrome is involved, so this is not a gated class.
- **Not fixed, listed (section 4):** Firefox's centre off-screen steps in the three designs, which are unchanged (Footy
  Record 34, Stats Desk 12, Club Archive 33-34). They are mostly reverse-Tab links left above the viewport, under no
  bar, so the edge rule cannot reach them; this is another mechanism.

**Visible changes, captured and viewed** (`shots/a4/`; before = `f4` `fa84e959`, after = `f6`/`f5`):
- The profile's "View all 442 matches ->" button and the not-found page's "Search AFLDB" button are no longer
  underlined. Both compute `text-decoration-line: none`; other paragraph links still compute `underline`.
- Faint text on the `/draft/2025` group rows (`--bg-subtle`) and in the footer, light and dark. The token computes
  #61594f in light and #8a8780 in dark. The difference is slight by eye.
- The banner-open focus steps above.

**axe at `bdffd0f4`** (`axe/f6-<design>/`): all four designs pass 40/40, each with exit 0 and 0 WCAG A/AA violations: Classic, Stats Desk, Footy Record and Club Archive. The only best-practice result is `landmark-unique` in the three designs (Stats Desk 8 pages / 10 nodes, Footy Record 8 / 8, Club Archive as in section 3a). This includes the fixtures route with stream F's markup. The
needs-review and best-practice results are as in section 3a.

**Gates at `bdffd0f4`** (streamanator, Node v22.23.2, `heavy.sh`; `A/gates-f6/`):

| Gate | Result |
|---|---|
| Test preflight | exit 0 |
| Full DB-free suite | 221 files (220 passed, 1 skipped); **14,854 passed / 0 failed / 24 skipped**, exit 0 |
| Typecheck | exit 0 |
| Lint gate | exit 0, PASSED (ratchet, 338/43 = baseline) |
| Production build per design | rc 0 for each; all four record `HEAD` `bdffd0f4` and a clean status |

**Tests (A4 + A5):**
- `tests/site-design.test.ts`:
  - 4 new cases: RA-02 stacked bars, RA-03 left-only pinned cell, RA-10 `exclude` by behaviour, and the A5 centre
    probe.
  - Recorded supersessions: the faint token (now four surfaces, both themes), the paragraph underline selector, the
    design scope (two pins) and the exclude source pin.
- `tests/playwright-timeout-policy.test.ts`: 1 new case, the loopback refusal and the beacon abort.
- Red checks, on Windows with Node 26 (not authoritative):

  | Run against | Result |
  |---|---|
  | The A3 hook | 6 failed |
  | The A3 `globals.css` | 1 failed |
  | The A3 a11y config and spec | 1 failed |
  | The A4 hook (no centre probe) | the A5 case failed |
  | Head | 532/532 passed |

**RA-08, recorded.** Faint text does sit on `--bg-subtle` and `--bg-hover`: the draft group rows' counts, the per-table
filter help, and faint text in a hovered table row. So the token was darkened, rather than relying on a check that no
faint text sits on those surfaces. The light faint token is now close to `--text-muted` (5.38:1 against 5.50:1 on
`--bg`). That is an item for the owner to eyeball.

## 4. Candidates found, not fixed (outside this scope; no issue ID allocated)

- **Home `.try-chips` (both engines, 320/390):** the horizontal chip scroller under the home search clips its first or
  last chip when Tab reaches it (17-83 % visible). It is not a table (`.table-wrap`), so the region rule does not cover it;
  extending the region selector to it would be a small Classic change for a later owner decision.
- **Firefox tall table regions:** a scrollable `.table-wrap` that Firefox makes a tab stop and that is taller than half
  the viewport can take focus partly under the 390 px tab bar (match player table, player season table, admin telemetry
  table). Left to the browser by design (scrolling a 900 px region to fit is not possible); unchanged from base.
- **Firefox desktop viewport bottom:** focus moving along a row of `/draft` cards half below the viewport is not
  scrolled (no chrome involved; unchanged).
- **Design landmarks:** best-practice `landmark-unique` in the three designs (section 3; not a one-line change). The
  tab bar "More" `aria-controls` and the two Club Archive findings were fixed by amendment A3 (section 3a).
- **Footer links under the unanswered banner (review RA-11, pre-existing):** at the very end of a page, "About this
  data" and the contact address sit wholly under the banner, and no scroll can lift them. A bottom padding while the
  banner shows would fix it. This is the bulk of what remains with the banner unanswered (section 3b).
- **Designs, ISSUE-406 remaining (review RA-04; ISSUE-406 stays open):**
  - Firefox's centre off-screen steps, which are mostly reverse-Tab links left above the viewport: Footy Record 34,
    Stats Desk 12, Club Archive 33-34. They are under no bar, so the edge rule cannot reach them.
  - Stats Desk, Chromium: 5 tall table regions, 790-862 px.
  - Footy Record, Firefox: `/clubs/footscray` step 59, under the sticky head of the table above it.
  - A4 cleared Stats Desk's `/draft` cards and ring overlaps (section 3b).
- **Not covered:** real Safari (WebKit was not run in this pass; Stream O's WebKit emulation is not Safari), assistive
  technology, touch hardware, signed-in admin pages under axe.

