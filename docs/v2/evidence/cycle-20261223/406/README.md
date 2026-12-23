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

- **Amendment A2 (23 Dec, after review RO, written before the third change):**
  - **RO-01 (MED).** At desktop width, with the consent banner unanswered, the edge rule scrolled the page 13-92 px per
    Tab onto the lower links of the sticky admin rail. Page scroll cannot move those links, so they stayed covered. The
    base build makes no such scroll.
    - Change: the edge rule returns when the focused element or any ancestor is `position: sticky` or `fixed`.
  - **RO-02 (LOW).** A control whose box or focus ring overlapped the bar by less than 1 px was not moved.
    - Change: the edge probes sit 1 px inside the focus ring's outer edge (`PINNED_FOCUS_GAP`, 4 px, past each box
      edge), not 1 px inside the box.
  - **Added screens and states:**
    - consent cookie absent (banner up);
    - 1440x800 and 1440x600;
    - `/admin`, `/admin/settings` and `/admin/nl-search`;
    - 70 Tab steps;
    - Firefox and Chromium, base and fix.
  - **Added pass criterion 6:** with the banner up, the fix makes no page scroll on a step whose focused control sits
    inside the sticky rail.
  - **Criteria 1-5 stay as declared:** G-1/G-2 at 390 with consent declined (the run-g walk), and the
    public-capture control. The RO-02 `/admin/admins` "Sign out" steps (Firefox 390) are also expected to move clear.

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

## 2. Change and after-measurement

**Code** (commits `eea1ca11`, lint fix `9b856dc6`, amendment A1 `9a392f6a`):

- `src/components/AdminFocusReveal.tsx` (new) is a client island that renders nothing. It runs
  `usePinnedFocusReveal(ADMIN_FOCUS_SCOPE)`.
- `src/app/admin/layout.tsx` mounts it once, inside the signed-in `.admin-shell`.
- `src/components/site-design/primitives/PinnedFocusReveal.tsx` changes:
  - new `ADMIN_FOCUS_SCOPE` (`pastFixedBars: false`, `fixedBarEdges: true`);
  - new `revealEdgesPastFixedBars` (the edge rule, probed inside the viewport, boxes up to half the viewport);
  - a new optional `fixedBarEdges` scope flag.
- `DESIGN_FOCUS_SCOPE`, `PLAYERS_PIN_FOCUS_SCOPE`, `revealPastFixedBars` and `revealPinnedFocus` are unchanged.
- No CSS changed.

**Tests:** `tests/site-design.test.ts` has three new cases:

- the G-2 table-edge scroll through the admin region selector;
- the G-1 edge rule: bottom bar, top bar, past either viewport edge, and the cases where it does not act (clear box,
  tall region, box inside the bar). It also covers the measured `/admin/audit` region and shows why the admin scope
  does not use the centre rule;
- the scope, the island and the single mount point.

Red results:

- Without the layout mount: 1 failed.
- Against the `eea1ca11` hook (before A1): 2 failed.

**After-measurement: build `fix-f2`** (isolated Classic build of the branch with A1, same database and method as §1).

| Engine, width | Steps | Wholly covered | Partly covered | Centre off-screen | Rail metrics |
|---|---|---|---|---|---|
| Chromium 390 | 750 | 0 | 0 | **2** (was 30: `/admin/nl-search` 30 -> **0**; the 2 are `/admin/audit`'s table region, below) | unchanged |
| Chromium 1440 | 1,092 | 0 | 0 | 0 | ring bottom 12 (13 before; the R2-D2 overhang) |
| Firefox 390 | 1,440 | 1 (a tall table region, below) | **0** (was 7) | 7 (tall table regions, below) | unchanged |
| Firefox 1440 | 1,440 | 0 | 0 | 1 (the rail's "Sign out" at top 780.2 px on `/admin/admins`, the R2-D2 overhang; also in base runs sw1 and sw3) | rail clip 13, ring bottom 13 (14 and 14 before) |

The step counts and the remaining region steps move because two admin pages grow by one row per probe sign-in:
`/admin` "Recent activity" with `/admin/audit`, and `/admin/admins` live sessions. Every run adds one row, so g0
(before) and a2 (after) do not see the same data on those pages. Two measurements isolate the code from the data:

- **Sandwich** (`tools/run-sandwich.sh`): base, fix and base again, back to back, on `/admin`, `/admin/audit` and
  `/admin/admins`, both engines, 390 and 1440 (`results/sw1-3-*`).
  - The fix is at or below the base on every metric. Firefox 390 partly covered: base 2 / fix 0 / base 2. Wholly
    covered: 1 / 1 / 2. Centre off-screen: 5 / 5 / 5. Firefox 1440 rail clip: 5 / 5 / 4. Chromium: equal throughout.
  - The one wholly covered step in base and fix alike is `/admin` "Last 15 events". Firefox makes the table's
    `.table-wrap` a tab stop and leaves it at top 683 px, the same position in base and fix. Its top border, focus ring
    and first two rows show above the tab bar (`shots/after/a2-admin-firefox-_admin-390-fwd-badk9.png`). The probe's
    6x4 sample grid misses that 64 px strip. This is browser behaviour for a scroll region taller than half the
    viewport, which the declaration leaves to the browser.
- **Geometry** (`tools/audit-geom.cjs`, `results/audit-geom-f2-vs-base.txt`): Firefox 390 `/admin/audit` Tab 6, the
  audit table region. Base: top 417.7, scrollY 0. Fix f2: top 417.7, scrollY 0. Fix f1 (before A1): top -910.3,
  scrollY 1,328. A1 removed the f1 jump.

**G-1 steps (Firefox 390), same data, base then fix** (`tools/run-s.sh`, `results/s0|s2-admin-firefox.json`):

- `/admin/settings` and `/admin/data-editor`: base 6 steps partly under the tab bar (testTo, Send test, Match
  sheet, Edit details); fix 0.

**Public control** (`results/p0|p2-public-*.json`): `/players`, `/clubs`, `/seasons/2019` and `/draft` at 390 and
1440, both engines. All 16 full-page captures are byte-identical (sha256) between base and fix.

- `/` differs in every pair, base against base included (`p0`, `p0b`, `p0c`). The home page's "From the vault"
  draws earlier meetings at random. Viewed: same layout, different meetings
  (`shots/before/p0b-public-chromium-public-390_.png`, `shots/after-f1/p1-public-chromium-public-390_.png`).
- `adminNavInDom` is 0 on every public capture.

**Screenshots viewed** (Read; `shots/before/`, `shots/after/`):

- Chromium 390 `/admin/nl-search`, Tab onto the first "Marcus Bontempelli" link.
  - Before: only a sliver of its ring at the table's left edge; the table scrolled to Reason/Confidence/Review.
  - After: the link is at the table's left edge with its whole focus ring.
- Firefox 390 `/admin/settings` "Send test".
  - Before: its lower quarter is under the tab bar.
  - After: fully above the bar with its whole ring.
- Firefox 390 `/admin/data-editor` "Match sheet".
  - Before: under the bar.
  - After: clear of the bar with its ring.
- `shots/after-f1/` keeps the f1 captures:
  - `/admin/audit`, the measurement that led to A1;
  - f1's "Send test", the same as f2's.

**Pass criteria:**

1. **Met.** Chromium 390 `/admin/nl-search` off-screen goes from 30 to 0. The capture shows the whole ring.
2. **Met for the G-1 controls; one qualification.**
   - Steps partly covered by the tab bar: 7 to 0. Same-data pair 6 to 0. The "Send test" capture is clear.
   - Firefox 390 still has 1 wholly covered tall-region step. It sits at the same position in base and fix (sandwich),
     and the declaration and A1 leave tall regions to the browser.
3. **Met against same-data base runs.** In the sandwich the fix is never above the base.
   - g0 against a2 differ only on the row-growing pages.
   - The rail metrics are equal or lower: Chromium ring bottom 13 to 12; Firefox rail clip and ring bottom 14 to 13,
     with base-to-base variation of 4-5 on the sandwich routes.
4. **Met on `/players`, and on `/clubs`, `/seasons/2019` and `/draft` as well.** `/` is non-deterministic on the
   base build itself.
5. **Met.** The screenshots above were viewed.

WebKit 26.5 after: see §3b. (The WebKit run was on `fix-f2`; A2 below changes only sticky/fixed-contained and sub-pixel cases.)

### 2a. After review RO: amendment A2 (build `fix-f3`, commit `490849db`)

Fixes from review RO, measured on `fix-f3` against the same database:

- **RO-01, criterion 6.** Consent cookie absent (banner up). `/admin`, `/admin/settings` and `/admin/nl-search`, 70 Tab
  steps each. Tool: `tools/consent-walk.cjs`; results: `results/cw-*.json`.

  | Engine | Viewport | Page scrolls on steps whose focus is inside the sticky rail: base / `fix-f2` / `fix-f3` | Short content controls left under the banner: base / `fix-f2` / `fix-f3` |
  |---|---|---|---|
  | Firefox 153 | 1440x800 | 0 / 12 (255 px per route) / **0** | 17 / 1 / 1 |
  | Firefox 153 | 1440x600 | 0 / not run / **0** | 18 / - / 1 |
  | Chromium 151 | 1440x800 | 0 / 12 (278 px per route) / **0** | 17 / 1 / 1 |
  | Chromium 151 | 1440x600 | 0 / not run / **0** | 20 / - / 1 |

  - The rail links stay under the banner in all three builds: Firefox 5 at 800 and 7 at 600; Chromium 4 at 800 and 8
    at 600. Page scroll cannot move them, and the fix no longer tries.
  - The extra page scrolls the fix makes on these walks all land on content controls, and none of those is still
    covered after the scroll.
  - The one content control left covered is the footer's `admin@afldb.com` link at the end of `/admin`: the page
    cannot scroll further, so the base build leaves it covered too.
- **RO-02.** Exact geometry per Tab step at 390x800 on `/admin/admins`, `/admin/settings` and `/admin/data-editor`,
  90 steps each, controls up to half the viewport tall. Tool: `tools/run-ring.sh`; results:
  `results/ring-geom.txt`.

  | Build | Firefox: box under the tab bar / only the ring under it | Chromium: box / ring only |
  |---|---|---|
  | base | 12 / 0 (includes "Sign out" at bottom 747.6 px, 0.6 px under) | 9 / 13 |
  | `fix-f3` | **0 / 0** | **0 / 0** |

- **G-1/G-2 and the rest, re-measured on `fix-f3` (consent declined).** Tool: `run-g`; results:
  `results/a3-*`, `results/s3-*`.
  - Equal to `fix-f2` on every metric in both engines at 390 and 1440.
    - Chromium 390 `/admin/nl-search`: 0.
    - Firefox 390 partly covered: 0.
    - Wholly covered: 1, the tall "Last 15 events" region (base too).
  - `/admin/settings` and `/admin/data-editor` G-1 steps: 0.
  - `/admin/audit` region: top 417.7, scrollY 0, as base (`results/audit-geom-f3.txt`).
  - Public captures (`results/p3-*`): byte-identical to base for the same 16 of 16 (`/` excluded, as above).
- **Screenshots viewed** (`shots/after-f3/`):
  - nl-search link with its whole ring at the table edge;
  - "Send test" clear of the tab bar;
  - "Match sheet" clear of the tab bar.
- **Criterion 6: met.**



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
  caret, not the whole field); 1440: 0 covered.
- **Admin pages, WebKit, focus walk, after (`fix-f2`, `results/wk-admin-fix2-fw.json`):** 390: partly covered 9 -> **0**,
  centre covered 3 -> **0** (`/admin/settings` 5 -> 0, `/admin/data-editor` 3 -> 0, `/admin/admins` 1 -> 0); 1440
  unchanged (0 covered; the 2 off-screen-centre steps are `/admin/settings` textareas at top 773.6 px in base and fix;
  ring bottom 10 -> 10). The f1 build gave the same figures at 390 (`results/wk-admin-fixf1-fw.json`).

Results: `results/wk-*.json`; probes `tools/o-val-probe.cjs`, `tools/o-probe.cjs`.
