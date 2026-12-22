# ISSUE-406 candidates G-1 and G-2 (admin keyboard focus at 390 px) — cycle 23 Dec 2026, Stream O

Branch `claude/c23-406` from `origin/main` `8aaf8be0`. Candidates recorded by the overnight Stream F, not allocated an
ID: **G-1** (Firefox 390: the fixed public `.tab-bar` covers focused admin controls near the viewport bottom) and **G-2**
(Chromium 390, `/admin/nl-search`: table links left scrolled out of their `.table-wrap`).

## 0. Visual Evidence declaration (written before the change; CLAUDE.md §15)

- **Change proposed:** no CSS and no visible styling change. A client island, `AdminFocusReveal`, mounted once in
  `src/app/admin/layout.tsx` inside the signed-in `.admin-shell`, runs the existing shared keyboard-focus reveal
  (`usePinnedFocusReveal`, the hook already used by the designs and by Classic `/players`) with a new scope
  `ADMIN_FOCUS_SCOPE = { within: '.admin-shell', region: '.admin-shell .table-wrap', pastFixedBars: true,
  fixedBarEdges: true }`. After the browser's own focus scroll, on keyboard focus only (never within a second of a
  pointer press), it scrolls the focused control's `.table-wrap` so the control is inside it (G-2), and scrolls the page
  if a fixed bar covers the control's centre (existing rule) or its top or bottom edge (new `revealEdgesPastFixedBars`,
  used only by this scope; boxes taller than half the viewport are left to the centre rule) (G-1). The designs' and
  Classic `/players` scopes are unchanged; public pages, the designs and the login/temporary-password pages do not
  mount the island.
- **Target viewports:** 390x800 (the defect width), 1440x800 (no-change check); engines Chromium 151.0.7922.34 and
  Firefox 153.0 (repo Playwright 1.62.1 on streamanator, private browsers).
- **Screens and states:** the eight admin routes Stream F measured (`/admin`, `/admin/settings`, `/admin/player-links`,
  `/admin/audit`, `/admin/data-editor`, `/admin/fixtures`, `/admin/nl-search`, `/admin/admins`), signed in as a
  synthetic super admin in a private seeded database, consent declined; forward Tab and Shift+Tab walks of up to 90
  steps from the top of each page; `/admin/nl-search` with its Problem searches table populated by 37 synthetic
  searches against the same isolated build. Public `/players` at 390 and 1440 as a no-change control.
- **Reference:** the same build without the change (`8aaf8be0`), measured the same way. Classic admin styling is the
  reference design and must not change.
- **Pass criteria:**
  1. G-2: Chromium 390 `/admin/nl-search`, focused steps whose focus centre is off-screen: base 30 to **0**; a captured
     step shows the first row's question link inside its table with its whole focus ring.
  2. G-1: Firefox 390, steps covered (wholly or partly) by the fixed tab bar: base 7 to **0**; a captured step shows
     "Send test" on `/admin/settings` clear of the tab bar with its whole focus ring.
  3. No regression at 390 or 1440 in either engine: covered, centre-covered and off-screen counts not higher on any
     route; the ISSUE-406 admin rail metrics (rail focus off-screen, rail clip, ring and accent clipping) unchanged.
  4. Public `/players` screenshots at 390 and 1440, both engines: byte-identical before and after.
  5. Screenshots of the before/after steps viewed (Read), not inferred.
- **Not in scope:** the Firefox residual on public Classic pages (ISSUE-406 residual 2, owner decision); WebKit/Safari
  (reported separately below if measured); real touch hardware and assistive technology.

- **Amendment A1 (23 Dec, written before the second change, after the first after-measurement):** the first fix
  (`eea1ca11`) also enabled the existing centre rule (`pastFixedBars`) for the admin shell. On Firefox 390
  `/admin/audit`, Firefox makes the audit table's `.table-wrap` a tab stop; once the table is taller than the viewport,
  the centre rule clamps its centre to the viewport bottom, hits the tab bar and scrolls the page about 1,300 px to show
  the table's last rows instead of its first (measured: base top 417.7 px, scrollY 0; fix top -910.3 px, scrollY 1,328;
  `tools/audit-geom.cjs`). That is a regression against criterion 3. Change: the admin scope drops the centre rule
  (`pastFixedBars: false`), so a tall region gets the browser's own focus scroll, as before. The edge rule takes over
  the centre rule's job for boxes no taller than half the viewport: each edge is checked 1 px inside the part of the
  box that is in the viewport, so a short control that runs past the viewport bottom under the tab bar is still
  cleared. The design and Classic `/players` scopes are unchanged. Viewports, engines, screens, states and pass
  criteria 1-5 are unchanged. Criteria 2 and 3 are judged on a build with this change, with `/admin/audit`'s
  first-row step checked explicitly at 390 in Firefox: the region's top stays where the base build leaves it.

## 1. Reproduction (before; isolated build of `8aaf8be0`, 23 Dec 2026)

Build: `next build` (Classic, `AFLDB_SITE_DESIGN=classic`) of `8aaf8be0` on streamanator against a private seeded
database (`tools/db/rebuild-test.ts --target isolated`, AFLDB-FINAL-VALIDATION PASSED 91 checks, DraftGuru bridge,
ANALYZE), served on 127.0.0.1:3660 by one worker. Probe: Stream F's `f-probe.cjs` (admin mode, 6x4 `elementFromPoint`
grid plus the focus-rect centre at every step), port range changed only (`tools/o-probe.cjs`).

| Engine, width | Steps | Wholly covered | Partly covered | Centre covered | Centre off-screen | Covered by |
|---|---|---|---|---|---|---|
| Chromium 390 | 722 | 0 | 0 | 0 | **30** (all `/admin/nl-search` forward, "Marcus Bontempelli" links at x -107.2) | — |
| Chromium 1440 | 1,064 | 0 | 0 | 0 | 0 | — |
| Firefox 390 | 1,440 | 0 | **7** | 0 | 2 | `nav.tab-bar` (fixed) 7 |
| Firefox 1440 | 1,440 | 0 | 0 | 0 | 0 | — |

- **G-2 confirmed (Chromium only).** `/admin/nl-search` forward Tab: the "Review" sort header scrolls the Problem
  searches `.table-wrap` to its end; the next stop, the first row's question link, is left at x -107.2 with 17% of it
  inside the wrap, and every later row's link the same (30 steps). Firefox scrolls the wrap (0). Shift+Tab: 0.
  Capture `shots/before/g0-admin-chromium-_admin_nl_search-390-fwd-Marcus_Bontempelli.png`: only the right end of the
  link's focus ring shows at the table's left edge.
- **G-1 confirmed (Firefox only).** Forward Tab at 390, 7 steps partly under the fixed tab bar (top 683-723 px, the
  centre visible every time): `/admin` the focusable Recent activity table region (Firefox makes a scroll container a
  tab stop); `/admin/settings` the test-email field and "Send test"; `/admin/data-editor` "Match sheet" and "Edit
  details" (two rows each). Chromium 0 (it honours the root `scroll-padding-bottom`). Capture
  `shots/before/g0-admin-firefox-_admin_settings-390-fwd-badk49.png`: "Send test" focused, its lower quarter and the
  bottom of its focus ring under HOME PLAYERS CLUBS SEASONS MORE.
- The two Firefox off-screen-centre steps are `/admin/player-links` and `/admin/data-editor` table regions (Firefox
  scroll-container tab stops taller than the viewport); not chrome cover.
- Rail metrics at 1440 (from the ISSUE-406 admin fix): Chromium ring bottom clipped 13 steps (max 1.8 px), Firefox rail
  partly clipped 14 (max 19 px) and ring bottom 14 (max 1.3 px): the R2-D2 overhang at page scroll 0, recorded before.

## 2. Change

See the declaration above; the code and tests are in the commit after this one.

## 3. Other ISSUE-406 residuals measured in this cycle (no code change)

### 3a. Widths never probed by Tab (320, 430, 720, 1024), public Classic, base `8aaf8be0`

Same 17 routes and 30-step forward and Shift+Tab walks as the ISSUE-406 validation (`o-val-probe.cjs`, a copy of
`docs/v2/evidence/issue-404-406-20261220/validation/tools/val-probe.cjs` with the port range changed and two opt-in
flags added for 3b), light scheme, consent declined.

| Engine | Width | Steps | Wholly covered | Partly covered by page chrome | Partly off-screen (sideways tables) |
|---|---|---|---|---|---|
| Chromium 151 | 320 / 430 / 720 / 1024 | 844 / 844 / 871 / 871 | 0 / 0 / 0 / 0 | 0 / 0 / 0 / 0 | 7 / 7 / 4 / 0 |
| Firefox 153 | 320 / 430 / 720 / 1024 | 1,020 each | 0 / 0 / 0 / 0 | 19 / 17 / 10 / 9 | 18 / 11 / 16 / 5 |

- The ISSUE-406 acceptance (no wholly covered step) holds at all four widths in both engines.
- Firefox's partly covered steps are the known residual 2 mechanism (an element already inside the raw viewport is
  not scrolled): forward under the fixed tab bar at 320/430 (25-50% hidden, for example `/draft` year cards,
  `/records` cards, the season "Ladder after Round 3" control), Shift+Tab under the sticky header at every width (for
  example `/draft` and `/records` cards at top 0-36 px). This adds width coverage to the owner's Firefox decision; it is
  not a new defect.
- Chromium's "partly off-screen" steps are sideways-scrolling tables and tile rows on public pages (for example
  `/clubs/western-bulldogs` venue links at 430, `/players/<id>` draft-table sort headers at 320 and 720): the G-2
  mechanism (a control left partly scrolled out of its scroller) on public Classic pages. Not changed here: a public
  Classic change needs the owner's approval as a Classic change (ISSUE-406 next-step wording). Recorded for the owner
  in the ledger proposal.

### 3b. WebKit (residual 1): Playwright WebKit 26.5 on the Windows workstation

WebKit still cannot launch on streamanator (no root for its libraries), so the workstation ran Playwright 1.62.1's
WebKit 26.5 build (browsers in a private `PLAYWRIGHT_BROWSERS_PATH`) against the same isolated streamanator build
through an SSH tunnel to 127.0.0.1:3663. This is WebKit, not Safari: no macOS/iOS, no real touch, no Safari UI.

- **Plain Tab:** WebKit, like Safari by default, does not put links in the Tab order (only form controls and buttons):
  17 routes at 390, 408 steps, 0 covered. `Alt+Tab` (Safari's Option+Tab) did not change that in this build.
- **Focus walk** (`--focus-walk 1`: each step calls `element.focus()` on the next focusable element in document order,
  which runs the engine's own focus scroll, so every link is reached as with Safari's "Press Tab to highlight each
  item"): public Classic, 17 routes, 30 steps per direction: **360: 848 steps, 0 covered; 390: 848, 0; 1440: 884, 0.**
- **Positive control:** the same 390 walk with the root `scroll-padding` removed by an injected stylesheet
  (`html, html:has(.site-header), html:has(.tab-bar) { scroll-padding: 0 !important }`): **84 steps covered by chrome
  (42 wholly, 42 partly)**. So WebKit honours the ISSUE-406 root `scroll-padding` for focus scrolling and the probe sees
  the cover when it is absent.
- **Admin pages, WebKit, focus walk, base:** 390: 942 steps, 0 wholly, 9 partly covered by the fixed tab bar, 3 of them
  with the centre covered (form fields and textareas on `/admin/settings` and others: WebKit reveals a text field's
  caret, not the whole field); 1440: 0 covered. After-figures in section 4.

Results: `results/wk-*.json`; probes `tools/o-val-probe.cjs`, `tools/o-probe.cjs`.
