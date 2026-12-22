# AFLDB-ISSUE-406 admin residual: sticky admin rail keeps keyboard focus in view (overnight 22-23 Dec 2026, Stream F)

Branch `claude/on-406-admin` from `origin/main` `84662707` (coordinator decision, 23 Dec). The runtime tree of
`84662707` is identical to `4c39faa9`, where the defect was measured: `git diff --stat 4c39faa9 84662707` changes only
files under `docs/` plus `issues.md`, `IssuesIndex.md` and `CHANGELOG.md`.

## 1. Declaration (Visual Evidence Mandate; written and committed BEFORE the change)

**Change.** One rule in `src/styles/globals.css`, scoped to the admin rail and to the widths where it is sticky:

```css
@media (min-width: 901px) {
  .admin-nav { max-height: calc(100vh - var(--header-h)); overflow-y: auto; overscroll-behavior: contain; }
}
```

**Why.** At 1440x800 the sticky `.admin-nav` (`top: var(--header-h)`) is 1,127 px tall, so its lower links take focus
wholly below the viewport (41 off-screen-focus steps per engine over 8 admin routes), and in Firefox, Shift+Tab near the
end of a page lands on its upper links under the sticky `.site-header` (6 wholly and 4 partly covered steps). Measured
on a loopback build of `4c39faa9`; an injected copy of the rule removed both (evidence in the return directory, carried
here in section 3).

**Target viewports.** 390x800, 768x800 (added, see Correction), 1024x800, 1440x800. At 390 and 768 the rail is `position: static` (900 px and narrower), so the
rule must not apply there; both are captured to show nothing changed.

**Affected screens.** Every page rendered by `src/app/admin/layout.tsx` for a signed-in staff user (the only place
`.admin-shell` / `.admin-nav` render). Measured and captured: `/admin`, `/admin/settings`, `/admin/player-links`,
`/admin/audit`, `/admin/data-editor`, `/admin/fixtures`, `/admin/nl-search`, `/admin/admins`. Not affected: the login,
invite and change-password screens (rendered without the rail).

**States.** Keyboard Tab (forward) and Shift+Tab (reverse) walks from the top of each page, up to 90 steps; captures at
the top of the rail (first links: the collapse toggle, Dashboard) and at the bottom of the rail (Database health ...
Sign out), as shipped and with the rule; the collapsed rail (toggle) must keep its current look.

**Public pages and every public design are untouched.**
1. Selector check (contract test in `tests/site-design.test.ts`): the new declarations exist in exactly one rule, whose
   selector is `.admin-nav` inside `@media (min-width: 641px)`; every `globals.css` selector that mentions `admin-nav`
   is an `.admin-*` selector; no design stylesheet (`frame`, `footy-record`, `stats-desk`, `club-archive`), `themes.css`
   or `layouts.css` mentions it; and the class `admin-nav` is rendered only by `src/app/admin/`.
2. Capture: one public page (`/players`) at 390, 768, 1024 and 1440 in Chromium and Firefox, before and after, compared
   byte for byte.

**Correction (made after the declaration commit `5009694d`, before any capture).** The contract test written with the
change failed on its first run: the rail is `position: static` at **900 px and narrower** (`@media (max-width: 900px)`
in `globals.css`), not only in the 640 px band. With `min-width: 641px` the bound would have applied to the static
disclosure between 641 and 900 px and could clip it. The rule's band is therefore `@media (min-width: 901px)`, exactly the
widths where the rail is sticky, and **768x800 is added as a target viewport** to show the static band is unchanged.
The injection experiment that motivated the change used 641 px but measured only 390 and 1440, where both bands agree.

**Amendment (declared 23 Dec ~03:05, committed BEFORE the amended rule is applied).** The first after-measurement of
`7bb2f713` (section 3) passed in Chromium but not fully in Firefox: Firefox does not scroll a focused element that is
already partly visible, so focused rail links were left partly clipped at the rail's edges (24 and 26 steps, up to 19-23
px), and on `/admin/fixtures` at 1024 one table wrap stayed 25% under the header (new on that route, 3 of 3 repeats). An
injection of `scroll-padding-block: 3rem` on the bounded rail (same build, `--inject-css`) removed the partly clipped
links and the header-covered step (Firefox: header-covered 0 at 1024 and 1440). The rule therefore gains one declaration:

```css
@media (min-width: 901px) {
  .admin-nav { max-height: calc(100vh - var(--header-h)); overflow-y: auto; overscroll-behavior: contain; scroll-padding-block: 3rem; }
}
```

Same target viewports (390, 768, 1024, 1440), same affected screens and states, same public-page check and same pass
criteria; everything in section 3 is re-measured on a rebuild with the amended rule, Chromium and Firefox.

**Pass/fail.** Pass if, after the change: off-screen-focus steps on the rail = 0 and header-covered steps = 0 at 1024
and 1440 in both engines; 390 and 768 results unchanged; the public captures identical; the focused rail link and its full
focus ring visible in the bottom-of-rail captures; the collapsed rail unchanged. Any failure is recorded as such, never
described as passing.

**Amendment 2 (review RF round 2, finding R2-D1, MED; declared 23 Dec ~03:45 (`67212f16`), committed BEFORE the rule changes (`7d7216a4`, 03:47)).** The
bounded rail clips its own padding box, and `overflow-y: auto` makes `overflow-x` compute to `auto` as well. The rail's
links overhang it by `margin-left: -0.5rem`, so in `9f06194b` the left side of every focused link's ring (2 px outline + 2
px offset) and the current page's accent bar (`box-shadow: inset 2px 0 0 var(--accent)`, drawn in the overhang) were
clipped, both engines, 1024 and 1440, every admin page. The earlier evidence did not catch this, and section 3's "full
focus ring" line for `9f06194b` was wrong (corrected there). A new probe metric measures the clipped side of the focused
rail control's ring and whether the current page's accent is inside the rail's clip box. Measured on the `9f06194b`
build, `/admin` and `/admin/settings`: left side clipped on 104 of 104 rail steps (up to 12 px) and the accent clipped on
4 of 4 walks, in both engines; the ring's top was also clipped 4 px on the collapse toggle (the rail's first control) and its
bottom 4 px on "Sign out" at the end of the rail. Before the change (base build): 0 left, 0 accent clipped. Two
`--inject-css` trials on the same build: inline room only (`padding-left: 0.75rem; margin-left: -0.75rem`) cleared the left side and
the accent but not the 4 px top and bottom clips. Inline plus block room cleared all of them. The only bottom clip left is
"Sign out" at 1440, 1.3-1.8 px at page scroll 0, against the viewport bottom: this is review R2-D2's recorded overhang, not the rail's clip. So the rule becomes:

```css
@media (min-width: 901px) {
  .admin-nav { max-height: calc(100vh - var(--header-h)); overflow-y: auto; overscroll-behavior: contain; scroll-padding-block: 3rem;
    padding-left: 0.75rem; margin-left: -0.75rem; padding-block: 0.25rem; margin-top: -0.25rem; }
}
```

0.75rem = the links' 0.5rem overhang + the 4 px ring; 0.25rem = the ring. The negative margins keep the rail where it was:
the first control and the first link's text sit at the same x as before (30.7 px at 1024, 32 px at 1440), and at page scroll
0 at the same y. One disclosed shift: once the rail sticks, its content sits 4 px lower than in `9f06194b` (first control at
76 px instead of 72 px, 4 px under the 72 px header), because sticky `top` places the border box, and the padding is
inside it. That gap is what keeps the toggle's top ring edge visible. Same viewports, screens and states as above.
Additional pass criteria: for the focused rail controls on `/admin` and `/admin/settings` at 1024 and 1440 in both engines,
0 steps with the left side of the ring clipped; the current page's accent bar inside the clip box on every walk; top and
bottom ring clips only where the viewport bottom causes them (R2-D2); and Dashboard, Database health and Settings
(current) captures that show the full four-sided ring and the accent bar, compared with the `b406-*` captures. All earlier
criteria (off-screen 0, header-covered 0, 390/768 unchanged, public identical) are re-measured on the rebuild.

## 2. Change

| Commit | What |
|---|---|
| `5009694d` | docs: this declaration, before the change |
| `f608128c` | fix: the bounded rail (`min-width: 641px`) + contract test in `tests/site-design.test.ts` |
| `7bb2f713` | fix: band corrected to `min-width: 901px` (the contract test caught it; see Correction) |
| `05ff44ca` | docs: the Amendment above, before the amended rule |
| `6a36a3f8` | fix: `scroll-padding-block: 3rem` on the bounded rail; the bounded-rule test pins all four declarations |
| `9f06194b` | test: the existing ISSUE-406 guard "no container scroll-padding" (written for pinned table columns, whose container padding re-scrolls every Tab) now admits exactly one container, `.admin-nav` in `(min-width: 901px)` with `scroll-padding-block` only; every other container, and the root rules, are pinned as before |
| `270a898e` | docs: evidence for after v2 |
| `67212f16` | docs: Amendment 2 (review R2-D1), before the rule change |
| `7d7216a4` | fix: inline and block room for the links' overhang and focus ring (`padding-left: 0.75rem; margin-left: -0.75rem; padding-block: 0.25rem; margin-top: -0.25rem`); the bounded-rule test pins all eight declarations and the `.admin-nav-group a` overhang they are sized for |

**Contract-test change, called out.** `9f06194b` edits an existing assertion. It is not loosened to fit output: the old
assertion forbade every non-root `scroll-padding`; the new one lists the only permitted one exactly (selector, media, the
single property) and fails on any other. The rail has no pinned column, which is what the original guard protected.

## 3. Results (streamanator, Node v22.23.2, Chromium 151.0.7922.34, Firefox 153.0)

Builds: **before** = `out/base-classic` (`git archive 4c39faa9`, runtime-identical to `84662707`); **after v1** =
`7bb2f713` (`out/w406-classic-v1`); **after v2** = `9f06194b` (CSS `6a36a3f8`; `out/w406-classic-v2`); **after v3** =
`7d7216a4` (review R2-D1; `out/w406-classic`, built CSS checked to carry the eight declarations). Isolated loopback
production builds, private seeded cluster, synthetic super admin, consent declined, 800 px tall viewports. Admin walks: 8
routes x Tab and Shift+Tab x 90 steps per width (`tools/run-406p.sh.txt`, `tools/f-probe.cjs.txt --mode admin`). "Rail"
counts only steps whose focus is inside `.admin-nav`; "partly clipped" is a focused rail control whose border box extends
past the rail's scrollport or the viewport (added during the run; the first before/after-v1 runs predate it, so their
clip column is "not measured" and `clip406-*` re-ran 1024/1440 with it). Tables: `admin-table-406.txt`,
`admin-table-406b.txt`, `admin-table-406c.txt` (after v3 `a406c-*` and a same-time before run `b406d-*` at 1024/1440),
`admin-table-r2d1.txt` (the R2-D1 injection trials).

**1024 and 1440 (the sticky band), summed over 16 walks per width.** After v3 is identical to after v2 in every column
below (Chromium: the same counts; Firefox: rail focus partly clipped 12 (max 14 px) at 1024 and 11 (max 19 px) at 1440, all
of them the rail element itself as Firefox's tab stop at page scroll 0; the 5 px "Sign out" clip at 1440 is gone), and its
off-screen and header-covered counts are 0 in both engines at both widths:

| Engine | Width | Rail focus off-screen (before → v1 → v2) | Rail focus under the header | Rail focus partly clipped | Any header-covered step (all content) |
|---|---|---|---|---|---|
| Chromium | 1024 | 54 → 0 → 0 | 0 → 0 → 0 | 61 (max 382 px) → 0 → 0 | 1 → 1 → 1 (`/admin/audit` `.table-wrap` on Shift+Tab, page content; plus 1 data-editor "Match sheet" partly hidden by its own container, not the header), identical in all three builds |
| Chromium | 1440 | 53 → 0 → 0 | 0 → 0 → 0 | 60 (max 382 px) → 0 → 0 | 0 → 0 → 0 |
| Firefox | 1024 | 53 → 0 → 0 | 6 (4 wholly) → 0 → 0 | 62 (max 382 px) → 24 (max 19 px) → 12 (max 18 px) | 6 → **1** → **0** |
| Firefox | 1440 | 50 → 0 → 0 | 5 (3 wholly) → 0 → 0 | 61 (max 382 px) → 26 (max 23 px) → 22 (max 23 px) | 5 → 0 → 0 |

- **After v1, Firefox 1024, not a pass:** `/admin/fixtures`, Tab, step 39: the 161 px `.table-wrap` stayed 25% under the
  header (top -32 px, page at its maximum scroll 249 of a 1,049 px document); 3 of 3 repeats after, 0 of 3 before,
  Chromium 0 (`results/rr406-*`, `results/gb406-*`, `shots/gb406-*`). Firefox leaves a partly visible focused element
  where it is, and the shorter page (the rail no longer lengthens it) changed where the walk reached that wrap. Gone in
  v2 (0 at both widths).
- **After v2, what remains in Firefox (all rail, none under the header):** (a) Firefox makes every scrollable box a tab
  stop, so the bounded rail itself takes one Tab and one Shift+Tab stop per walk; at page scroll 0 the rail starts 18
  px (1024) / 23 px (1440) below its stuck position, so its own box extends that far past the viewport (1024: all 12
  steps; 1440: 11 of the 22); (b) at 1440, at page scroll 0, "Sign out" at the rail's end is clipped 5 px by the viewport
  bottom for the same reason (the other 11). Neither is covered by author content; both clear once the page scrolls 18-23 px.
  Chromium does not make the rail a tab stop (it has focusable children) and shows 0.
- **Focus ring and current-page marker (review R2-D1; probe metric added for it: the sides of the focused rail
  control's ring, outline + offset, outside the rail's clip box or the viewport, and whether the current page's link
  starts inside the rail's clip box). Before and after v3: 8 routes, Tab and Shift+Tab, 312 rail steps and 16 walks per
  width, summed. After v2 was measured with the metric on `/admin` and `/admin/settings` only (104 rail steps, 4 walks
  per width; `r2d1x-a2-*`, the `9f06194b` build as built, no injection):**

  | Engine | Width | Before (`b406d`) | After v2 (`9f06194b`, 2 routes) | After v3 (`a406c`) |
  |---|---|---|---|---|
  | Chromium | 1024 | left 0; accent clipped 0/16 walks | left **104 of 104** (max 12 px); accent clipped **4/4**; top 4 (toggle), bottom 4 (Sign out) | left **0**; accent **0/16**; top 0; bottom 0 |
  | Chromium | 1440 | left 0; accent 0/16 | left **104/104**; accent **4/4**; top 4; bottom 2 | left **0**; accent **0/16**; top 0; bottom 10 (Sign out, max 1.8 px, page scroll 0, viewport bottom: R2-D2) |
  | Firefox | 1024 | left 0; accent 0/16 | left **104/104**; accent **4/4**; top 4; bottom 4 | left **0**; accent **0/16**; top 0; bottom 0 |
  | Firefox | 1440 | left 0; accent 0/16 | left **104/104**; accent **4/4**; top 4; bottom 3 | left **0**; accent **0/16**; top 0; bottom 11 (Sign out, max 1.3 px, page scroll 0, viewport bottom: R2-D2) |

  Before, the bottom side counts (60-62 per width, max 386 px) are the links below the fold. Rail position (`railPos`,
  `/admin`): the first control and the first link's text at x 30.7 px (1024) / 32 px (1440) in before, v2 and v3; at page
  scroll 0 at the same y; once stuck at y 76 instead of 72 (the disclosed 0.25rem). The collapsed rail is 50 px tall
  instead of 42 (the block padding), with its toggle where it was. At 768 (static rail, rule not applied) the ring of the
  rail's last control is clipped up to 4 px (Chromium) / 7.3 px (Firefox) by the viewport bottom on 8 steps, as the rail
  border box already was in after v2 (3 px); unchanged CSS there.
- **Non-rail page content, unchanged by the rule:** focusable `.table-wrap` scrollers taller than the view on
  `/admin/audit`, `/admin/data-editor`, `/admin/player-links`, `/admin/admins` and a "Save settings" / table "Sign out"
  button at the viewport bottom count as off-screen-centre in both builds (Chromium 1024: 2 → 2; Firefox 1024: 7 → 7,
  1440: 1 → 1).

**390 and 768 (rail static; rule does not apply):** the same-time before run (`b406c-*`) and after v2 (`a406b-*`) are
identical route by route and direction by direction in both engines; after v3 (`a406c-*`) is identical to after v2 route by
route in Chromium, and in Firefox except `/admin/admins`, where each probe login adds a session row with its own "Sign out"
button (page content; 390 fwd 5 vs 6 flagged steps, 768 fwd 2 vs 1) (Chromium 390 and 768: 1 header-covered, 2
off-screen-centre each; Firefox 390: 1 wholly + 11 partly covered by the public `.tab-bar`, 6 off-screen; Firefox 768: 0
covered, 5 off-screen, 8 steps on the static rail's "Sign out" clipped by at most 3 px at the viewport bottom). `.admin-nav` computes `max-height: none`,
`overflow-y: visible` there (`rail` field). (`/admin` and `/admin/audit` grow by one audit row per probe login, so only
same-time runs are compared row by row.)

**Rail geometry (`/admin`, `rail` field):** before, sticky, 1,127 px tall, not scrollable; after, sticky, `max-height`
728 px (= 800 - `--header-h` 72), scroll height 1,127; collapsed (one toggle press) 42 px tall in both. At 390 the toggle
opens the static disclosure (921 px) identically before and after.

**Public pages:** `/players` signed out at 390, 768, 1024, 1440 in both engines: full-page screenshots byte-identical
before and after (sha256 in `results/b406-public-*`, `results/a406-public-*`, `results/a406b-public-*`,
`results/a406c-public-*`, all eight after-v3 hashes equal to before; the after copies
were dropped from `shots/` as identical); `.admin-nav` absent from the DOM; the only stylesheet rule giving `.admin-nav` a
`max-height` is the bounded rule, as the contract test asserts.

**Screenshots, viewed (`sheets/`):** `r2d1/r2-{chromium,firefox}-{1024,1440}-{rev-Dashboard,fwd-Database_health,rev-Operations_centre,fwd-Sign_out}.png`
(the rail at 2x, before | after v2 | after v3, `/admin/settings`, where Settings is the current page): after v3 every
focused link (Dashboard, Operations centre, Database health, Sign out) has its ring on all four sides and Settings has its
accent bar, text column where it was before; after v2 the same captures show the ring without its left side, Sign out's
ring also without its bottom, and Settings without its accent bar (review R2-D1). `after-v3/` = the before | after-v3
set below for v3. `after-v2/rail-{chromium,firefox}-{1024,1440}.png` (`/admin/settings`, focused
Database health and Sign out on Tab, Dashboard and Operations centre on Shift+Tab; before: Database health below the fold
with no visible focus, Firefox Shift+Tab links under the header; after v2: the rail scrolls itself and each focused link
is in view. **Correction:** this paragraph earlier said each focused link "shows with its focus ring"; in after v2 the
ring's left side is clipped and the current-page accent bar is missing in every capture (review R2-D1), fixed in v3), `after-v2/rail-*-390-768.png`
(768 identical; at 390 the rail starts collapsed, so no rail-link captures), `after-v2/toggle-*.png` (collapsed/opened rail
identical), `after-v1/` the same for v1; `shots/a406-admin-firefox-_admin_settings-1440-fwd-Sign_out.png` shows the v1
Firefox clip that led to the Amendment.

**Tests and gates (`logs/`; workspace = `git archive` of the branch head, file hashes checked):**

| Run | Revision | Passed | Failed | Skipped | Exit |
|---|---|---|---|---|---|
| `vitest run tests/site-design.test.ts` with the new bounded-rail test, CSS of `84662707` | `f608128c` test | 489 | 1 | 0 | 1 (`unit-406-before.txt`) |
| same, with the fix | `7bb2f713` | 490 | 0 | 0 | 0 (`unit-406-after.txt`) |
| same, the amended bounded-rule test on the `7bb2f713` CSS | `6a36a3f8` test | 489 | 1 | 0 | 1 (`unit-406b-before.txt`) |
| site-design, site-design-parity, site-settings at `6a36a3f8` (before the guard edit) | `6a36a3f8` | 1,879 | 1 (the existing ISSUE-406 container guard) | 0 | 1 (`unit-406b-after-guard-fail.txt`) |
| same three files | `9f06194b` | 1,880 | 0 | 0 | 0 (`unit-406b-after.txt`) |
| `npm run typecheck` (heavy.sh) | `7bb2f713` | - | - | - | 0 (`typecheck-w406.txt`) |
| `npm run lint:gate` (heavy.sh; ratchet 338 in 43, at baseline) | `7bb2f713` | - | - | - | 0 (`lintgate-w406.txt`) |
| `npm run typecheck` (heavy.sh) while my `next build` ran in the same workspace | `6a36a3f8` | - | - | - | **2, invalid** (TS6053: `.next/types` rewritten by the build; `typecheck-w406b.txt`) |
| `npm run typecheck` (heavy.sh), test file at `9f06194b` | `9f06194b` | - | - | - | 0 (`typecheck-w406c.txt`, overlapped the build's last minutes) |
| `npm run typecheck` (heavy.sh), no build running | `9f06194b` | - | - | - | 0 (`typecheck-w406d.txt`) |
| `npm run lint:gate` (heavy.sh; 338 in 43, baseline) | `9f06194b` | - | - | - | 0 (`lintgate-w406c.txt`) |
| `vitest run tests/site-design.test.ts -t "ISSUE-406 admin residual"`, the R2-D1 test on the `9f06194b` CSS | `7d7216a4` test | 0 | 1 | 489 (`-t` filter, not run) | 1 (`unit-406c-before-css.txt`) |
| site-design, site-design-parity, site-settings | `7d7216a4` | 1,880 | 0 | 0 | 0 (`unit-406c.txt`) |
| `npm run typecheck` (heavy.sh), no build running | `7d7216a4` | - | - | - | 0 (`typecheck-w406e.txt`) |
| `npm run lint:gate` (heavy.sh; 338 in 43, baseline) | `7d7216a4` | - | - | - | 0 (`lintgate-w406d.txt`) |

**Pass/fail against section 1:** off-screen rail focus 0 and header-covered 0 at 1024 and 1440 in both engines: **PASS
for after v2** (after v1 failed Firefox 1024 by one header-covered step); 390 and 768 unchanged: **PASS**; public
captures identical: **PASS**; focused rail link with its full focus ring in the bottom-of-rail captures: **FAIL for after
v2 in both engines** (corrected: this line earlier read "PASS in Chromium"; the ring's left side was clipped on every rail
link and the current-page accent bar was missing, review R2-D1), **PASS for after v3** (four-sided rings in the viewed
captures; left side clipped on 0 rail steps, accent inside the clip box on 16 of 16 walks per width and engine; the only
ring clip left is Sign out's bottom edge at page scroll 0 at 1440, 1.3-1.8 px, by the viewport bottom: review R2-D2,
recorded, not passed); collapsed rail unchanged: **PASS** (v3: 8 px taller, toggle in place).

**After v3 against Amendment 2's criteria:** left side 0, accent 16/16 walks inside, top/bottom ring clips only at the viewport
bottom (R2-D2), off-screen 0 and header-covered 0 at 1024/1440 both engines, 390/768 unchanged (apart from the
`/admin/admins` session rows), public byte-identical: **PASS**.

## 4. Files

`results/` raw probe JSON (`b406-*` before, `a406-*` after v1, `a406b-*` after v2, `b406c-*` same-time before at 390/768,
`clip406-*` partial-clip re-runs, `a406c-*` after v3, `b406d-*` same-time before at 1024/1440 with the ring metric,
`r2d1x-*`/`r2d1y-*` the R2-D1 injection trials (`b` before, `a2` after v2 as built, `x` inline room only, `xb` inline and block room), `rr406-*` and `gb406-*` the `/admin/fixtures` repeats, `refine406-*` the scroll-padding
injection), `shots/`, `sheets/`, `logs/`, `tools/` (probe, drivers, summarisers, the injected candidate CSS, as run).
