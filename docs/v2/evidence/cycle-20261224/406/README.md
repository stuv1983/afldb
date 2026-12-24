# ISSUE-406 accessibility and visual residuals: cycle 24 Dec 2026 (c24), Stream A

Owner instruction 24 Dec 2026 section 7: "I approve scoped improvements that make text and focus indicators clearer
without unnecessarily changing the designs." The stored design stays Classic; no design is saved or activated anywhere
shared. Everything below was measured on isolated production builds on streamanator (private PostgreSQL 16 cluster on
55945, database `afldb_v2_a24app_test`, a copy of the seeded and bridged base, rebuild `AFLDB-FINAL-VALIDATION PASSED: 91
checks`), loopback app ports 3810-3819 only. Production, shared DEV and `afldb_test` were not contacted.

## 0. Visual Evidence declaration (CLAUDE.md section 15)

Timing, stated exactly: changes C1 and C2 were drafted in the working tree first; this declaration is committed before
their code commit, before any build of them and before any after-measurement. Later amendments are committed before
the code commit they cover.

| Change | What renders differently | Target viewports | Screens and states | Reference |
|---|---|---|---|---|
| **C1** consent-banner spacer (review RA-11; WCAG 2.2 SC 2.4.11) | Only while the consent banner is unanswered: the page gains empty space at its end equal to the banner's measured height, so the last controls (footer links) can be scrolled above the banner; the root `scroll-padding-bottom` adds the banner height, so a focused control is scrolled clear of it. Nothing changes after the banner is answered, nor for a visitor who has answered. | 320x568, 390x600, 390x800, 1024x800, 1440x800 | Every page's end (footer) with the banner unanswered, Classic and the three designs; Tab and Shift+Tab walks | The page as it is now with the banner answered (the spacer has no paint; the banner is unchanged) |
| **C2** home `.try-chips` strip (declared residual, both engines) | At 640 px and narrower, Tab to a chip in the horizontal chip strip under the home search scrolls the strip so the chip is wholly inside it (it was left 17-83 % clipped). No style change. | 320, 390 | Classic home, Tab and Shift+Tab through the chips | Classic home at 1024/1440, where the chips wrap and nothing is clipped |

Further changes for measured failures are declared as amendments below before their code commit.

**Amendment C3 (declared before any C3 code was drafted).**

| Change | What renders differently | Target viewports | Screens and states | Reference |
|---|---|---|---|---|
| **C3** viewport-edge reveal (declared residuals: the designs' Firefox centre off-screen steps, Footy Record 34, Stats Desk 12, Club Archive 33-34; Classic Firefox desktop `/draft` cards at the viewport bottom) | On keyboard focus only, a focused control left partly past the top or bottom edge of the viewport is scrolled until it is wholly inside it, with the 4 px ring gap. Firefox leaves such a control where it is; Chromium already scrolls it, so Chromium should not change. Controls taller than half the viewport, and controls inside fixed or block-sticky chrome, are left alone. No style change. Classic public pages and the three designs; the admin shell is unchanged. | 390x800, 1024x800, 1440x800 | Footy Record, Stats Desk and Club Archive `/`, `/draft`, `/clubs/footscray` (Shift+Tab and Tab); Classic `/draft` at 1024/1440 | The same steps in Chromium, which already scrolls them into view |

**Amendment C4 (declared before any C4 code was drafted): Classic measured text and field failures** (probe `c-probe.cjs`,
base `4930000b`, Chromium 151 and Firefox 153, section 1):

| Change | What renders differently | Target viewports | Screens and states | Reference |
|---|---|---|---|---|
| **C4a** light `--accent` (and `--focus`) `#765913` -> `#715511` | Classic light accent text, links, rules and the focus ring about 4 % darker. Measured: an accent link in a hovered table row 4.31:1 on `--bg-hover` (needs 4.5); the accent badge ("P") 4.35:1 on `--accent-subtle`. After: 4.60 and 4.64. Dark unchanged. | 390, 1440 | Every Classic page in light; table rows under the pointer; player pages' badges | Classic light as it is now |
| **C4b** light `--draw` `#8a6d1f` -> `#6e5616` | Draw results ("D") and `badge-warn` ("Wooden spoon") darker. Measured 3.83:1 on `--bg`; after at least 4.60 on all four light surfaces. Dark unchanged. | 390, 1440 | Player and club pages | as above |
| **C4c** light `--win` `#3f6b34` -> `#3a6331`, and (added before the code commit, found by the C4 contract test) light `--loss` `#9c3b2e` -> `#9a3a2d` | Wins ("W") a shade darker: 4.11:1 on `--bg-hover` (a hovered row), 4.40 on `--bg-subtle`; after 4.60 and 4.92. Losses ("L", `badge-danger`) imperceptibly darker: 4.49:1 on `--bg-hover`; after 4.59. Dark unchanged. | 390, 1440 | Player and match pages, rows under the pointer | as above |
| **C4d** Classic placeholder `--text-faint`, opacity 1 | Placeholder text in Classic and staff fields darker (Chromium default `#757575` 3.94:1, Firefox default 3.49:1 on `--bg-raised`; after 5.89 light, 5.01 dark). Design fields keep their own rules. | 320, 390, 1440 | Home and `/search` boxes, `/players` filters, `/admin/login` | as above |
| **C4e** Classic field colours for untyped, `email` and `password` inputs and textareas outside a design root (revised before the code commit: colours and a 1 px border only) | `/admin/login`'s fields and the admin forms' untyped inputs and textareas take the Classic field colours (raised fill, Classic text) and the same 1 px border as the other Classic fields, instead of the browser default, which in dark mode is a grey `#3b3b3b` box whose placeholder measured 2.43:1. Their padding and font are unchanged (*corrected 24 Dec 2026 (b), review RA24-01: this row first said "size, padding and font"; the 1 px border replaces the browser's 2 px one, so a field is 2 px smaller in each dimension its content sizes; cycle c24b E3 gives these fields a 24 px minimum height*). | 320, 390, 1440 | `/admin/login`; admin forms (signed-in synthetic admin, isolated build only) | the other Classic fields |
| **C4f** Classic field border (revised before the code commit: no new root token) | The border of Classic text, search, number, email and password inputs, textareas and selects is `--border-strong` mixed 35 % towards `--text` (`color-mix`): light `#797267`, dark `#7c7f7f`. The border is the only thing that marks the field (its fill is 1.1:1 against the page), and it measured 1.84:1 (light, on `--bg-subtle`) and 2.01:1 (dark), against 3:1 for SC 1.4.11. After: 3.12-4.06 (light) and 4.06-4.91 (dark) on the four surfaces. The focused border (`--focus`) is unchanged; `--border-strong` itself is unchanged, so rules and other borders do not move, and no design token set changes. | 320, 390, 1440 | `/players` filters, home search, `/admin/login`, admin forms | as above |

**Amendment D (declared before any D code was drafted): measured failures inside the designs** (base `4930000b` builds of
Footy Record and Stats Desk, c-probe Chromium 151 and Firefox 153; Club Archive is measured next and gets its own entry if it
fails). Each change is the smallest token or rule that clears a measured failure; no layout, typeface or palette identity moves.

| Change | What renders differently | Target viewports | Screens and states | Reference |
|---|---|---|---|---|
| **D1a** Footy Record light `--draw` `#8a6410` -> `#805e0f` | Draw results ("D") a shade darker. Measured 4.40:1 in a row under the pointer (`--bg-subtle`); after 4.89 (`--bg` 5.29, `--bg-hover` 4.58). Dark unchanged. | 390, 1440 | Footy Record player, club and match tables | Footy Record light as it is now |
| **D1b** Footy Record placeholder in the reused Classic fields (`.filter-grid`, `.filter-range`, `.search-box-form`) at the design's `--text-faint`, opacity 1 | The filter boxes' placeholder text ("Search players", "Min", "Max") is darker in light and lighter in dark. Measured 3.79:1 (Firefox light, `#84827e`) and 3.60:1 (Chromium dark, `#757575`); after 7.37 and 5.96. The design's own search box is not touched. | 390, 1440 | Footy Record `/players`, `/records/*` filters, `/search` | as above |
| **D2a** Stats Desk border of the reused Classic fields (`.filter-grid`, `.filter-range`, `.search-box-form` inputs and selects), unfocused only: the design's `--border-strong` mixed 45 % towards its `--text` | The filter boxes', selects' and the `/search` box's 1 px edge darker in light (`#7e8782`) and lighter in dark (`#87948d`). The edge is what marks these fields (white fill on near-white): measured 1.34:1 (light) and 1.84:1 (dark) against 3:1 for SC 1.4.11; after 3.40-3.70 (light) and 5.17-5.86 (dark). Focused fields keep the `--focus` border; the design's own header search is not touched. | 390, 1440 | Stats Desk `/players`, `/records/*` filters, `/search` | Stats Desk as it is now |
| **D2b** Stats Desk placeholder in the same reused fields at the design's `--text-faint`, opacity 1 | Placeholder text darker in light, lighter in dark. Measured 3.55:1 (Chromium dark); after 5.90 (light) and 6.17 (dark). | 390, 1440 | as D2a | as above |

Mechanism of D1b, D2a and D2b (revised before any D code was committed): design CSS may not name Classic classes such as
`.filter-grid` (the scoping contract in `tests/site-design.test.ts`), so the rules live in `globals.css` at the Classic field
rule's own specificity, where every design rule (prefixed, so at least four classes) still wins. In effect: the C4d placeholder
rule and the C4f border rule apply inside the designs too, but only to fields that a design does not style itself (the reused
Classic filter and search fields measured above); Stats Desk sets one token, `--ds-field-edge-mix: 45%`, and the others keep the
Classic 35 %. A design's own fields (Footy Record's search, Stats Desk's header search, Club Archive's fields) keep their own
rules and do not change. C4e (field colours for untyped, email and password inputs) stays Classic-only.

**Amendment D2c (declared before any D2c code was drafted; found by the Stats Desk after-measurement of `bb520b44`).** The
`/players` filter selects in Stats Desk sit inside `.ds-reused`, whose own Stats Desk rule sets their border to
`--border-strong`, so the D rule (at the Classic field specificity) does not reach them: still 1.34:1 (light) and 1.84:1
(dark) after D.

| Change | What renders differently | Target viewports | Screens and states | Reference |
|---|---|---|---|---|
| **D2c** Stats Desk `.ds-reused select` border: the design's `--border-strong` mixed `--ds-field-edge-mix` (45 %) towards its `--text`, the same edge as D2a | The `/players` filter selects ("Any club", "Any season") take the same darker light / lighter dark 1 px edge as the filter text boxes next to them (after: 3.40 light, 5.17 dark on `--bg-subtle`). Nothing else in the rule changes. | 390, 1440 | Stats Desk `/players` filters, light and dark | Stats Desk as it is now; the D2a text boxes beside them |

**Amendment D, Club Archive entry (written after the Club Archive base measurement, which finished after the D code commit
`447ede9e`; no Club Archive code was written).** The D mechanism declared above (the zero-specificity placeholder rule reaches
the reused Classic fields a design does not style itself) already covers the one Club Archive failure, so nothing further
changes:

| Change | What renders differently | Target viewports | Screens and states | Reference |
|---|---|---|---|---|
| **D3** Club Archive placeholder in the reused Classic fields (`.filter-grid`, `.filter-range`) at the design's `--text-faint` (by the D rule, no Club Archive CSS) | Placeholder text ("Search players", "Min", "Max") darker in light, lighter in dark. Measured 4.34:1 (Chromium light, `#757575`), 3.40:1 (Firefox light, `#8a8680`) and 3.72:1 (Chromium dark); after 6.26 (light) and 6.19 (dark). | 390, 1440 | Club Archive `/players`, `/records/*` filters | Club Archive as it is now |

Not a failure (judgement): Club Archive's header search hides its placeholder at narrow widths on purpose (its colour equals
the field, 1.00:1) because the visible label carries the same words (`club-archive.css`, V-2); a hidden placeholder is not
text content. Unchanged.

**Amendment C4g (declared before any C4g code was drafted): two staff fields the C4f rule cannot reach** (base admin pass,
synthetic super admin on the isolated build only, Chromium 151, 320/390/1440):

| Change | What renders differently | Target viewports | Screens and states | Reference |
|---|---|---|---|---|
| **C4g** `/admin/player-links` search box: the inline `border: 1px solid var(--border, #ccc)` is dropped so the Classic field rule (C4f edge) applies; `/admin/audit` date inputs: `.audit-filters input[type='date']` takes the same C4f edge | The player-links search edge measured 1.35:1 (light) and 1.43:1 (dark) and the audit date edge 1.84:1 / 2.01:1, against 3:1; after, the C4f values (at least 3.12 light, 4.06 dark). The search box keeps its inline size, padding and radius. | 320, 390, 1440 | `/admin/player-links`, `/admin/audit` (signed in, isolated build) | the other Classic fields |

**Amendment C4h (declared before any C4h code was drafted; found by the admin after-measurement of `736412d4`).** The
`/admin/settings` search-placeholder preview box (a read-only, focusable text input) has an inline
`border: 1px solid var(--border-strong)`, so it kept the 1.84:1 (light) and 2.01:1 (dark) edge.

| Change | What renders differently | Target viewports | Screens and states | Reference |
|---|---|---|---|---|
| **C4h** `/admin/settings` placeholder preview input: the inline border is dropped so the Classic field rule (C4f edge) applies | The preview box's 1 px edge is darker in light and lighter in dark (after at least 3.12 / 4.06). Its padding, radius, fill and size are unchanged. | 320, 390, 1440 | `/admin/settings`, search placeholder section (signed in, isolated build) | the other Classic fields |

**Amendment C5 (declared before any C5 code was drafted; found by the admin after-measurement of `736412d4`, SC 2.1.1).**
Two admin tables scroll sideways at 320 and 390 px but hold nothing focusable: "Recent activity" on `/admin` and the
events table on `/admin/audit`. They were reached only because Chromium 151 and Firefox 153 make such a scroller
focusable themselves; WebKit and Safari do not, so there a keyboard user could not scroll them. The repository's own
pattern (`src/app/players/[slug]/page.tsx`, the designs' table scrollers) is `tabIndex={0} role="region" aria-label`.

| Change | What renders differently | Target viewports | Screens and states | Reference |
|---|---|---|---|---|
| **C5** `/admin` "Recent activity" and `/admin/audit` events table wrappers (and, by inspection, the same page's edits table) take `tabIndex={0} role="region" aria-label` | Nothing at rest. On keyboard focus the table wrapper shows the Classic 2 px focus ring, as the player page's career table already does, and arrow keys scroll it. | 320, 390, 1440 | `/admin`, `/admin/audit` (signed in, isolated build), wrapper focused | the player page's "Career and biography" region |

Not in this cycle (recorded as follow-up, section 4): other admin fields with inline borders on routes this pass did not measure
(`src/app/admin/player-links/afl-api/AflApiAdjudicationForm.tsx` textareas, `src/app/admin/content/*`, `src/app/admin/data-editor/*`
inline `--border-subtle` panels and fields).

Not changed (judgement, recorded in section 4): the inactive sort glyph `↕` (opacity 0.2, `aria-hidden`; the header text is the
control and `aria-sort` carries the state); disabled pagination buttons (inactive components, exempt from 1.4.3 and 1.4.11).

## 1. Method

- **Builds.** Base `4930000b` (`b0`) and fix builds (`f1` = `bb520b44` for Footy Record and Club Archive, `447ede9e` for the
  Classic public pass; `f2` = `736412d4` for Classic admin (first after-pass) and Stats Desk; `f3` = `e1f4b118`, the final
  head, for Classic admin and the Classic axe run) of each design, `AFLDB_SITE_DESIGN=<design>` at
  build time, one loopback worker each. Each build's compiled head is recorded in `A/out/<build>/HEAD` on the host and
  quoted below.
- **Engines.** Playwright 1.62.1: Chromium 151 and Firefox 153 on streamanator (Linux); WebKit 26.5 from the Windows
  workstation through an SSH tunnel to the same loopback port (WebKit cannot start on the Linux host). **Playwright WebKit
  is not Safari**; nothing here is a Safari result. Windows Firefox could not be launched (its bundled build is missing
  `msvcp140_1.dll` on this workstation; no global install was allowed), so the Windows Firefox 390 eyeball stays an owner
  item.
- **Colour probe `tools/c-probe.cjs`** (new this cycle). For every text node group it takes the computed colour and
  composites the paint stack under the text (`elementsFromPoint`, plus table rows and row groups, which hit testing
  skips, so a hovered `tr` background counts), applying opacity and alpha. It reports per category (body, chrome,
  control, link, note, secondary label, table header, table cell, and the same in a row under the pointer), with the
  tokens that produced each colour. It also measures placeholders, the edge or fill that marks each field against its
  surroundings (SC 1.4.11), the focus ring of one control per Tab signature against the colour next to it (SC 1.4.11,
  2.4.7; ring width noted for 2.4.13, AAA, note only), link hover colours, `:visited` rules (none exist), scroll regions
  and how a keyboard reaches them (SC 2.1.1), page-level horizontal scroll at 320 px and at 640 px (= 1280 px at 200 %
  zoom, SC 1.4.10), and new clipping under the SC 1.4.12 text-spacing override. 13 public routes (home, players, a
  player, season 2026, fixtures, a club, a match, draft, a record, a search, coaches, admin sign-in, not-found) at 390
  and 1440 in light and dark, plus 320 and 640 for reflow and spacing. Disabled controls are reported apart (exempt).
  Native checkboxes and radios are drawn by the browser, so their edge is not measurable from CSS (excluded).
- **Keyboard walks `tools/a-probe.cjs`** (the cycle 23 Dec (b) probe, port check changed to 381x): 60 Tab and 60
  Shift+Tab steps per route; consent declined at 320/390/1024/1440 x 800 (WebKit 390/1440 by `element.focus()` in tab
  order, because WebKit's default Tab skips links), and the banner unanswered at 1440x800, 390x600 and 320x568.
  "Covered" means none of the target's 24 sample points is visible; for those rows `tools/strip-check.cjs` measures the
  exact visible strip between the fixed or sticky chrome (SC 2.4.11 fails only when the strip is 0 px).
- **Admin.** A synthetic super admin in the private database only (no shared account touched), signed in by TOTP;
  8 admin routes at 320/390/1440 light and dark, plus a 390 walk (`tools/run-admin.sh`).
- **axe-core** lane (`npm run test:a11y` config, `playwright.a11y.config.ts`, loopback only) on every fix build.
- **Screenshots** `tools/shots.cjs`: the same named states on the base and fix builds (before/after pairs).

## 2. Results: colour, fields and focus rings (ratio, required, pass/fail)

The full generated tables are in `summaries/TABLES.md`. The per-category worst pairs (ratio, required, pass/fail, tokens
and an example element per category, theme and engine) are in `summaries/c-<design>.md` and `summaries/c-admin.md`. The raw
probe output is in `results/*.json.gz`. Required values: text 4.5:1 (3:1 for large text, applied from the computed size and
weight); placeholder 4.5:1; field edge or fill 3:1 against its surroundings (SC 1.4.11); focus ring 3:1 against the
colour next to it (SC 1.4.11; SC 2.4.7 visible). In the "After" column, "pass" means no measured pair is below its
required ratio in any engine.

**Text, base `4930000b` versus fix builds (13 public routes x 390/1440 x light/dark per engine = 52 pages):**

| Design | Failing pairs before (worst pair, ratio vs required) | After | Result after |
|---|---|---|---|
| Classic | 16 groups: hovered-row accent link 4.31 (4.5); `badge` text 4.35; `--draw` "D" 3.83; `badge-warn` in a hovered row 3.23 | 0 groups (worst hovered-row link 4.60, badge 4.64, row-hover faint 4.54 light; 4.57 dark) | pass (C4a-c) |
| Footy Record | 1 group: draw "D" in a hovered row 4.40 (4.5) | 0 | pass (D1a) |
| Stats Desk | 0 | 0 | pass (no text change) |
| Club Archive | 0 | 0 | pass (no text change) |
| Classic admin (8 routes x 320/390/1440 x light/dark = 48 pages, synthetic super admin) | 28 groups: badge 4.35, hovered-row link 4.31, `badge-warn` in a hovered row 3.23 | 0 | pass (C4a-c) |

The inactive sort glyph `↕` (opacity 0.2, `aria-hidden`, 1.26-1.73:1) is counted apart in every table and is unchanged
(judgement item J1, section 4). Disabled pagination buttons (2.66 light, 3.80 dark) are inactive components, exempt
under SC 1.4.3 and 1.4.11, and are listed apart by the probe.

**Placeholders and field edges (minimum over every field the probe found; native checkbox and radio excluded):**

| Design | Engine | Placeholder min before -> after (4.5) | Field edge min before -> after (3) |
|---|---|---|---|
| Classic | Chromium 151 | 2.43 -> 5.01 | 1.84 -> 3.35 |
| Classic | Firefox 153 | 3.49 -> 5.01 | 1.84 -> 3.35 |
| Classic | WebKit 26.5 (not Safari) | 2.01 -> 5.01 | 1.84 -> 3.35 |
| Footy Record | Chromium | 2.43 -> 5.01 | 3.55 -> 3.72 |
| Footy Record | Firefox | 3.79 -> 5.01 | 2.49 -> 3.72 |
| Footy Record | WebKit | 2.31 -> 5.01 | 3.09 -> 3.72 |
| Stats Desk | Chromium | 2.43 -> 5.01 | 1.34 -> 3.40 (f2; f1 still 1.34 on the `/players` selects, hence D2c) |
| Stats Desk | Firefox | 3.60 -> 5.01 | 1.34 -> 3.40 |
| Stats Desk | WebKit | 2.35 -> 5.01 | 1.34 -> 3.40 |
| Club Archive | Chromium | 2.43 -> 5.01 | 3.55 -> 3.72 |
| Club Archive | Firefox | 3.40 -> 5.01 | 2.49 -> 3.72 |
| Club Archive | WebKit | 2.22 -> 5.01 | 3.09 -> 3.72 |
| Classic admin | Chromium | 2.43 -> 5.01 | 1.35 -> 3.35 (f3; f2 still 1.84 on the `/admin/settings` preview, hence C4h) |
| Classic admin | Firefox | 3.49 -> 5.01 | 1.35 -> 3.35 (f3) |

The 2.43 rows are the `/admin/login` fields in dark (the browser default placeholder on the browser default field). Every
design renders `/admin/login` in Classic, so that row appears in each design's table. Excluded from the placeholder minimum: Club
Archive's header search placeholder, which is hidden on purpose at 390 (1.00:1, judgement item J4).

*Note added 24 Dec 2026 (b), review RA24-03:* the Footy Record and Club Archive field-edge rows are that same Classic-rendered
`/admin/login` page (2.49 -> 3.72). Those two designs' own fields did not change; they measured at least 13.7:1 before and after.

**Focus rings:**
- One control per Tab signature per engine and theme: Classic 78-103, the designs 95-171 (plus 4-7 on the Classic `/admin/login` page in each design run), admin 130-140.
- Worst ring after, against the colour next to it:
  - Classic 5.44-5.45 (light) and 9.27 (dark);
  - Footy Record 5.44;
  - Stats Desk 5.44;
  - Club Archive 5.37;
  - admin 4.92.
- 0 rings below 3:1 in Chromium and Firefox, before and after.
- WebKit flags 12 rings in Footy Record, before and after. All 12 are the same element: the `More` button in the dark nav
  bar (`button.ds-fr-more-button`, `#ffd24a` 3 px ring, offset 2 px). The top stroke of that ring sits above the bar, on the
  cream page, at 1.28:1; the other three sides are on the bar at 12.07:1. Screenshots `shots/fr-more-ring-*.png` show the
  same geometry in Chromium and Firefox (whose probe sampled a different side). This is judgement item J2 (section 4):
  the ring is identifiable, so it was not changed.
- Ring width is 2 px in Classic and 2-3 px in the designs. That is noted only, under SC 2.4.13 (AAA).

**Links, hover and visited:**
- Link hover colours: 0 below 4.5:1 in every design and engine:
  - 264 Classic hover states;
  - 276 Footy Record (275 in WebKit);
  - 348 Stats Desk (340 in Firefox);
  - 278 Club Archive.
- `:visited`: no rule exists in any stylesheet, so a visited link keeps its measured link colour.

## 3. Results: keyboard, sticky chrome, scrolling regions, reflow, text spacing

**Walk counts.** Each walk is 60 Tab and 60 Shift+Tab steps per route. Cells are steps / covered / partly under chrome /
partly clipped / centre off-screen (tall). In the WebKit rows, focus is moved in tab order with `element.focus()`. Full
tables are in `summaries/TABLES.md`. The rows that matter for the declared residuals:

| Walk | Design | Engine | Before | After |
|---|---|---|---|---|
| consent declined, 320/390/1024/1440 | Classic | Chromium | 4120 / 0 / 0 / 4 / 2 | 4120 / 0 / 0 / 0 / 0 |
| consent declined | Classic | Firefox | 3956 / 0 / 4 / 2 / 23 (8 tall) | 3956 / 0 / 4 / 0 / 8 (8 tall) |
| consent declined | Classic | WebKit | 1464 / 0 / 0 / 1 / 1 | 1464 / 0 / 0 / 0 / 0 |
| consent declined | Footy Record | Firefox | 4128 / 0 / 2 / 1 / 58 (24 tall) | 4128 / 0 / 2 / 1 / 24 (24 tall) |
| consent declined | Stats Desk | Firefox | 4176 / 0 / 2 / 0 / 29 (14 tall) | 4116 / 0 / 2 / 0 / 14 (14 tall); 1 page timed out on the busy host |
| consent declined | Club Archive | Firefox | 4120 / 0 / 0 / 0 / 68 (26 tall) | 4120 / 0 / 0 / 0 / 25 (25 tall) |
| banner unanswered 1440x800 | Classic / FR / SD / CA | Chromium | covered 11 / 0 / 10 / 11 | covered 0 / 0 / 0 / 0 |
| banner unanswered 1440x800 | Classic / FR / SD / CA | Firefox | covered 10 / 0 / 9 / 11 | covered 0 / 0 / 0 / 0 |
| banner unanswered 1440x800 | Classic / FR / SD / CA | WebKit | covered 11 / 0 / 10 / 11 | covered 0 / 0 / 0 / 0 |
| banner unanswered 390x600 | Classic / FR / SD / CA | Chromium | covered 22 / 11 / 22 / 22 | covered 0 / 0 / 0 / 0 |
| banner unanswered 390x600 | Classic / FR / SD / CA | Firefox | covered 24 / 11 / 20 / 22 | covered 4 / 1 / 0 / 1 |
| banner unanswered 320x568 | Classic / FR / SD / CA | Chromium | covered 22 / 11 / 22 / 22 | covered 0 / 1 / 0 / 1 |
| banner unanswered 320x568 | Classic / FR / SD / CA | Firefox | covered 25 / 11 / 22 / 22 | covered 4 / 1 / 1 / 1 |
| admin 390x800, signed in | Classic | Chromium | 600 / 0 / 0 / 0 / 0 | 664 / 0 / 2 / 0 / 2 (2 tall); f2 (before C5) the same, see note |
| admin 390x800, signed in | Classic | Firefox | 608 / 1 / 3 / 0 / 2 (2 tall) | 662 / 1 / 1 / 0 / 7 (7 tall) |

Admin note: the two admin tables grow with the audit data, and every probe sign-in adds rows (`/admin/audit` is 1,738 px
tall at f2 and 3,483 px at f3). The Chromium after rows are that tall table, with its centre below the viewport, and the ring
of the "Recent activity" wrapper touching the tab bar. They are identical at f2, before C5, so C5 did not cause them.

**What "covered" still means after the fix (SC 2.4.11).** "Covered" means none of the 24 sample points on the focused
element is visible. Every covered row after the fix is a tall scrolling table region, between 547 and 2170 px tall. For each one,
`tools/strip-check.cjs` re-ran the step and measured the exact visible strip between the sticky header and the banner or
tab bar (`summaries/strip-*.txt`). **Wholly hidden: 0 in every design and engine.**

| Build | Rows | Visible strip |
|---|---|---|
| Classic, Firefox, banner at 320x568 | 4 | 19, 20, 63 and 235 px |
| Classic, Firefox, banner at 390x600 | 4 | 38-89 px |
| Footy Record | 1 per walk | 317-392 px |
| Stats Desk, Firefox, 320x568 | 1 | 290 px |
| Club Archive | 1 per walk | 315-390 px |
| admin `/admin`, Firefox | 1 | about 64 px (row top 683 px; Classic tab bar top 747 px at 800 px, from its CSS) |

Under WCAG 2.2, SC 2.4.11 (AA) fails only when the component is entirely hidden. Partly obscured is the AAA SC 2.4.12. So
the remaining rows pass AA and are kept as the declared residual R1 (section 4).

**Other keyboard and layout checks:**
- **C1** keeps the page's last controls (footer links) reachable above the unanswered banner. The footer-covered counts
  (10-25 per walk) are 0 after.
- **C2** brings a focused `.try-chips` chip wholly into its strip: Chromium and Firefox `partClip` 4 and 2 -> 0.
- **C3** brings short targets the engine leaves off-screen into view: Firefox centre off-screen 23 -> 8 (Classic),
  58 -> 24 (Footy Record), 29 -> 14 (Stats Desk), 68 -> 25 (Club Archive). Every remaining one is a region taller than half the
  viewport, which C3 leaves alone on purpose: moving it would push its first row out of view.
  *Added 24 Dec 2026 (b), review RA24-02:* the before/after image pair, Windows Firefox 153, is
  [here](../../cycle-20261224b/406/shots/C3-draft-1440-before-after-winfirefox.png).
- **Horizontal-scroll regions (SC 2.1.1):** 94 per Classic theme pass. Each is either focusable itself (1) or reached
  through its own focusable cells (93); 0 regions are unreachable by keyboard. The designs show the same: 0 unreachable
  (their table scrollers carry `tabIndex={0}`).
- **Admin scroll regions (SC 2.1.1), the finding behind C5.** There are 16 per theme pass at 320/390. 4 of them hold
  nothing focusable and have no `tabindex`: "Recent activity" on `/admin` and the events table on `/admin/audit`, each at 320 and
  390. Chromium 151 and Firefox 153 reach them only because they make a scroller focusable on their own. WebKit does not:
  `tools/run-c5-webkit.sh` on the base build gives "wrapper not focusable" for both
  (`shots/before-webkit-admin-*-focus-*.png`, no ring). After C5: the WebKit re-run on `e1f4b118` (`f3`) focuses both wrappers and draws the Classic ring (`shots/after3-webkit-admin-*-focus-*.png`). The probe counts 0 regions without a keyboard path in Chromium and Firefox (8 of the 16 per theme are now focusable themselves).
- **Reflow (SC 1.4.10):** at 320 px, and at 640 px (= 1280 px at 200 % zoom), 0 pages with page-level horizontal
  scroll, in every design and engine.
- **Text spacing (SC 1.4.12 override):** 0 pages with new clipping, in every design and engine.

## 4. Residuals and judgement items (the declared list, each with its state)

| # | Item | State after this cycle | Why |
|---|---|---|---|
| R1 | Firefox tall table regions (all designs) | **Reduced, kept.** Wholly hidden 0; visible strip measured (above). | Firefox scrolls a focused region that is taller than the viewport only until its top edge shows. Moving it further would hide its first rows. It passes SC 2.4.11 AA; it is only partly obscured (SC 2.4.12 is AAA). |
| R2 | Footer under the unanswered consent banner | **Fixed** (C1): footer-covered steps 10-25 -> 0 in every design and engine. | |
| R3 | The banner's 40 % cover at 320x568 (225 of 568 px) | **Kept, by design.** It is the consent notice, which must be answered or dismissed; once answered it is gone. With C1, no control is wholly hidden behind it. | Shrinking the banner would change its approved layout; that is not a measured failure. |
| R4 | The designs' Firefox reverse-Tab off-screen steps | **Fixed for short targets** (C3): 58/29/68 -> 24/14/25, all of them tall. The tall ones are R1. | |
| R5 | Stats Desk tall regions and `.try-chips` | **`.try-chips` fixed** (C2, Classic and designs). The Stats Desk tall regions are R1 (strip 290 px). | |
| R6 | Windows Firefox 390 eyeball | **Owner item, not done.** Playwright's Firefox does not start on this workstation (missing `msvcp140_1.dll`; no global install allowed). Linux Firefox 153 was measured instead. | |
| R7 | Safari on real hardware | **Not validated.** Playwright WebKit 26.5 on Windows is not Safari. Every WebKit row here is labelled that way. | No Apple hardware in this cycle. |
| J1 | Inactive sort glyph `↕` (opacity 0.2, 1.26-1.73:1) | **Not changed (judgement).** | `aria-hidden` decoration: the header text is the control and `aria-sort` carries the state. The active arrow is at full colour. Owner may ask to raise it. |
| J2 | Footy Record `More` ring top stroke 1.28:1 over the page | **Not changed (judgement).** *Fixed 24 Dec 2026 (b) on the owner's decision, by a different rule than the one suggested here: [record](../../cycle-20261224b/406/README.md).* Three sides at 12.07:1. | The ring is identifiable. If the owner wants all four sides at 3:1, a one-line `outline-offset: -2px` on `.ds-fr-more-button` would draw it inside the bar. That is an owner design choice and is not applied. |
| J3 | Disabled pagination buttons | **Exempt.** | Inactive components (SC 1.4.3, 1.4.11). |
| J4 | Club Archive header search placeholder hidden at 390 | **Not a failure.** | It is hidden on purpose (V-2) because the visible label carries the same words. |
| J5 | Native checkbox and radio edges | **Not measured from CSS.** | They are drawn by the browser; out of scope for a CSS token fix. |
| J6 | best-practice `landmark-unique` in the designs (axe, moderate, not WCAG) | **Unchanged** (as in cycle 23 Dec (b)). | Not a one-line change. |
| R8 | Footy Record `/seasons/2026` at 320: one "Western Bulldogs" link 83 % visible inside its table cell, both engines | **Unchanged (partly clipped, not hidden).** | Same before and after. A partly visible target passes 2.4.11 AA. |
| J7 | Classic light faint and muted text almost the same colour (`#61594f` 5.38:1 against `--text-muted` 5.50:1; review RA R2-02 in c23b) | **Owner eyeball item, unchanged.** | Both pass 4.5:1. Telling them apart is a design choice, not a measured failure. |
| F1 | Other admin fields with inline borders on routes not measured here (`AflApiAdjudicationForm.tsx` textareas, `admin/content/*`, `admin/data-editor/*`) | **Follow-up.** | Outside the measured routes. The same one-line fix (drop the inline border) applies. |

## 5. axe-core (fix builds, 40 pages each, desktop and mobile, light and dark)

| Build | Passed | WCAG A/AA violations | Best practice | Incomplete (needs review, not failures) |
|---|---|---|---|---|
| Classic f1 | 40/40 | 0 | none | 30 |
| Footy Record f1 | 40/40 | 0 | `landmark-unique` 8 | 28 |
| Stats Desk f1 / f2 | 40/40 / 40/40 | 0 / 0 | `landmark-unique` 8 | 32 |
| Club Archive f1 | 40/40 | 0 | `landmark-unique` 28 | 28 |
| Classic f3 (`e1f4b118`, final head) | 40/40 | 0 | none | 30 |

The four `admin-login` pages in each design run render Classic, by design. That is why they show as "classic" in
`summaries/axe.txt`. Axe was not relied on alone: the measured tables above and the screenshots below are the evidence.

## 6. Screenshots (`shots/`, Chromium 151 unless named; before = base `4930000b`, after = fix build)

| State | Before | After | What to see |
|---|---|---|---|
| Classic `/players` fields 390 light / dark, 1440 light / dark | `before-chromium-fields-players-*.png` | `after-chromium-fields-players-*.png` | darker field edges (C4f) and placeholders (C4d) |
| Classic `/search` field 390 light / dark | `before-chromium-fields-search-*.png` | `after-...` | same |
| Classic `/admin/login` 390 light / dark, 320 dark | `before-chromium-login-*.png` | `after-...` | the browser default fields now take Classic colours and edge (C4e) |
| Classic player page rows 1440 light / dark, 390 | `before-chromium-rows-player-*.png` | `after-...` | hovered row: accent link, win/loss/draw text (C4a-c) |
| Classic banner unanswered, last step: 1440x800, 390x600, 320x568 light / dark | `before-chromium-c1-end-*.png` | `after-...` | the footer is reachable above the banner (C1) |
| Classic home `.try-chips` last chip 390 | `before-chromium-c2-chips-last-390.png` | `after-...` | the chip is wholly inside its strip (C2) |
| Classic admin player-links search 390 light / dark, audit dates 1440, 320 dark | `before-chromium-admin-*.png` | `after3-chromium-admin-*.png` | C4g edges |
| Classic admin settings placeholder preview 390, 1440 dark | `before-chromium-admin-settings-preview-*.png` | `after3-chromium-admin-settings-preview-*.png` | C4h edge |
| Footy Record fields, rows, banner (same states) | `before-fr-chromium-*.png` | `after-fr-chromium-*.png` | D1a, D1b; C1, C3 |
| Stats Desk fields (same states) | `before-sd-chromium-*.png` | `after2-sd-chromium-*.png` (fields, D2a-c), `after-sd-chromium-*.png` (others) | D2a-c, C1 |
| Club Archive (same states) | `before-ca-chromium-*.png` | `after-ca-chromium-*.png` | D3, C1 |
| Firefox banner states (all four designs) | `before*-firefox-c1-end-*.png` | `after*-firefox-c1-end-*.png` | C1 in Firefox |
| Classic admin table wrapper focused, `/admin` 390 and `/admin/audit` 320 dark: WebKit 26.5 (not Safari) | `before-webkit-admin-*-focus-*.png` (not focusable: no ring) | `after3-webkit-admin-*-focus-*.png` | C5: the wrapper takes focus and shows the ring |
| the same in Chromium | `before-chromium-admin-*-focus-*.png` (Chromium already focused the scroller) | `after3-chromium-admin-*-focus-*.png` | no change in Chromium: C5 only names the region |
| Footy Record `More` ring (judgement item J2) | | `fr-more-ring-{chromium,firefox,webkit}.png` | the top stroke over the cream page |

Admin table shots mask the actor column (Playwright `mask`), because it carries the synthetic admin's address. The colour changes are small on purpose (4-10 % darker or lighter). The pairs show that layout, palette and identity are
unchanged in each design.

## 7. Tests

- Windows, focused: `npx vitest run tests/site-design.test.ts`: 520 passed / 0 failed. `tests/admin-audit-viewer.test.ts` and
  `tests/auth.test.ts` (which read the C5 pages): 257 passed / 0 failed. Each new case was red against the
  code before its fix (the C4 case against the C3 CSS; D and C4 against the C4 CSS, 2 failed; C4g, D2c, C4h and C5 1 failed each), then green.
- Linux, full DB-free suite (streamanator, Node v22.23.2, `npm run -s test:unit`, `npm run -s typecheck`,
  `npm run -s lint:gate`):
  - at `bb520b44`: unit 14859 passed / 0 failed / 24 skipped (14883; test files 220 passed / 1 skipped), exit 0;
    typecheck exit 0; lint:gate exit 0 (ratchet 338 in 43 files, the baseline);
  - at the final code head `e1f4b118` (first run, under host load): unit 14859 passed / 1 failed / 24 skipped (14884), exit 1. The one failure is a 30 s timeout in `tests/db-test-rebuild.test.ts` ("the provider/match namespace is absent from every tracked AFL API data file": 55.0 s under load, 2.6 s at `bb520b44`). Re-run of that file alone at `e1f4b118`: 1221 passed / 1 skipped, exit 0 (the case in 1.0 s). typecheck exit 0; lint:gate exit 0 (338 in 43, the baseline). A second full run at the evidence head is in section 7a.
- The 24 skipped tests are the suite's declared DB and environment skips, including the seven ISSUE-413 Brownlow cases. A
  skip is not a pass.

### 7a. Full DB-free suite at the evidence head

At `ae5f827278e47ac58d385512fdac6e845079e115` (streamanator, Node v22.23.2, `tools/a-tests.sh`, 24 Dec 01:22-01:40Z):
preflight READY (0 blockers, 1 warning: `AFLDB_TEST_DATABASE_URL` unset, as designed for DB-free); `npm run -s test:unit`
**14860 passed / 0 failed / 24 skipped (14884; test files 220 passed / 1 skipped), exit 0**; `npm run -s typecheck` exit 0;
`npm run -s lint:gate` exit 0 (ratchet 338 errors in 43 files = the baseline). The commit after it changes only this
paragraph. Evidence check (`tools/dev/evidence-check.mjs` from `origin/main` `78b9ee1f`, `--range 4930000b..HEAD`): PASS, 0 new
findings, 5 baselined (all pre-existing lines of `tests/site-design.test.ts`); 346 binary files (the screenshots) not scanned.

## 8. Tools and files

`tools/`:
- probes: `c-probe.cjs`, `a-probe.cjs`, `strip-check.cjs`, `shots.cjs`;
- summarisers: `c-summ.cjs`, `c-table.cjs`, `walktab.cjs`, `fieldfail.cjs`, `axe-summ.cjs`;
- host runners: `build-serve.sh`, `build-chain.sh`, `run-c.sh`, `run-walk.sh`, `run-admin.sh`, `mk-admin.sh`, `run-shots.sh`,
  `run-axe.sh`, `a-tests.sh`;
- WebKit runner: `run-webkit-win.sh` (Windows, through an SSH tunnel to the host's loopback port).

Results: `results/*.json.gz`, named `<b0|f1|f2>-<design>-<kind>-<engine>`, where kind is:
- `c` colour;
- `r` reflow and spacing;
- `w` walk, consent declined;
- `wn`, `wn6`, `wn5` walks, banner unanswered at 1440x800, 390x600 and 320x568;
- `adm` admin.

The synthetic admin's address is replaced by `<synthetic-admin-email>`. The only address left is the public footer contact.
