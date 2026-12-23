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

## 1. Before (isolated build of `79c755ae`)

(pending)

## 2. Change and after

(pending)

## 3. Automated accessibility (axe-core)

(pending)
