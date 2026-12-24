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
| **C4e** Classic field colours for untyped, `email` and `password` inputs and textareas outside a design root (revised before the code commit: colours and a 1 px border only) | `/admin/login`'s fields and the admin forms' untyped inputs and textareas take the Classic field colours (raised fill, Classic text) and the same 1 px border as the other Classic fields, instead of the browser default, which in dark mode is a grey `#3b3b3b` box whose placeholder measured 2.43:1. Their size, padding and font are unchanged. | 320, 390, 1440 | `/admin/login`; admin forms (signed-in synthetic admin, isolated build only) | the other Classic fields |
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
  Classic public pass; `f2` = `736412d4` for Classic admin and Stats Desk) of each design, `AFLDB_SITE_DESIGN=<design>` at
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

<!-- RESULTS -->
