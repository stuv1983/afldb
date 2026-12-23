# ISSUE-406 residuals (public Classic Firefox, public sideways tables) and automated accessibility — cycle 23 Dec 2026 (b), Stream A

Branch `claude/c23b-406` from `origin/main` `79c755ae`. Owner instruction 23 Dec 2026 (b) section 6 approves remediation of
the remaining reproducible public Firefox and horizontal-table keyboard focus defects, and automated accessibility
coverage with a development-only dependency.

## 0. Visual Evidence declaration (written before the change; CLAUDE.md section 15)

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

## 1. Before (isolated build of `79c755ae`)

(pending)

## 2. Change and after

(pending)

## 3. Automated accessibility (axe-core)

(pending)
